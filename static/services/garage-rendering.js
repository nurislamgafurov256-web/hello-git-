import * as THREE from '../vendor/three.module.min.js';
import { EffectComposer } from '../vendor/EffectComposer.js';
import { RenderPass } from '../vendor/RenderPass.js';
import { SSAOPass } from '../vendor/SSAOPass.js';
import { OutputPass } from '../vendor/OutputPass.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

export function mergeStaticMeshes(root, include = () => true) {
  const batches = new Map();
  for (const object of root.children) {
    if (!object.isMesh || !include(object)) continue;
    const key = object.material;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(object);
  }
  for (const [material, objects] of batches) {
    if (objects.length < 2) continue;
    const parts = objects.map((object) => {
      object.updateMatrix();
      return object.geometry.clone().applyMatrix4(object.matrix);
    });
    const geometry = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Batched ' + objects[0].name;
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    for (const object of objects) {
      object.geometry.dispose();
      object.removeFromParent();
    }
  }
}

export function garageRendering(renderer, scene, camera) {
  let composer,
    ao,
    interacting = false,
    continuousMotion = false,
    pendingDpr = null,
    width = 1,
    height = 1,
    sizedDpr = renderer.getPixelRatio(),
    slow = 0,
    fast = 0;
  const maxDpr = Math.min(devicePixelRatio || 1, 1.5);
  function create() {
    composer = new EffectComposer(renderer);
    composer.renderTarget1.samples = composer.renderTarget2.samples = 4;
    composer.addPass(new RenderPass(scene, camera));
    ao = new SSAOPass(scene, camera, 1, 1, 16);
    ao.kernelRadius = 0.15;
    ao.minDistance = 0.001;
    ao.maxDistance = 0.08;
    composer.addPass(ao);
    composer.addPass(new OutputPass());
  }
  function dispose() {
    composer?.passes.forEach((pass) => pass.dispose());
    composer?.dispose();
    composer = ao = null;
  }
  return {
    resize(w, h) {
      const mobile = matchMedia('(max-width: 768px)').matches;
      let created = false;
      if (mobile && composer) dispose();
      else if (!mobile && !composer) {
        create();
        created = true;
      }
      if (created || w !== width || h !== height || sizedDpr !== renderer.getPixelRatio())
        this.size(w, h);
    },
    size(w, h) {
      width = w;
      height = h;
      sizedDpr = renderer.getPixelRatio();
      composer?.setPixelRatio(renderer.getPixelRatio());
      composer?.setSize(w, h);
      if (ao)
        ao.setSize(
          Math.ceil(w * renderer.getPixelRatio() * 0.75),
          Math.ceil(h * renderer.getPixelRatio() * 0.75),
        );
    },
    interact(value, continuous = false) {
      interacting = value;
      continuousMotion = continuous;
      if (!continuousMotion && pendingDpr !== null) {
        renderer.setPixelRatio(pendingDpr);
        renderer.setSize(width, height, false);
        this.size(width, height);
        pendingDpr = null;
      }
    },
    observeFrame(ms) {
      slow = ms > 50 ? slow + 1 : 0;
      fast = ms < 38 ? fast + 1 : 0;
      const current = renderer.getPixelRatio();
      const next =
        slow >= 6
          ? Math.max(0.75, current - 0.25)
          : fast >= 120
            ? Math.min(maxDpr, current + 0.125)
            : current;
      if (next === current) return;
      slow = fast = 0;
      if (continuousMotion) {
        pendingDpr = next;
        return;
      }
      renderer.setPixelRatio(next);
      renderer.setSize(width, height, false);
      this.size(width, height);
    },
    render() {
      if (composer && !interacting) composer.render();
      else renderer.render(scene, camera);
    },
    get quality() {
      return composer && !interacting ? 'ambient-occlusion' : 'light';
    },
    dispose,
  };
}

export async function doorMaps(renderer) {
  const loader = new THREE.TextureLoader();
  const paths = {
    oak: 'oak_color.jpg',
    woodNormal: 'wood_table_001_normal.jpg',
    powder: 'powder_normal.jpg',
    paintRoughness: 'powder_roughness.jpg',
    woodRoughness: 'wood_table_001_roughness.jpg',
    stoneNormal: 'concrete_floor_worn_001_normal.jpg',
    exteriorLight: 'garage_exterior_irradiance.jpg',
    interiorLight: 'garage_interior_irradiance.jpg',
    exteriorAO: 'garage_exterior_ao.jpg',
    interiorAO: 'garage_interior_ao.jpg',
    infillLight: 'garage_infill_irradiance.jpg',
    infillAO: 'garage_infill_ao.jpg',
  };
  const maps = {};
  const results = await Promise.allSettled(
    Object.entries(paths).map(async ([key, path]) => {
      const texture = await loader.loadAsync('/static/models/' + path);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      texture.userData.externallyManaged = true;
      if (key === 'oak') texture.colorSpace = THREE.SRGBColorSpace;
      if (key === 'powder') texture.repeat.set(40, 12);
      if (key.endsWith('Light') || key.endsWith('AO')) {
        texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.flipY = false;
        texture.channel = 1;
        texture.userData.externallyManaged = true;
      }
      maps[key] = texture;
    }),
  );
  const failure = results.find((result) => result.status === 'rejected');
  if (failure) {
    Object.values(maps).forEach((texture) => texture.dispose());
    throw failure.reason;
  }
  return maps;
}

export function plasterSurface(material) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    shader.vertexShader = 'varying vec3 vGaragePosition;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nvGaragePosition = (modelMatrix * vec4(transformed, 1.0)).xyz;',
    );
    shader.fragmentShader = 'varying vec3 vGaragePosition;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(0.76, 0.74, 0.69), vec3(1.0), smoothstep(0.22, 1.05, vGaragePosition.y));',
    );
  };
}

export function buildingLighting(object, maps) {
  const zone = object.userData.lightingZone;
  for (const material of [].concat(object.material || [])) {
    if (zone && object.geometry.attributes.uv1) {
      bakedSurface(material, maps, zone);
    }
    if (material.name === 'FacadePlaster') {
      material.normalScale.set(0.8, 0.8);
      plasterSurface(material);
    }
    if (material.name.startsWith('Garage concrete')) concreteSurface(material);
    if (material.name === 'Limestone plinth') stoneSurface(material, maps);
  }
}

export function stoneSurface(material, maps) {
  material.normalMap = maps.stoneNormal;
  material.normalScale.set(0.28, 0.28);
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    shader.vertexShader = 'varying vec3 vStonePosition;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nvStonePosition = (modelMatrix * vec4(transformed,1.0)).xyz;',
    );
    shader.fragmentShader = 'varying vec3 vStonePosition;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float row = floor(vStonePosition.y / 0.14);
      vec2 cell = vec2(vStonePosition.x + mod(row,2.0)*0.21,vStonePosition.y) / vec2(0.42,0.14);
      vec2 seam = min(fract(cell),1.0-fract(cell))*vec2(0.42,0.14);
      float seamWidth = max(fwidth(seam.x),fwidth(seam.y));
      float mortar = 1.0-smoothstep(0.001-seamWidth,0.005+seamWidth,min(seam.x,seam.y));
      float variation = fract(sin(dot(floor(cell),vec2(43.1,91.7)))*13841.3);
      diffuseColor.rgb *= mix(0.88,1.08,variation)*(1.0-mortar*0.32);`,
    );
  };
}

function concreteSurface(material) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    shader.vertexShader = 'varying vec3 vConcretePosition;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nvConcretePosition = (modelMatrix * vec4(transformed, 1.0)).xyz;',
    );
    shader.fragmentShader =
      `varying vec3 vConcretePosition;
      float floorHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float floorNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(floorHash(i), floorHash(i + vec2(1, 0)), f.x),
          mix(floorHash(i + vec2(0, 1)), floorHash(i + vec2(1, 1)), f.x), f.y);
      }\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       vec2 floorPoint = vConcretePosition.xz;
       float stain = smoothstep(0.52, 0.82, floorNoise(floorPoint * 1.3) * 0.7 + floorNoise(floorPoint * 4.0) * 0.3);
       diffuseColor.rgb *= 1.0 - stain * 0.38;`,
    );
  };
}

export function bakedSurface(material, maps, zone) {
  material.lightMap = maps[zone + 'Light'];
  material.lightMapIntensity = Math.PI * (zone === 'interior' ? 0.62 : 1);
  material.aoMap = maps[zone + 'AO'];
  material.aoMapIntensity = 0.38;
  material.envMapIntensity = 0.12;
  material.onBeforeCompile = (shader) => {
    if (zone === 'interior') {
      shader.vertexShader = 'varying float vRoomDepth;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvRoomDepth = -(modelMatrix * vec4(transformed,1.0)).z;',
      );
      shader.fragmentShader = 'varying float vRoomDepth;\n' + shader.fragmentShader;
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <shadowmap_pars_fragment>',
      '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>',
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      '#include <lights_fragment_end>\nreflectedLight.directDiffuse = vec3(0.0);\nreflectedLight.indirectDiffuse *= mix(0.65, 1.0, getShadowMask());',
    );
    if (zone === 'interior')
      shader.fragmentShader = shader.fragmentShader.replace(
        'reflectedLight.directDiffuse = vec3(0.0);',
        'reflectedLight.directDiffuse = vec3(0.0); reflectedLight.indirectDiffuse *= mix(1.05,0.62,smoothstep(0.25,7.0,vRoomDepth));',
      );
  };
  material.customProgramCacheKey = () => 'garage-cycles-' + zone + material.name;
}

export function interiorReflection(renderer, scene, building) {
  const floors = [];
  building.traverse((object) => {
    if (object.isMesh && object.material.name.startsWith('Garage concrete')) floors.push(object);
  });
  const cube = new THREE.WebGLCubeRenderTarget(
    matchMedia('(max-width: 768px)').matches ? 64 : 128,
    {
      type: THREE.HalfFloatType,
    },
  );
  const camera = new THREE.CubeCamera(0.1, 30, cube);
  const generator = new THREE.PMREMGenerator(renderer);
  camera.position.set(0, 0.35, -3.4);
  floors.forEach((floor) => (floor.visible = false));
  try {
    camera.update(renderer, scene);
    const environment = generator.fromCubemap(cube.texture);
    environment.texture.userData.externallyManaged = true;
    floors.forEach((floor) => {
      floor.material.envMap = environment.texture;
      floor.material.envMapIntensity = 0.7;
      floor.material.needsUpdate = true;
    });
    return () => environment.dispose();
  } finally {
    floors.forEach((floor) => (floor.visible = true));
    generator.dispose();
    cube.dispose();
  }
}

export function fitSunShadow(light, building) {
  light.updateWorldMatrix(true, false);
  light.target.updateWorldMatrix(true, false);
  light.shadow.updateMatrices(light);
  const bounds = new THREE.Box3().setFromObject(building);
  const view = light.shadow.camera.matrixWorldInverse;
  const fitted = new THREE.Box3();
  for (const x of [bounds.min.x, bounds.max.x])
    for (const y of [bounds.min.y, bounds.max.y])
      for (const z of [bounds.min.z, bounds.max.z])
        fitted.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(view));
  Object.assign(light.shadow.camera, {
    left: fitted.min.x - 0.3,
    right: fitted.max.x + 0.3,
    bottom: fitted.min.y - 0.3,
    top: fitted.max.y + 0.3,
    near: Math.max(0.1, -fitted.max.z - 1),
    far: -fitted.min.z + 1,
  });
  light.shadow.camera.updateProjectionMatrix();
}
