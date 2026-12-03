import * as THREE from './vendor/three.module.min.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

let canvases;
function surfaceCanvases() {
  if (canvases) return canvases;
  let seed = 170;
  const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  function texture(size, draw, color = false) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    draw(canvas.getContext('2d'), size);
    return { canvas, color };
  }
  function noise(context, size, base, spread) {
    const pixels = context.createImageData(size, size);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const value = base + (random() - 0.5) * spread;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value; pixels.data[i + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
  }
  canvases = {
    coat: texture(256, (context, size) => noise(context, size, 130, 75)),
    plaster: texture(256, (context, size) => noise(context, size, 180, 55)),
    paving: texture(512, (context, size) => {
      noise(context, size, 105, 24); context.strokeStyle = '#41454A'; context.lineWidth = 2;
      for (let y = 0; y <= size; y += 64) {
        context.beginPath(); context.moveTo(0, y); context.lineTo(size, y); context.stroke();
        for (let x = (y % 128 ? -64 : 0); x < size; x += 128) {
          context.beginPath(); context.moveTo(x, y); context.lineTo(x, y + 64); context.stroke();
        }
      }
    }, true),
    contact: texture(128, (context, size) => {
      const gradient = context.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
      gradient.addColorStop(0, 'rgba(0,0,0,.5)'); gradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = gradient; context.fillRect(0, 0, size, size);
    }),
    studio: texture(256, (context, size) => {
      const gradient = context.createLinearGradient(0, 0, 0, size);
      gradient.addColorStop(0, '#263341'); gradient.addColorStop(0.6, '#19232E'); gradient.addColorStop(1, '#101820');
      context.fillStyle = gradient; context.fillRect(0, 0, size, size);
    }, true),
  };
  return canvases;
}
function surfaceTextures() {
  const textures = Object.fromEntries(Object.entries(surfaceCanvases()).map(([name, {canvas, color}]) => {
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return [name, texture];
  }));
  textures.paving.repeat.set(6, 6);
  return textures;
}

function sectionalPosition(distance, height) {
  const radius = 0.38, turn = height + 0.1 - radius, arc = Math.PI * radius / 2;
  const angle = THREE.MathUtils.clamp((distance - turn) / radius, 0, Math.PI / 2);
  return {
    y: distance <= turn ? distance : turn + radius * Math.sin(angle),
    z: -0.64 - radius * (1 - Math.cos(angle)) - Math.max(0, distance - turn - arc),
    angle,
  };
}

export function createGate(host, initial) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, matchMedia('(max-width:600px)').matches ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;
  const canvas = renderer.domElement;
  canvas.className = 'gate-canvas'; canvas.tabIndex = 0; canvas.setAttribute('role', 'img');
  canvas.textContent = 'Объёмная модель ворот; тип, размер и цвет указаны рядом с изображением.';
  const surface = surfaceTextures(), scene = new THREE.Scene(); scene.background = surface.studio;
  let environment;
  function illuminate() {
    environment?.dispose();
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
    try { environment = pmrem.fromScene(room, 0.04); scene.environment = environment.texture; }
    finally { room.dispose(); pmrem.dispose(); }
  }
  scene.environmentIntensity = 0.65;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xc4daef, 0x31343b, 0.65));
  const keyLight = new THREE.DirectionalLight(0xffefd9, 3.2);
  keyLight.position.set(3, 7, 5); keyLight.castShadow = true;
  const shadowSize = matchMedia('(max-width:600px)').matches || navigator.deviceMemory < 4 ? 512 : 1024;
  keyLight.shadow.mapSize.set(shadowSize, shadowSize);
  keyLight.shadow.bias = -0.0003; keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight, keyLight.target);
  const rim = new THREE.DirectionalLight(0xa9cfff, 2.4); rim.position.set(-4, 5, -3); scene.add(rim);
  const world = new THREE.Group(); scene.add(world);
  let model, panels = [], hinges = [], leaf, config, elapsed = 0, last = 0, drawn = 0, cpuMs = 0, opening = 0;
  let active = false, frame = 0, disposed = false, lost = false;
  let targetX = 0, targetY = -0.16, drag = null;
  const geometries = new Set(), materials = new Set();
  const geometry = value => { geometries.add(value); return value; };
  const material = value => { materials.add(value); return value; };
  function clearModel() {
    if (model) { model.traverse(object => { if (object.isInstancedMesh) object.dispose(); }); world.remove(model); }
    geometries.forEach(value => value.dispose()); geometries.clear();
    materials.forEach(value => value.dispose()); materials.clear();
  }
  function update(next) {
    config = next;
    canvas.setAttribute('aria-label', `${{garage:'Секционные',sliding:'Откатные',swing:'Распашные'}[next.type]} ворота, ${next.width} на ${next.height} мм. Перетаскивайте или используйте стрелки для поворота.`);
    clearModel(); panels = []; hinges = []; leaf = null;
    model = new THREE.Group(); world.add(model);
    const w = next.width / 1000, h = next.height / 1000;
    const paint = material(new THREE.MeshStandardMaterial({ color: next.color, metalness: 0.12, roughness: 0.48,
      bumpMap: surface.coat, bumpScale: 0.0018 }));
    const steel = material(new THREE.MeshStandardMaterial({ color: new THREE.Color(next.color).multiplyScalar(0.72), metalness: 0.18, roughness: 0.42 }));
    const aluminium = material(new THREE.MeshStandardMaterial({ color: 0xadb4bc, metalness: 0.92, roughness: 0.3 }));
    const black = material(new THREE.MeshStandardMaterial({ color: 0x181d23, metalness: 0.15, roughness: 0.62 }));
    const rubber = material(new THREE.MeshStandardMaterial({ color: 0x0e1115, metalness: 0, roughness: 0.86 }));
    const unit = geometry(new THREE.BoxGeometry(1, 1, 1)), batches = new Map();
    function mesh(parent, shape, finish, x = 0, y = 0, z = 0) {
      const result = new THREE.Mesh(shape, finish); result.position.set(x, y, z);
      result.castShadow = true; result.receiveShadow = true; parent.add(result); return result;
    }
    function instances(parent, shape, finish, transforms) {
      const result = new THREE.InstancedMesh(shape, finish, transforms.length), dummy = new THREE.Object3D();
      transforms.forEach((t, index) => {
        dummy.position.set(t[0], t[1], t[2]); dummy.scale.set(t[3], t[4], t[5]);
        dummy.rotation.set(t[6] || 0, t[7] || 0, t[8] || 0); dummy.updateMatrix();
        if (!dummy.matrix.elements.every(Number.isFinite)) throw new RangeError('Некорректные размеры модели ворот.');
        result.setMatrixAt(index, dummy.matrix);
      });
      result.castShadow = true; result.receiveShadow = true; parent.add(result); return result;
    }
    function box(parent, x, y, z, sx, sy, sz, finish) {
      if (!batches.has(parent)) batches.set(parent, new Map());
      const finishes = batches.get(parent);
      if (!finishes.has(finish)) finishes.set(finish, []);
      finishes.get(finish).push([x, y, z, sx, sy, sz]);
    }
    function cylinder(parent, x, y, z, radius, length, finish, axis = 'y') {
      const result = mesh(parent, geometry(new THREE.CylinderGeometry(radius, radius, length, 16)), finish, x, y, z);
      if (axis === 'x') result.rotation.z = Math.PI / 2;
      if (axis === 'z') result.rotation.x = Math.PI / 2;
      return result;
    }
    function handle(parent, x, y, z) {
      box(parent, x - 0.075, y, z, 0.025, 0.06, 0.04, black);
      box(parent, x + 0.075, y, z, 0.025, 0.06, 0.04, black);
      cylinder(parent, x, y, z + 0.028, 0.014, 0.17, aluminium, 'x');
    }
    function posts() {
      for (const x of [-w / 2 - 0.16, w / 2 + 0.16]) {
        box(model, x, (h + 0.16) / 2, 0, 0.16, h + 0.16, 0.18, steel);
        box(model, x, 0.02, 0, 0.28, 0.04, 0.3, black);
        const cap = mesh(model, geometry(new THREE.CylinderGeometry(0.105, 0.13, 0.045, 4)), steel, x, h + 0.18, 0);
        cap.rotation.y = Math.PI / 4;
      }
    }
    function infill(parent, width, offset) {
      const bottom = 0.14, height = h - 0.2, period = 0.14, points = [];
      const count = Math.ceil((width - 0.1) / period), pitch = (width - 0.1) / count;
      for (let i = 0; i < count; i++) {
        for (const [fraction, depth] of [[0,0],[0.2,0],[0.38,0.022],[0.62,0.022],[0.8,0]]) points.push([-width / 2 + 0.05 + (i + fraction) * pitch, -depth]);
      }
      points.push([width / 2 - 0.05, 0]);
      const profile = new THREE.Shape(); profile.moveTo(...points[0]);
      points.slice(1).forEach(point => profile.lineTo(...point));
      [...points].reverse().forEach(([x, y]) => profile.lineTo(x, y + 0.002)); profile.closePath();
      const sheet = mesh(parent, geometry(new THREE.ExtrudeGeometry(profile, { depth: height - 0.08, bevelEnabled: false, steps: 1 })), paint, offset, bottom + 0.04, 0.015);
      sheet.rotation.x = -Math.PI / 2;
      for (const y of [bottom, h - 0.02]) box(parent, offset, y, 0.02, width, 0.08, 0.12, steel);
      for (const x of [-width / 2 + 0.04, width / 2 - 0.04]) box(parent, offset + x, (bottom + h) / 2, 0.02, 0.08, h - bottom, 0.12, steel);
      box(parent, offset, h * 0.48, -0.035, width - 0.12, 0.045, 0.05, steel);
    }
    const paving = material(new THREE.MeshStandardMaterial({ color: 0x777d83, map: surface.paving, bumpMap: surface.paving, bumpScale: 0.012, roughness: 0.94 }));
    const ground = mesh(model, geometry(new THREE.CircleGeometry(w * 2.2, 64)), paving, 0, -0.035, -0.6);
    ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
    const contact = mesh(model, geometry(new THREE.PlaneGeometry(w * 1.6, 2.4)),
      material(new THREE.MeshBasicMaterial({ map: surface.contact, transparent: true, depthWrite: false, opacity: 0.65 })), 0, -0.028, 0);
    contact.rotation.x = -Math.PI / 2; contact.castShadow = false; contact.receiveShadow = false;
    if (next.type === 'garage') {
      const plaster = material(new THREE.MeshStandardMaterial({ color: 0xb7b5ad, roughness: 0.95, bumpMap: surface.plaster, bumpScale: 0.022 }));
      for (const x of [-w / 2 - 0.34, w / 2 + 0.34]) box(model, x, h / 2, -0.3, 0.68, h + 0.02, 0.5, plaster);
      box(model, 0, h + 0.29, -0.3, w + 1.36, 0.58, 0.5, plaster);
      box(model, 0, h + 0.38, -(h + 1.2) / 2 - 0.5, w + 0.1, 0.12, h + 1.2, plaster);
      box(model, 0, h / 2, -h - 1.5, w + 0.2, h + 0.2, 0.06, black);
      for (const x of [-w / 2 - 0.015, w / 2 + 0.015]) {
        box(model, x, h / 2, -0.68, 0.07, h, 0.12, aluminium);
        box(model, x, h / 2, -0.603, 0.025, h, 0.018, rubber);
        const rail = new THREE.Curve();
        rail.getPoint = (t, target = new THREE.Vector3()) => {
          const p = sectionalPosition(t * (h + 0.1 - 0.38 + Math.PI * 0.38 / 2 + h), h);
          return target.set(x, p.y, p.z - 0.045);
        };
        mesh(model, geometry(new THREE.TubeGeometry(rail, 32, 0.025, 6, false)), aluminium);
      }
      box(model, 0, h + 0.035, 0.015, w + 0.1, 0.045, 0.035, rubber);
      cylinder(model, 0, h + 0.18, -0.7, 0.028, w + 0.26, aluminium, 'x');
      cylinder(model, 0, h + 0.18, -0.7, 0.062, w * 0.3, black, 'x');
      const coil = geometry(new THREE.TorusGeometry(0.063, 0.004, 4, 12));
      instances(model, coil, aluminium, Array.from({ length: 24 }, (_, i) => [(i / 23 - 0.5) * w * 0.29, h + 0.18, -0.7, 1, 1, 1, 0, Math.PI / 2, 0]));
      const count = Math.max(4, Math.round(h / 0.5)), ph = h / count;
      const panelShape = new THREE.Shape();
      panelShape.moveTo(-w / 2 + 0.025, -ph / 2 + 0.006); panelShape.lineTo(w / 2 - 0.025, -ph / 2 + 0.006);
      panelShape.lineTo(w / 2 - 0.025, ph / 2 - 0.006); panelShape.lineTo(-w / 2 + 0.025, ph / 2 - 0.006); panelShape.closePath();
      const panelGeometry = geometry(new THREE.ExtrudeGeometry(panelShape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, steps: 1 }));
      for (let i = 0; i < count; i++) {
        const panel = new THREE.Group(); model.add(panel); panel.userData.base = (i + 0.5) * ph;
        mesh(panel, panelGeometry, paint);
        box(panel, 0, -ph / 2 + 0.003, 0.015, w - 0.04, 0.008, 0.04, rubber);
        box(panel, 0, 0, 0.049, w - 0.08, 0.003, 0.003, steel);
        for (const x of [-w * 0.32, w * 0.32]) box(panel, x, 0, -0.015, 0.07, ph * 0.7, 0.025, aluminium);
        if (i === 0) {
          box(panel, 0, -ph / 2, 0.02, w - 0.02, 0.035, 0.07, rubber);
          handle(panel, 0, -0.04, 0.075);
        }
        panels.push(panel);
      }
      if (next.automation) {
        box(model, 0, h + 0.25, -(h + 0.8) / 2 - 0.7, 0.045, 0.045, h + 0.8, aluminium);
        box(model, 0, h + 0.17, -h - 1.3, 0.28, 0.16, 0.38, black);
        box(model, 0, h + 0.08, -h - 1.3, 0.2, 0.025, 0.24, aluminium);
      }
    } else {
      posts();
      if (next.type === 'sliding') {
        leaf = new THREE.Group(); model.add(leaf); infill(leaf, w, 0);
        box(leaf, 0, 0.085, 0.02, w + 0.12, 0.14, 0.13, steel);
        for (const x of [-w * 0.32, w * 0.32]) {
          cylinder(leaf, x, 0.045, 0.02, 0.085, 0.08, black, 'z');
          cylinder(leaf, x, 0.045, 0.068, 0.035, 0.012, aluminium, 'z');
        }
        box(model, -w * 0.48, -0.012, 0.02, w * 2.1, 0.025, 0.035, aluminium);
        for (const y of [0.16, h * 0.77]) {
          box(model, w / 2 + 0.09, y, -0.045, 0.12, 0.035, 0.2, aluminium);
          box(model, w / 2 + 0.07, y + 0.035, 0.07, 0.035, 0.1, 0.03, aluminium);
        }
        if (next.automation) {
          box(leaf, 0, 0.23, 0.115, w - 0.12, 0.045, 0.04, black);
          instances(leaf, unit, black, Array.from({ length: Math.ceil(w / 0.045) }, (_, i) => [-w / 2 + 0.06 + i * 0.045, 0.197, 0.115, 0.019, 0.024, 0.04]));
          box(model, -w / 2 - 0.2, 0.17, 0.24, 0.27, 0.33, 0.27, black);
          box(model, -w / 2 - 0.2, 0.35, 0.24, 0.29, 0.04, 0.29, steel);
          cylinder(model, -w / 2 - 0.075, 0.16, 0.12, 0.05, 0.04, aluminium, 'z');
        }
        handle(leaf, w / 2 - 0.18, h * 0.48, 0.12);
      } else {
        for (const side of [-1, 1]) {
          const hinge = new THREE.Group(); hinge.position.x = side * w / 2; hinge.userData.side = side;
          infill(hinge, w / 2 - 0.035, -side * w / 4); model.add(hinge); hinges.push(hinge);
          for (const y of [0.32, h - 0.3]) {
            cylinder(hinge, 0, y, 0, 0.035, 0.15, aluminium);
            box(model, side * (w / 2 + 0.065), y, 0, 0.12, 0.06, 0.1, steel);
          }
          if (side === 1) {
            box(hinge, -w / 2 + 0.085, h * 0.48, 0.092, 0.05, 0.18, 0.025, aluminium);
            handle(hinge, -w / 2 + 0.13, h * 0.48 + 0.035, 0.12);
            cylinder(hinge, -w / 2 + 0.085, h * 0.48 - 0.04, 0.12, 0.012, 0.01, black, 'z');
          }
          if (next.automation) box(hinge, -side * 0.28, 0.32, -0.15, 0.5, 0.065, 0.08, aluminium);
        }
      }
    }
    for (const [parent, finishes] of batches) for (const [finish, transforms] of finishes) instances(parent, unit, finish, transforms);
    const extent = w * 1.6;
    Object.assign(keyLight.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 0.1, far: 40 });
    keyLight.shadow.camera.updateProjectionMatrix(); keyLight.target.position.set(-w * 0.2, h * 0.4, 0);
    resize();
  }
  function pose(progress) {
    opening = progress;
    const h = config.height / 1000, w = config.width / 1000, radius = 0.38, arc = Math.PI * radius / 2;
    const sliding = config.type === 'sliding', garage = config.type === 'garage';
    const distance = Math.max(h * 2.7, (garage ? (w + 1.5) * 1.8 : w * (sliding ? 2.45 + progress * 1.3 : 2.1)) / camera.aspect);
    const focus = sliding ? -w * progress * 0.5 : 0;
    camera.position.set(focus + w * 0.35, h * (garage ? 1.05 - progress * 0.5 : 1.05), distance);
    camera.lookAt(focus, h * 0.46, -0.08);
    for (const panel of panels) {
      const p = sectionalPosition(panel.userData.base + progress * (h + 0.1 - radius + arc), h);
      panel.position.set(0, p.y, p.z); panel.rotation.x = -p.angle;
    }
    if (leaf) leaf.position.x = -progress * w * 1.02;
    for (const hinge of hinges) hinge.rotation.y = hinge.userData.side * progress * 1.35;
  }
  function render() {
    if (disposed || lost || document.hidden) return;
    const bounds = host.getBoundingClientRect();
    if (!bounds.width || !bounds.height || bounds.bottom <= 0 || bounds.top >= innerHeight || bounds.right <= 0 || bounds.left >= innerWidth) return;
    renderer.info.reset();
    const start = performance.now(); renderer.render(scene, camera);
    cpuMs = cpuMs ? cpuMs * 0.9 + (performance.now() - start) * 0.1 : performance.now() - start;
    host.classList.add('is-3d');
    Object.assign(canvas.dataset, { frames: String(renderer.info.render.frame), calls: String(renderer.info.render.calls),
      triangles: String(renderer.info.render.triangles), textures: String(renderer.info.memory.textures),
      cpuMs: cpuMs.toFixed(2), shadowSize: String(shadowSize), geometries: String(renderer.info.memory.geometries), opening: opening.toFixed(4) });
  }
  function resize() {
    if (disposed || lost) return;
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height || !config) return;
    renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
    pose((1 - Math.cos(elapsed * Math.PI / 8)) / 2); render();
  }
  function tick(now) {
    frame = 0;
    if (disposed || lost || !active || document.hidden) return;
    frame = requestAnimationFrame(tick);
    if (now - drawn < 33) return;
    elapsed += last ? Math.min((now - last) / 1000, 0.1) : 0; last = now; drawn = now;
    world.rotation.x += (targetX - world.rotation.x) * 0.12; world.rotation.y += (targetY - world.rotation.y) * 0.12;
    pose((1 - Math.cos(elapsed * Math.PI / 8)) / 2); render();
  }
  function schedule() {
    cancelAnimationFrame(frame); frame = 0; last = 0;
    if (!disposed && !lost && active && !document.hidden) frame = requestAnimationFrame(tick);
  }
  const observer = new IntersectionObserver(entries => { active = entries[0].isIntersecting; schedule(); }); observer.observe(host);
  const dimensions = new ResizeObserver(resize); dimensions.observe(host);
  function down(event) { drag = { x: event.clientX, y: event.clientY, rx: targetX, ry: targetY }; canvas.setPointerCapture(event.pointerId); }
  function move(event) {
    if (!drag) return;
    targetY = THREE.MathUtils.clamp(drag.ry + (event.clientX - drag.x) * 0.006, -0.65, 0.65);
    targetX = THREE.MathUtils.clamp(drag.rx + (event.clientY - drag.y) * 0.004, -0.25, 0.25);
  }
  function up() { drag = null; }
  function key(event) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    targetY = THREE.MathUtils.clamp(targetY + (event.key === 'ArrowLeft' ? -0.1 : event.key === 'ArrowRight' ? 0.1 : 0), -0.65, 0.65);
    targetX = THREE.MathUtils.clamp(targetX + (event.key === 'ArrowUp' ? -0.1 : event.key === 'ArrowDown' ? 0.1 : 0), -0.25, 0.25);
  }
  function contextLost(event) { event.preventDefault(); lost = true; host.classList.remove('is-3d'); schedule(); }
  function contextRestored() { illuminate(); lost = false; resize(); schedule(); }
  const handlers = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['lostpointercapture', up], ['keydown', key], ['webglcontextlost', contextLost], ['webglcontextrestored', contextRestored]];
  handlers.forEach(([name, handler]) => canvas.addEventListener(name, handler));
  document.addEventListener('visibilitychange', schedule);
  function dispose() {
    if (disposed) return;
    disposed = true; cancelAnimationFrame(frame); observer.disconnect(); dimensions.disconnect();
    document.removeEventListener('visibilitychange', schedule);
    handlers.forEach(([name, handler]) => canvas.removeEventListener(name, handler));
    clearModel(); scene.background = null; scene.environment = null;
    Object.values(surface).forEach(texture => texture.dispose());
    keyLight.shadow.dispose(); environment?.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); host.classList.remove('is-3d');
  }
  try { illuminate(); update(initial); host.append(canvas); } catch (error) { dispose(); throw error; }
  return { update, dispose };
}
