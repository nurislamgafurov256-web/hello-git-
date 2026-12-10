import * as THREE from '../vendor/three.module.min.js';
import {
  bakedSurface,
  plasterSurface,
  stoneSurface,
  mergeStaticMeshes,
} from './garage-rendering.js';

const MAX_WIDTH = 6.24;
const MAX_HEIGHT = 3.66;
const RADIUS = 0.32;
const LEAF_Z = -0.46;

export function trackPoint(s, height) {
  const vertical = height + 0.02;
  const arc = (Math.PI * RADIUS) / 2;
  if (s <= vertical) return new THREE.Vector3(0, s, LEAF_Z);
  if (s <= vertical + arc) {
    const a = (s - vertical) / RADIUS;
    return new THREE.Vector3(
      0,
      vertical + RADIUS * Math.sin(a),
      LEAF_Z - RADIUS * (1 - Math.cos(a)),
    );
  }
  return new THREE.Vector3(0, vertical + RADIUS, LEAF_Z - RADIUS - (s - vertical - arc));
}

function nextHinge(s, length, height) {
  const start = trackPoint(s, height);
  let lo = s,
    hi = s + length * 1.6;
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    if (trackPoint(mid, height).distanceTo(start) < length) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function panelGeometry(width, height) {
  const half = (height - 0.003) / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half + 0.026, -0.022);
  shape.lineTo(half - 0.026, -0.022);
  shape.lineTo(half, -0.001);
  shape.lineTo(half, 0.001);
  shape.lineTo(half - 0.026, 0.022);
  for (const y of [half / 3, -half / 3]) {
    shape.lineTo(y + 0.005, 0.022);
    shape.lineTo(y + 0.002, 0.019);
    shape.lineTo(y - 0.002, 0.019);
    shape.lineTo(y - 0.005, 0.022);
  }
  shape.lineTo(-half + 0.026, 0.022);
  shape.lineTo(-half, 0.001);
  shape.lineTo(-half, -0.001);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    steps: 1,
    bevelEnabled: false,
  });
  geometry.applyMatrix4(
    new THREE.Matrix4().set(0, 0, 1, -width / 2, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1),
  );
  const position = geometry.attributes.position,
    uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, position.getX(i) / 3, position.getY(i) * 2.5);
  geometry.computeVertexNormals();
  return geometry;
}

function wallUV(geometry, center) {
  const p = geometry.attributes.position,
    n = geometry.attributes.normal,
    uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + center[0],
      y = p.getY(i) + center[1],
      z = p.getZ(i) + center[2];
    if (Math.abs(n.getZ(i)) > 0.5) uv.setXY(i, x, y);
    else if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, x, -z);
    else uv.setXY(i, -z, y);
  }
}

export function createDoor(config, plaster, maps, stone = plaster, sharedMaterials) {
  const width = THREE.MathUtils.clamp(Number(config.width) || 3000, 2000, 6000) / 1000;
  const height = THREE.MathUtils.clamp(Number(config.height) || 2200, 1800, 3500) / 1000;
  const count = Math.ceil(height / 0.61),
    sectionHeight = height / count;
  const root = new THREE.Group();
  root.name = 'AdjustableOpening';
  const materials = sharedMaterials || new Map();
  function cached(key, create) {
    if (!materials.has(key)) materials.set(key, create());
    return materials.get(key);
  }
  plaster = cached('plaster', () => {
    const value = plaster.clone();
    value.lightMap = value.aoMap = null;
    value.envMapIntensity = 1;
    value.customProgramCacheKey = () => 'garage-infill-plaster';
    bakedSurface(value, maps, 'infill');
    plasterSurface(value);
    return value;
  });
  const reveal = cached('reveal', () => {
    const reveal = plaster.clone();
    reveal.lightMap = reveal.aoMap = null;
    reveal.customProgramCacheKey = () => 'garage-reveal-plaster';
    plasterSurface(reveal);
    return reveal;
  });
  stone = cached('stone', () => {
    const stoneMaterial = stone.clone();
    stoneMaterial.lightMap = stoneMaterial.aoMap = null;
    stoneMaterial.envMapIntensity = 1;
    bakedSurface(stoneMaterial, maps, 'infill');
    stoneSurface(stoneMaterial, maps);
    return stoneMaterial;
  });
  function material(options, physical = false) {
    return cached(options.name, () =>
      physical ? new THREE.MeshPhysicalMaterial(options) : new THREE.MeshStandardMaterial(options),
    );
  }
  const rubber = material({ name: 'EPDM seals', color: '#181b1c', roughness: 0.86 });
  const frame = material({
    name: 'Anthracite opening trim',
    color: '#343a3e',
    metalness: 0.45,
    roughness: 0.4,
  });
  const zinc = material({
    name: 'Galvanised tracks',
    color: '#b4bcc0',
    metalness: 0.8,
    roughness: 0.31,
  });
  const oak = config.finish === 'oak';
  const coat = material(
    {
      name: 'GatePowderCoat',
      color: oak ? '#ffffff' : config.color,
      map: oak ? maps.oak : null,
      normalMap: oak ? maps.woodNormal : maps.powder,
      normalScale: new THREE.Vector2(oak ? 0.22 : 0.35, oak ? 0.22 : 0.35),
      metalness: oak ? 0.05 : 0.18,
      roughness: oak ? 0.63 : 0.58,
      roughnessMap: oak ? maps.woodRoughness : maps.paintRoughness,
      clearcoat: oak ? 0.2 : 0.12,
      clearcoatRoughness: oak ? 0.34 : 0.45,
    },
    true,
  );
  const panelEdge = cached('panelEdge', () => ({ value: 0 }));
  panelEdge.value = (sectionHeight - 0.003) / 2 - 0.026;
  coat.onBeforeCompile = (shader) => {
    shader.uniforms.panelEdge = panelEdge;
    shader.vertexShader = 'varying vec3 vPanelPosition;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvPanelPosition = position;',
    );
    shader.fragmentShader =
      'uniform float panelEdge;\nvarying vec3 vPanelPosition;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float edge = 1.0-smoothstep(0.003,0.012,abs(abs(vPanelPosition.y)-panelEdge));
      float grain = fract(sin(dot(floor(vPanelPosition.xy*280.0),vec2(127.1,311.7)))*43758.5453);
      float grainWeight = 1.0-smoothstep(0.5,1.5,max(fwidth(vPanelPosition.x),fwidth(vPanelPosition.y))*280.0);
      diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*1.12+vec3(0.018),edge*step(0.88,grain)*grainWeight*0.25);`,
    );
  };
  coat.customProgramCacheKey = () => 'garage-panel';
  function mesh(name, geometry, mat, parent = root) {
    const object = new THREE.Mesh(geometry, mat);
    object.name = name;
    object.castShadow = object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  function box(name, center, size, mat, parent = root) {
    const geometry = new THREE.BoxGeometry(...size);
    if (mat === plaster || mat === stone) wallUV(geometry, center);
    if (mat === plaster || mat === stone) {
      const uv = geometry.attributes.uv.clone();
      const p = geometry.attributes.position;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(
          i,
          (p.getX(i) + center[0] + MAX_WIDTH / 2) / MAX_WIDTH,
          1 - (p.getY(i) + center[1]) / MAX_HEIGHT,
        );
      geometry.setAttribute('uv1', uv);
    }
    const object = mesh(name, geometry, mat, parent);
    object.position.set(...center);
    return object;
  }
  const infillWidth = (MAX_WIDTH - width) / 2;
  for (const side of [-1, 1]) {
    box(
      'WorldUV plaster infill',
      [side * (width / 2 + infillWidth / 2), MAX_HEIGHT / 2, -0.17],
      [infillWidth, MAX_HEIGHT, 0.34],
      plaster,
    );
    box(
      'Limestone infill plinth',
      [side * (width / 2 + 0.09 + (infillWidth - 0.102) / 2), 0.14, 0.02],
      [infillWidth - 0.102, 0.28, 0.12],
      stone,
    );
    box(
      'Frame side',
      [side * (width / 2 + 0.037), (height - 0.008) / 2, -0.01],
      [0.09, height - 0.008, 0.15],
      frame,
    );
    box(
      'Jamb reveal',
      [side * (width / 2 + 0.006), height / 2, -0.225],
      [0.018, height, 0.38],
      reveal,
    );
    box(
      'Side brush seal',
      [side * (width / 2 - 0.002), height / 2, -0.425],
      [0.028, height, 0.027],
      rubber,
    );
    for (const offset of [0, 0.018]) {
      const lip = mesh(
        'Twin EPDM weather lip',
        new THREE.CylinderGeometry(0.007, 0.007, height, 8),
        rubber,
      );
      lip.position.set(side * (width / 2 - 0.006), height / 2, -0.41 - offset);
    }
  }
  box(
    'WorldUV plaster infill',
    [0, (height + MAX_HEIGHT) / 2, -0.17],
    [width, MAX_HEIGHT - height, 0.34],
    plaster,
  );
  box('Frame lintel', [0, height + 0.037, -0.01], [width + 0.18, 0.09, 0.15], frame);
  box('Lintel reveal', [0, height + 0.008, -0.225], [width - 0.006, 0.018, 0.38], reveal);
  box('Top brush seal', [0, height - 0.005, -0.425], [width, 0.028, 0.027], rubber);
  box('Threshold', [0, -0.006, -0.23], [width + 0.14, 0.012, 0.5], zinc);
  const travel = height + 0.02 + (Math.PI * RADIUS) / 2 + 0.14;
  const trackLength = travel + height + 0.4;
  class Guide extends THREE.Curve {
    constructor(x) {
      super();
      this.x = x;
    }
    getPoint(t, point = new THREE.Vector3()) {
      point.copy(trackPoint(0.04 + t * (trackLength - 0.04), height));
      point.x = this.x;
      return point;
    }
  }
  for (const side of [-1, 1]) {
    for (const offset of [-0.018, 0.018])
      mesh(
        'Rolled guide channel',
        new THREE.TubeGeometry(
          new Guide(side * (width / 2 + 0.055 + offset)),
          100,
          0.012,
          6,
          false,
        ),
        zinc,
      );
    for (let y = 0.4; y < height; y += 0.7)
      box('Track wall bracket', [side * (width / 2 + 0.08), y, -0.38], [0.1, 0.055, 0.2], zinc);
    for (const z of [-1.25, -height - 0.65])
      box(
        'Ceiling track hanger',
        [side * (width / 2 + 0.055), (height + 0.34 + 4.12) / 2, z],
        [0.028, 4.12 - height - 0.34, 0.035],
        zinc,
      );
  }
  const sections = [],
    geometry = panelGeometry(width + 0.012, sectionHeight);
  const lining = material({
    name: 'Interior liner',
    color: '#c2c3bc',
    metalness: 0.25,
    roughness: 0.48,
  });
  for (let i = 0; i < count; i++) {
    const section = new THREE.Group();
    section.name = `Moving_Section_${i}`;
    root.add(section);
    mesh(`GateGeometry_${i}`, geometry, coat, section);
    box(
      'Interior panel liner',
      [0, 0, -0.029],
      [width, sectionHeight - 0.056, 0.001],
      lining,
      section,
    );
    for (const side of [-1, 1]) {
      const roller = mesh(
        'Nylon roller',
        new THREE.CylinderGeometry(0.028, 0.028, 0.025, 12),
        rubber,
        section,
      );
      roller.rotation.z = Math.PI / 2;
      roller.position.set(side * (width / 2 + 0.055), -sectionHeight / 2 + 0.033, 0);
      box(
        'Section hinge plate',
        [side * (width / 2 - 0.1), -sectionHeight / 2 + 0.045, -0.025],
        [0.075, 0.08, 0.006],
        zinc,
        section,
      );
    }
    if (i === 0) {
      box(
        'Bottom EPDM seal',
        [0, -sectionHeight / 2 + 0.008, -0.002],
        [width + 0.012, 0.016, 0.042],
        rubber,
        section,
      );
      box('Recessed handle', [0, 0.04, 0.026], [0.24, 0.052, 0.018], rubber, section);
      box('Handle grip', [0, 0.042, 0.043], [0.16, 0.014, 0.02], zinc, section);
    }
    sections.push(section);
  }
  const drive = new THREE.Group();
  drive.name = 'Automation_CeilingDrive';
  drive.visible = config.automation !== false;
  root.add(drive);
  box(
    'Automation rail',
    [0, height + 0.44, -(height + 2.65) / 2],
    [0.055, 0.055, height + 2],
    zinc,
    drive,
  );
  box('Automation motor', [0, height + 0.4, -height - 2.1], [0.28, 0.15, 0.42], frame, drive);
  box('Motor courtesy light', [0, height + 0.317, -height - 2], [0.17, 0.016, 0.15], zinc, drive);
  const carriage = box(
    'Automation carriage',
    [0, height + 0.46, -0.6],
    [0.12, 0.07, 0.16],
    frame,
    drive,
  );
  const arm = mesh(
    'Automation connecting arm',
    new THREE.CylinderGeometry(0.009, 0.009, 1, 8),
    zinc,
    drive,
  );
  const anchor = new THREE.Vector3(),
    vector = new THREE.Vector3(),
    upAxis = new THREE.Vector3(0, 1, 0);
  function pose(progress) {
    let s = THREE.MathUtils.clamp(progress, 0, 1) * travel;
    for (const section of sections) {
      const next = nextHinge(s, sectionHeight, height);
      const a = trackPoint(s, height),
        b = trackPoint(next, height);
      section.position.copy(a).add(b).multiplyScalar(0.5);
      section.rotation.x = Math.atan2(b.z - a.z, b.y - a.y);
      s = next;
    }
    root.updateMatrixWorld(true);
    anchor.set(0, sectionHeight / 2 - 0.04, -0.03).applyMatrix4(sections.at(-1).matrix);
    const dy = Math.min(0.519, Math.abs(height + 0.46 - anchor.y));
    carriage.position.set(0, height + 0.46, anchor.z - Math.sqrt(0.52 ** 2 - dy ** 2));
    vector.subVectors(anchor, carriage.position);
    arm.position.copy(anchor).add(carriage.position).multiplyScalar(0.5);
    arm.scale.y = vector.length();
    arm.quaternion.setFromUnitVectors(upAxis, vector.normalize());
    root.updateMatrixWorld(true);
  }
  pose(0);
  mergeStaticMeshes(root, (o) => /track|guide|hanger/i.test(o.name));
  function configure(next) {
    const oak = next.finish === 'oak';
    const map = oak ? maps.oak : null;
    if (coat.map !== map) coat.needsUpdate = true;
    coat.map = map;
    coat.color.set(oak ? '#ffffff' : next.color);
    coat.normalMap = oak ? maps.woodNormal : maps.powder;
    coat.normalScale.setScalar(oak ? 0.22 : 0.35);
    coat.roughnessMap = oak ? maps.woodRoughness : maps.paintRoughness;
    coat.metalness = oak ? 0.05 : 0.18;
    coat.roughness = oak ? 0.63 : 0.58;
    coat.clearcoat = oak ? 0.2 : 0.12;
    coat.clearcoatRoughness = oak ? 0.34 : 0.45;
    const visible = next.automation !== false;
    const changed = drive.visible !== visible;
    drive.visible = visible;
    return changed;
  }
  configure(config);
  return {
    root,
    sections,
    width,
    height,
    travel,
    configure,
    highlight(value) {
      coat.emissive.setRGB(value ? 0.018 : 0, value ? 0.022 : 0, value ? 0.026 : 0);
    },
    pose,
    dispose() {
      const geometries = new Set();
      root.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry);
      });
      geometries.forEach((g) => g.dispose());
      if (!sharedMaterials) materials.forEach((m) => m.dispose?.());
      root.removeFromParent();
    },
  };
}
