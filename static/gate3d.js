import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { RGBELoader } from './vendor/RGBELoader.js';

const bytes = new Map();
const BASE_DIMENSIONS = { sliding: [4, 2], garage: [3, 2.2], swing: [4, 1.9] };
function resource(url) {
  if (!bytes.has(url)) bytes.set(url, fetch(url).then(response => {
    if (!response.ok) throw new Error(`Asset ${response.status}`);
    return response.arrayBuffer();
  }).catch(error => { bytes.delete(url); throw error; }));
  return bytes.get(url);
}
function release(root) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  root?.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    for (const mat of [].concat(object.material || [])) {
      materials.add(mat);
      Object.values(mat).forEach(value => { if (value?.isTexture) textures.add(value); });
    }
  });
  geometries.forEach(value => value.dispose()); materials.forEach(value => value.dispose()); textures.forEach(value => value.dispose());
}

export function createGate(host, initial) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;
  const canvas = renderer.domElement;
  canvas.className = 'gate-canvas'; canvas.tabIndex = 0;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28.1, 1.6, .05, 250);
  const light = new THREE.DirectionalLight(0xfff4e5, .8); light.position.set(-3, 8, 5);
  light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.normalBias = .002; light.shadow.bias = -.00015;
  Object.assign(light.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: .1, far: 80 });
  scene.add(light, light.target);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.ShadowMaterial({ opacity: .22 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .008; shadow.receiveShadow = true; scene.add(shadow);
  const button = document.createElement('button'); button.type = 'button'; button.className = 'gate-toggle'; button.textContent = 'Открыть ворота';
  host.append(canvas, button);
  let config, model, mixer, actions = [], duration = 0, version = 0, disposed = false, lost = false, visible = false, loaded = false;
  let frame = 0, hold = 0, elapsed = 0, last = 0, drawn = 0, count = 0, cpuMs = 0, fps = 0, opening = 0, manual = null, paused = false;
  let hdr, environment, drag, yaw = 0, pitch = 0, targetYaw = 0, targetPitch = 0, actuators = [];
  const direction = new THREE.Vector3(), target = new THREE.Vector3();
  function canRender() {
    if (disposed || lost || !loaded || document.hidden || !visible) return false;
    const b = host.getBoundingClientRect();
    return b.width > 0 && b.height > 0 && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth;
  }
  function userPaused() { return paused || host.closest('#banner')?.querySelector('.b-pause')?.getAttribute('aria-pressed') === 'true'; }
  function automatic() { return !userPaused() && !host.closest('#banner')?.classList.contains('paused') && manual === null; }
  function illuminate() {
    environment?.dispose();
    if (!hdr) return;
    hdr.needsUpdate = true;
    const generator = new THREE.PMREMGenerator(renderer);
    environment = generator.fromEquirectangular(hdr); generator.dispose();
    scene.environment = environment.texture; scene.background = hdr;
    scene.environmentIntensity = .75; scene.backgroundIntensity = .75; scene.backgroundBlurriness = .08;
    scene.environmentRotation.y = scene.backgroundRotation.y = -Math.PI / 9;
  }
  function pose(progress) {
    opening = THREE.MathUtils.clamp(progress, 0, 1);
    for (const action of actions) { action.paused = false; action.enabled = true; action.play(); }
    mixer?.setTime(opening * Math.max(0, duration - .00001));
    updateActuators();
    button.textContent = opening < .5 ? 'Открыть ворота' : 'Закрыть ворота';
  }
  function addActuators() {
    if (config.type !== 'swing') return;
    model.updateMatrixWorld(true);
    const leaves = [];
    model.traverse(object => { if (object.name.startsWith('Moving_')) leaves.push(object); });
    const housing = new THREE.MeshStandardMaterial({ color: 0x383e42, metalness: .45, roughness: .42 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xa9afb3, metalness: .85, roughness: .25 });
    for (const leaf of leaves) {
      const side = Math.sign(new THREE.Box3().setFromObject(leaf).getCenter(new THREE.Vector3()).x);
      const mount = new THREE.Object3D();
      mount.position.copy(leaf.worldToLocal(model.localToWorld(new THREE.Vector3(side * 1.25, .78, .14))));
      leaf.add(mount);
      const group = new THREE.Group(); group.name = 'Automation_Actuator'; model.add(group);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.038, .038, 1, 12), housing);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1, 12), steel);
      body.castShadow = rod.castShadow = true; group.add(body, rod);
      actuators.push({ start: new THREE.Vector3(side * 2.17, .78, .28), mount, body, rod });
    }
  }
  function updateActuators() {
    if (!actuators.length) return;
    model.updateMatrixWorld(true);
    for (const {start, mount, body, rod} of actuators) {
      const end = model.worldToLocal(mount.getWorldPosition(new THREE.Vector3()));
      const split = start.clone().lerp(end, .55);
      for (const [mesh, a, b] of [[body, start, split], [rod, split, end]]) {
        const delta = b.clone().sub(a);
        mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.scale.y = delta.length();
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
      }
    }
  }
  function resizeModel() {
    if (!model) return;
    const base = BASE_DIMENSIONS[config.type];
    const wr = config.width / (1000 * (model.userData.baseWidth ?? base[0]));
    const hr = config.height / (1000 * (model.userData.baseHeight ?? base[1]));
    const depth = config.type === 'garage' ? hr : wr;
    model.scale.set(wr, hr, depth);
    target.set(0, 1.12 * hr, -.15 * depth);
    direction.set(config.type === 'garage' ? 2.7 : 3, .5, config.type === 'garage' ? 7.15 : 7.75).multiplyScalar(Math.max(wr, hr));
    model.traverse(object => {
      if (object.name.startsWith('Automation_')) object.visible = config.automation !== false;
      let parent = object.parent;
      while (parent && !parent.name.startsWith('Moving_')) parent = parent.parent;
      if (!parent) return;
      for (const mat of [].concat(object.material || [])) if (mat.name.startsWith('GatePowderCoat') || mat.name.startsWith('RAL 7016')) mat.color.set(config.color);
    });
    canvas.setAttribute('aria-label', `${{ garage: 'Секционные', sliding: 'Откатные', swing: 'Распашные' }[config.type]} ворота, ${config.width} на ${config.height} мм. Стрелки — поворот, Enter — открыть или закрыть.`);
  }
  function render() {
    if (!canRender()) return;
    const offset = direction.clone();
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    offset.y += Math.sin(pitch) * offset.length();
    camera.position.copy(target).add(offset); camera.lookAt(target);
    renderer.info.reset();
    const start = performance.now(); renderer.render(scene, camera);
    cpuMs = cpuMs ? cpuMs * .9 + (performance.now() - start) * .1 : performance.now() - start;
    host.classList.add('is-3d'); host.removeAttribute('aria-busy');
    Object.assign(canvas.dataset, { frames: String(++count), calls: String(renderer.info.render.calls), triangles: String(renderer.info.render.triangles),
      textures: String(renderer.info.memory.textures), geometries: String(renderer.info.memory.geometries), cpuMs: cpuMs.toFixed(2), fps: fps.toFixed(1),
      opening: opening.toFixed(4), shadowSize: '1024', model: config.type, animatedNodes: String(actions.reduce((n, action) => n + action.getClip().tracks.length / 2, 0)) });
  }
  function resize() {
    if (disposed || lost) return;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(.4 / camera.aspect)); camera.updateProjectionMatrix(); render();
  }
  function tick(now) {
    frame = 0;
    if (!canRender()) return;
    if (now - drawn < 33) { frame = requestAnimationFrame(tick); return; }
    const delta = last ? Math.min((now - last) / 1000, 6) : 0; last = now;
    const previousOpening = opening, previousYaw = yaw, previousPitch = pitch;
    fps = fps ? fps * .9 + 1000 / Math.max(1, now - drawn) * .1 : 1000 / Math.max(1, now - drawn); drawn = now;
    yaw += (targetYaw - yaw) * .2; pitch += (targetPitch - pitch) * .2;
    if (automatic()) {
      elapsed += delta;
      const t = elapsed % 6;
      pose(t < .5 ? 0 : t < 2.75 ? (t - .5) / 2.25 : t < 3.75 ? 1 : (6 - t) / 2.25);
    } else if (manual !== null && !userPaused()) {
      const step = delta / 2.25;
      pose(Math.abs(manual - opening) <= step ? manual : opening + Math.sign(manual - opening) * step);
    }
    const orbiting = Math.abs(targetYaw - yaw) + Math.abs(targetPitch - pitch) > .0001;
    if (opening !== previousOpening || yaw !== previousYaw || pitch !== previousPitch) render();
    const t = elapsed % 6;
    if (automatic() && !orbiting && (t < .5 || (t >= 2.75 && t < 3.75))) {
      hold = setTimeout(() => { hold = 0; if (canRender()) frame = requestAnimationFrame(tick); }, ((t < .5 ? .5 : 3.75) - t) * 1000 + 1);
    } else if (automatic() || (manual !== null && !userPaused() && Math.abs(manual - opening) > .00001) || orbiting) frame = requestAnimationFrame(tick);
  }
  function schedule() {
    cancelAnimationFrame(frame); clearTimeout(hold); hold = 0; frame = 0; last = 0;
    if (canRender()) frame = requestAnimationFrame(tick);
  }
  function clearModel() {
    loaded = false; actuators = []; host.classList.remove('is-3d');
    mixer?.stopAllAction(); if (model) { mixer?.uncacheRoot(model); scene.remove(model); release(model); }
    model = null; mixer = null; actions = [];
  }
  async function update(next) {
    const changed = config?.type !== next.type;
    config = { ...next }; paused = !!next.paused;
    if (!changed) { resizeModel(); resize(); schedule(); return; }
    const current = ++version; clearModel(); elapsed = 0; opening = 0; manual = null;
    host.setAttribute('aria-busy', 'true');
    try {
      const [buffer, sky] = await Promise.all([resource(`/static/models/${config.type}.glb`), resource('/static/models/kloppenheim_06_1k.hdr')]);
      if (disposed || current !== version) return;
      const gltf = await new GLTFLoader().parseAsync(buffer.slice(0), '/static/models/');
      if (disposed || current !== version) { release(gltf.scene); return; }
      model = gltf.scene;
      model.traverse(object => {
        if (!object.isMesh) return;
        const contact = [].concat(object.material || []).some(mat => mat.name.startsWith('ContactOcclusion'));
        if (contact) for (const mat of [].concat(object.material)) { mat.depthWrite = false; mat.side = THREE.DoubleSide; }
        object.castShadow = !contact; object.receiveShadow = !contact;
      });
      scene.add(model); mixer = new THREE.AnimationMixer(model);
      duration = Math.max(0, ...gltf.animations.map(clip => clip.duration));
      actions = gltf.animations.map(clip => { const action = mixer.clipAction(clip); action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; return action; });
      if (!hdr) {
        const data = new RGBELoader().parse(sky);
        let brightest = -Infinity, pixel = 0;
        for (let i = 0; i < data.width * data.height / 2; i++) {
          const value = data.type === THREE.HalfFloatType ? THREE.DataUtils.fromHalfFloat(data.data[i * 4]) + THREE.DataUtils.fromHalfFloat(data.data[i * 4 + 1]) + THREE.DataUtils.fromHalfFloat(data.data[i * 4 + 2]) : data.data[i * 4] + data.data[i * 4 + 1] + data.data[i * 4 + 2];
          if (value > brightest) { brightest = value; pixel = i; }
        }
        const azimuth = ((pixel % data.width + .5) / data.width - .5) * Math.PI * 2;
        light.position.set(Math.cos(azimuth), .65, Math.sin(azimuth)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 9).normalize().multiplyScalar(18);
        hdr = new THREE.DataTexture(data.data, data.width, data.height, THREE.RGBAFormat, data.type);
        hdr.mapping = THREE.EquirectangularReflectionMapping; hdr.minFilter = hdr.magFilter = THREE.LinearFilter; hdr.colorSpace = THREE.LinearSRGBColorSpace;
        hdr.flipY = true; hdr.generateMipmaps = false;
        illuminate();
      }
      pose(0); addActuators();
      loaded = true; resizeModel(); pose(0); resize(); schedule();
    } catch {
      if (disposed || current !== version) return;
      clearModel(); host.removeAttribute('aria-busy'); host.dataset.fallback = 'true'; host.dispatchEvent(new Event('gateerror'));
    }
  }
  function setOpening(value) {
    if (!Number.isFinite(value)) throw new RangeError('Opening must be finite');
    manual = THREE.MathUtils.clamp(value, 0, 1); schedule();
  }
  function toggle() { setOpening(opening < .5 ? 1 : 0); }
  function down(event) { if (event.button !== 0) return; drag = { x: event.clientX, y: event.clientY, yaw: targetYaw, pitch: targetPitch }; canvas.focus({ preventScroll: true }); canvas.setPointerCapture(event.pointerId); }
  function move(event) { if (!drag) return; targetYaw = THREE.MathUtils.clamp(drag.yaw + (event.clientX - drag.x) * .004, -Math.PI * 35 / 180, Math.PI * 35 / 180); targetPitch = THREE.MathUtils.clamp(drag.pitch + (event.clientY - drag.y) * .002, -.12, .12); schedule(); }
  function up() { drag = null; }
  function key(event) {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(); return; }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault(); targetYaw = THREE.MathUtils.clamp(targetYaw + (event.key === 'ArrowLeft' ? -.1 : event.key === 'ArrowRight' ? .1 : 0), -.61, .61);
    targetPitch = THREE.MathUtils.clamp(targetPitch + (event.key === 'ArrowUp' ? -.06 : event.key === 'ArrowDown' ? .06 : 0), -.12, .12); schedule();
  }
  function contextLost(event) { event.preventDefault(); lost = true; host.classList.remove('is-3d'); cancelAnimationFrame(frame); clearTimeout(hold); }
  function contextRestored() { lost = false; illuminate(); resize(); schedule(); }
  const handlers = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['lostpointercapture', up], ['keydown', key], ['webglcontextlost', contextLost], ['webglcontextrestored', contextRestored]];
  handlers.forEach(([name, handler]) => canvas.addEventListener(name, handler)); button.addEventListener('click', toggle);
  const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; schedule(); }); observer.observe(host);
  const dimensions = new ResizeObserver(resize); dimensions.observe(host);
  const banner = host.closest('#banner'), mutations = new MutationObserver(schedule);
  if (banner) mutations.observe(banner, { attributes: true, attributeFilter: ['class', 'hidden'] });
  document.addEventListener('visibilitychange', schedule);
  function dispose() {
    if (disposed) return;
    disposed = true; ++version; cancelAnimationFrame(frame); clearTimeout(hold); observer.disconnect(); dimensions.disconnect(); mutations.disconnect();
    document.removeEventListener('visibilitychange', schedule); handlers.forEach(([name, handler]) => canvas.removeEventListener(name, handler)); button.removeEventListener('click', toggle);
    clearModel(); scene.environment = null; scene.background = null; environment?.dispose(); hdr?.dispose();
    shadow.geometry.dispose(); shadow.material.dispose(); light.shadow.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); button.remove();
  }
  update(initial);
  return { update, dispose, setOpening, setPaused(value) { paused = !!value; schedule(); } };
}
