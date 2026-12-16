import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { RGBELoader } from './vendor/RGBELoader.js';
import { createDoor } from './services/sectional-door.js';
import { architecturalDetails } from './services/garage-details.js';
import { removeCoplanarFaces } from './services/garage-geometry.js';
import {
  buildingLighting,
  doorMaps,
  fitSunShadow,
  garageRendering,
  interiorReflection,
} from './services/garage-rendering.js';

const bytes = new Map();
function resource(url) {
  if (!bytes.has(url))
    bytes.set(
      url,
      fetch(url)
        .then((response) => {
          if (!response.ok) throw new Error(`Asset ${response.status}`);
          return response.arrayBuffer();
        })
        .catch((error) => {
          bytes.delete(url);
          throw error;
        }),
    );
  return bytes.get(url);
}
function release(root) {
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set();
  root?.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    for (const mat of [].concat(object.material || [])) {
      materials.add(mat);
      Object.values(mat).forEach((value) => {
        if (value?.isTexture && !value.userData.externallyManaged) textures.add(value);
      });
    }
  });
  geometries.forEach((value) => value.dispose());
  materials.forEach((value) => value.dispose());
  textures.forEach((value) => value.dispose());
}

export function createGate(host, initial) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;
  const canvas = renderer.domElement;
  canvas.className = 'gate-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'slider');
  canvas.setAttribute('aria-valuemin', '0');
  canvas.setAttribute('aria-valuemax', '100');
  canvas.setAttribute('aria-orientation', 'vertical');
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(28.1, 1.6, 0.25, 45);
  const mobile = matchMedia('(max-width: 768px)').matches;
  const pipeline = garageRendering(renderer, scene, camera);
  const light = new THREE.DirectionalLight(0xffffff, 3);
  light.color.setRGB(1, 0.86, 0.7, THREE.LinearSRGBColorSpace);
  light.position.set(-7, 5.5, 5).normalize().multiplyScalar(18);
  light.castShadow = true;
  light.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  light.shadow.radius = 3;
  light.shadow.normalBias = 0.025;
  light.shadow.bias = -0.00015;
  Object.assign(light.shadow.camera, {
    left: -12,
    right: 12,
    top: 12,
    bottom: -12,
    near: 0.1,
    far: 80,
  });
  scene.add(light, light.target);
  const interiorLight = new THREE.PointLight(0xffba72, 18, 2.6, 2);
  interiorLight.position.set(0, 3.9, -2.2);
  scene.add(interiorLight);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.ShadowMaterial({ opacity: 0.22 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.025;
  shadow.receiveShadow = true;
  scene.add(shadow);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'gate-toggle';
  button.textContent = 'Открыть ворота';
  host.append(canvas, button);
  const doorMaterials = new Map();
  let config,
    model,
    building,
    door,
    maps,
    disposeReflection,
    doorKey,
    version = 0,
    disposed = false,
    lost = false,
    visible = false,
    warming = false,
    loaded = false;
  let frame = 0,
    hold = 0,
    elapsed = 0,
    last = 0,
    drawn = 0,
    count = 0,
    cpuMs = 0,
    fps = 0,
    opening = 0,
    renderedOpening = 0,
    manual = null,
    manualActive = false,
    paused = false;
  let hdr,
    environment,
    drag,
    yaw = 0,
    pitch = 0,
    targetYaw = 0,
    targetPitch = 0;
  const direction = new THREE.Vector3(),
    target = new THREE.Vector3(),
    aimDirection = new THREE.Vector3(),
    aimTarget = new THREE.Vector3();
  function canRender() {
    if (disposed || lost || !loaded || document.hidden || !visible) return false;
    const b = host.getBoundingClientRect();
    return (
      b.width > 0 &&
      b.height > 0 &&
      b.bottom > 0 &&
      b.top < innerHeight &&
      b.right > 0 &&
      b.left < innerWidth
    );
  }
  function userPaused() {
    return (
      paused ||
      host.closest('#banner')?.querySelector('.b-pause')?.getAttribute('aria-pressed') === 'true'
    );
  }
  function automatic() {
    return (
      !userPaused() && !host.closest('#banner')?.classList.contains('paused') && manual === null
    );
  }
  function openingInMotion() {
    if (drag?.door) return true;
    if (automatic()) {
      const t = elapsed % 6;
      return (t >= 0.5 && t < 2.75) || t >= 3.75;
    }
    return (
      manual !== null && (manualActive || !userPaused()) && Math.abs(manual - opening) > 0.00001
    );
  }
  function illuminate() {
    environment?.dispose();
    if (!hdr) return;
    hdr.needsUpdate = true;
    const generator = new THREE.PMREMGenerator(renderer);
    environment = generator.fromEquirectangular(hdr);
    generator.dispose();
    scene.environment = environment.texture;
    scene.background = hdr;
    scene.environmentIntensity = 0.35;
    scene.backgroundIntensity = 0.65;
    scene.backgroundBlurriness = 0.3;
    scene.environmentRotation.y = scene.backgroundRotation.y = -Math.PI / 9;
  }
  function pose(progress) {
    if (opening !== progress) renderer.shadowMap.needsUpdate = true;
    opening = THREE.MathUtils.clamp(progress, 0, 1);
    door?.pose(opening);
    button.textContent = opening < 0.5 ? 'Открыть ворота' : 'Закрыть ворота';
    canvas.setAttribute('aria-valuenow', String(Math.round(opening * 100)));
    canvas.setAttribute('aria-valuetext', `Открыто на ${Math.round(opening * 100)}%`);
  }
  function resizeModel() {
    if (!model) return;
    const key = JSON.stringify([config.width, config.height]);
    if (key !== doorKey) {
      up();
      door?.highlight(false);
      hovered = false;
      door?.dispose();
      let plaster, stone;
      building.traverse((object) => {
        for (const material of [].concat(object.material || []))
          if (material.name === 'FacadePlaster') plaster = material;
          else if (material.name === 'Limestone plinth') stone = material;
      });
      if (!plaster) throw new Error('Building requires FacadePlaster');
      door = createDoor(config, plaster, maps, stone, doorMaterials);
      model.add(door.root);
      renderer.shadowMap.needsUpdate = true;
      door.pose(opening);
      doorKey = key;
      aimTarget.set(0, door.height / 2 + 0.65, -0.45);
      aimDirection.set(
        -2.4 - door.width * 0.12,
        0.15 - (door.height - 1.8) * 0.15,
        4 + door.width * 1.2,
      );
      if (!count) {
        target.copy(aimTarget);
        direction.copy(aimDirection);
      }
    }
    if (door.configure(config)) renderer.shadowMap.needsUpdate = true;
    canvas.setAttribute(
      'aria-label',
      `Гаражные секционные ворота, ${config.width} на ${config.height} мм. Вверх/вниз — открыть/закрыть, влево/вправо — поворот, Enter — переключить.`,
    );
  }
  function render(moving = false) {
    if (disposed || lost || (!warming && !canRender())) return;
    const offset = direction.clone();
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    offset.y += Math.sin(pitch) * offset.length();
    offset.y -= opening * 0.95;
    camera.position.copy(target).add(offset);
    camera.position.y = Math.max(0.75, camera.position.y);
    camera.lookAt(target);
    renderer.info.reset();
    const inMotion = !warming && openingInMotion();
    const doorMoving = !warming && (opening !== renderedOpening || inMotion);
    renderedOpening = opening;
    pipeline.interact(
      !doorMoving &&
        (moving || !!drag || Math.abs(targetYaw - yaw) + Math.abs(targetPitch - pitch) > 0.0001),
      inMotion,
    );
    const start = performance.now();
    pipeline.render();
    if (warming) return;
    cpuMs = cpuMs ? cpuMs * 0.9 + (performance.now() - start) * 0.1 : performance.now() - start;
    host.classList.add('is-3d');
    host.removeAttribute('aria-busy');
    Object.assign(canvas.dataset, {
      frames: String(++count),
      calls: String(renderer.info.render.calls),
      triangles: String(renderer.info.render.triangles),
      textures: String(renderer.info.memory.textures),
      geometries: String(renderer.info.memory.geometries),
      cpuMs: cpuMs.toFixed(2),
      fps: fps.toFixed(1),
      opening: opening.toFixed(4),
      shadowSize: String(light.shadow.mapSize.x),
      quality: pipeline.quality,
      model: config.type,
      animatedNodes: String(door.sections.length),
    });
  }
  function resize() {
    if (disposed || lost) return;
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const shadowSize = matchMedia('(max-width: 768px)').matches ? 1024 : 2048;
    if (light.shadow.mapSize.x !== shadowSize) {
      light.shadow.map?.dispose();
      light.shadow.map = null;
      light.shadow.mapSize.set(shadowSize, shadowSize);
      renderer.shadowMap.needsUpdate = true;
    }
    pipeline.resize(w, h);
    camera.aspect = w / h;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(0.4 / camera.aspect));
    camera.updateProjectionMatrix();
    render();
  }
  function tick(now) {
    frame = 0;
    if (!canRender()) return;
    if (now - drawn < 33) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const delta = last ? Math.min((now - last) / 1000, 6) : 0;
    if (last && drawn) pipeline.observeFrame(now - drawn);
    last = now;
    const previousOpening = opening,
      previousYaw = yaw,
      previousPitch = pitch;
    fps = fps
      ? fps * 0.9 + (1000 / Math.max(1, now - drawn)) * 0.1
      : 1000 / Math.max(1, now - drawn);
    drawn = now;
    yaw += (targetYaw - yaw) * 0.2;
    pitch += (targetPitch - pitch) * 0.2;
    const framingBlend = 1 - Math.exp(-8 * Math.min(delta, 0.1));
    target.lerp(aimTarget, framingBlend);
    direction.lerp(aimDirection, framingBlend);
    const reframing = target.distanceTo(aimTarget) + direction.distanceTo(aimDirection) > 0.0001;
    if (automatic()) {
      elapsed += delta;
      const t = elapsed % 6;
      pose(t < 0.5 ? 0 : t < 2.75 ? (t - 0.5) / 2.25 : t < 3.75 ? 1 : (6 - t) / 2.25);
    } else if (manual !== null && (manualActive || !userPaused()) && !drag?.door) {
      const step = delta / 2.25;
      pose(
        Math.abs(manual - opening) <= step ? manual : opening + Math.sign(manual - opening) * step,
      );
    }
    const orbiting = Math.abs(targetYaw - yaw) + Math.abs(targetPitch - pitch) > 0.0001;
    const t = elapsed % 6;
    const openingMoving = openingInMotion();
    if (opening !== previousOpening || yaw !== previousYaw || pitch !== previousPitch || reframing)
      render(openingMoving || orbiting || reframing);
    if (automatic() && !orbiting && !reframing && (t < 0.5 || (t >= 2.75 && t < 3.75))) {
      hold = setTimeout(
        () => {
          hold = 0;
          drawn = 0;
          if (canRender()) frame = requestAnimationFrame(tick);
        },
        ((t < 0.5 ? 0.5 : 3.75) - t) * 1000 + 1,
      );
    } else if (
      automatic() ||
      reframing ||
      (manual !== null &&
        (manualActive || !userPaused()) &&
        Math.abs(manual - opening) > 0.00001) ||
      orbiting
    )
      frame = requestAnimationFrame(tick);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    clearTimeout(hold);
    hold = 0;
    frame = 0;
    last = 0;
    if (canRender()) frame = requestAnimationFrame(tick);
  }
  function clearModel() {
    loaded = false;
    warming = false;
    host.classList.remove('is-3d');
    disposeReflection?.();
    disposeReflection = null;
    door?.dispose();
    doorMaterials.forEach((material) => material.dispose?.());
    doorMaterials.clear();
    if (model) {
      scene.remove(model);
      release(model);
    }
    Object.values(maps || {}).forEach((texture) => texture.dispose());
    model = null;
    building = door = maps = doorKey = null;
  }
  async function update(next) {
    const changed = config?.type !== next.type;
    config = { ...next };
    paused = !!next.paused;
    if (!changed) {
      resizeModel();
      resize();
      schedule();
      return;
    }
    const current = ++version;
    clearModel();
    elapsed = 0;
    opening = 0;
    manual = null;
    host.setAttribute('aria-busy', 'true');
    let pendingModel;
    try {
      const results = await Promise.allSettled([
        resource('/static/models/garage_building.glb').then((buffer) =>
          new GLTFLoader().parseAsync(buffer.slice(0), '/static/models/'),
        ),
        resource('/static/models/kloppenheim_06_1k.hdr'),
        doorMaps(renderer),
      ]);
      const gltf = results[0].status === 'fulfilled' ? results[0].value : null;
      const loadedMaps = results[2].status === 'fulfilled' ? results[2].value : null;
      if (
        disposed ||
        current !== version ||
        results.some((result) => result.status === 'rejected')
      ) {
        release(gltf?.scene);
        Object.values(loadedMaps || {}).forEach((texture) => texture.dispose());
        if (!disposed && current === version) throw new Error('Garage assets unavailable');
        return;
      }
      const sky = results[1].value;
      pendingModel = gltf.scene;
      maps = loadedMaps;
      building = gltf.scene;
      building.name = 'FixedBuilding';
      model = new THREE.Group();
      model.add(building);
      pendingModel = null;
      model.traverse((object) => {
        if (!object.isMesh) return;
        if (object.material?.name === 'FacadePlaster') {
          const geometry = removeCoplanarFaces(object.geometry);
          if (geometry !== object.geometry) {
            object.geometry.dispose();
            object.geometry = geometry;
          }
        }
        const contact = []
          .concat(object.material || [])
          .some((mat) => mat.name.startsWith('ContactOcclusion'));
        if (contact)
          for (const mat of [].concat(object.material)) {
            mat.depthWrite = false;
            mat.side = THREE.DoubleSide;
            mat.polygonOffset = true;
            mat.polygonOffsetFactor = -1;
            mat.polygonOffsetUnits = -1;
          }
        object.castShadow = !contact;
        object.receiveShadow = !contact;
        for (const mat of [].concat(object.material || [])) {
          Object.values(mat).forEach((value) => {
            if (value?.isTexture) {
              value.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
              value.generateMipmaps = true;
              value.minFilter = THREE.LinearMipmapLinearFilter;
            }
          });
          if (mat.name === 'FacadePlaster') mat.color.set('#d5d1c6');
          if (mat.name.startsWith('Driveway batch')) {
            mat.color.set(['#888b86', '#90928b', '#95968f', '#8c8d86'][Number(mat.name.slice(-1))]);
            mat.normalScale.set(0.7, 0.7);
          }
          if (mat.name.startsWith('Garage concrete')) {
            mat.color.set('#747871');
            mat.normalScale.set(0.45, 0.45);
            mat.roughness = 0.4;
          }
        }
        buildingLighting(object, maps);
      });
      scene.add(model);
      architecturalDetails(building, maps);
      if (!hdr) {
        const data = new RGBELoader().parse(sky);
        hdr = new THREE.DataTexture(
          data.data,
          data.width,
          data.height,
          THREE.RGBAFormat,
          data.type,
        );
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        hdr.minFilter = hdr.magFilter = THREE.LinearFilter;
        hdr.colorSpace = THREE.LinearSRGBColorSpace;
        hdr.flipY = true;
        hdr.generateMipmaps = false;
        illuminate();
      }
      fitSunShadow(light, building);
      disposeReflection = interiorReflection(renderer, scene, building);
      pose(0);
      resizeModel();
      pose(0);
      const textures = new Set(Object.values(maps));
      model.traverse((o) => {
        for (const material of [].concat(o.material || []))
          for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      });
      textures.forEach((texture) => renderer.initTexture(texture));
      loaded = true;
      warming = true;
      for (const finish of ['paint', 'oak']) {
        door.configure({ ...config, finish });
        render(false);
        render(true);
      }
      door.configure(config);
      if (disposed || current !== version) return;
      warming = false;
      resize();
      schedule();
    } catch {
      release(pendingModel);
      if (disposed || current !== version) return;
      clearModel();
      host.removeAttribute('aria-busy');
      host.dataset.fallback = 'true';
      host.dispatchEvent(new Event('gateerror'));
    }
  }
  function setOpening(value) {
    if (!Number.isFinite(value)) throw new RangeError('Opening must be finite');
    manual = THREE.MathUtils.clamp(value, 0, 1);
    manualActive = true;
    schedule();
  }
  function toggle() {
    setOpening(opening < 0.5 ? 1 : 0);
  }
  const ray = new THREE.Raycaster(),
    pointer = new THREE.Vector2();
  let hovered = false;
  function overDoor(x, y) {
    if (!loaded || lost || !door) return false;
    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      ((x - bounds.left) / bounds.width) * 2 - 1,
      1 - ((y - bounds.top) / bounds.height) * 2,
    );
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObject(model, true).find(({ object }) => {
      for (let node = object; node; node = node.parent) if (!node.visible) return false;
      return true;
    });
    for (let node = hit?.object; node; node = node.parent)
      if (door.sections.includes(node)) return true;
    return false;
  }
  function hover(value) {
    if (hovered === value) return;
    hovered = value;
    door?.highlight(value);
    canvas.style.cursor = value ? 'grab' : '';
    render();
  }
  function down(event) {
    if (event.button !== 0 || event.isPrimary === false || drag || !loaded) return;
    const hit = overDoor(event.clientX, event.clientY),
      bounds = canvas.getBoundingClientRect();
    const bottom = new THREE.Vector3(0, 0, -0.46).project(camera);
    const top = new THREE.Vector3(0, door.travel, -0.46).project(camera);
    drag = {
      id: event.pointerId,
      door: hit,
      moved: false,
      opening,
      x: event.clientX,
      y: event.clientY,
      distance: Math.max(40, (Math.abs(top.y - bottom.y) * bounds.height) / 2),
      yaw: targetYaw,
      pitch: targetPitch,
    };
    manual = opening;
    manualActive = true;
    if (hit) {
      targetYaw = yaw;
      targetPitch = pitch;
      canvas.style.touchAction = 'none';
      canvas.style.cursor = 'grabbing';
      cancelAnimationFrame(frame);
      clearTimeout(hold);
      frame = hold = 0;
    }
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
  }
  function move(event) {
    if (!drag) {
      hover(overDoor(event.clientX, event.clientY));
      return;
    }
    if (event.pointerId !== drag.id) return;
    drag.moved ||= Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 4;
    if (drag.door) {
      event.preventDefault();
      if (drag.moved) {
        manual = THREE.MathUtils.clamp(
          drag.opening + (drag.y - event.clientY) / drag.distance,
          0,
          1,
        );
        pose(manual);
        render();
      }
      return;
    }
    targetYaw = THREE.MathUtils.clamp(
      drag.yaw + (event.clientX - drag.x) * 0.004,
      (-Math.PI * 35) / 180,
      (Math.PI * 35) / 180,
    );
    targetPitch = THREE.MathUtils.clamp(drag.pitch + (event.clientY - drag.y) * 0.002, -0.12, 0.12);
    schedule();
  }
  function up(event) {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    const click = drag.door && !drag.moved && event?.type === 'pointerup';
    const id = drag.id;
    drag = null;
    canvas.style.touchAction = '';
    canvas.style.cursor = hovered ? 'grab' : '';
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    render();
    if (click) toggle();
    else schedule();
  }
  function touch(event) {
    const point = event.touches[0];
    if (point && (drag?.door || overDoor(point.clientX, point.clientY))) event.preventDefault();
  }
  function key(event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle();
      return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      setOpening(opening + (event.key === 'ArrowUp' ? 0.1 : -0.1));
      return;
    }
    targetYaw = THREE.MathUtils.clamp(
      targetYaw + (event.key === 'ArrowLeft' ? -0.1 : event.key === 'ArrowRight' ? 0.1 : 0),
      -0.61,
      0.61,
    );
    targetPitch = THREE.MathUtils.clamp(
      targetPitch + (event.key === 'ArrowUp' ? -0.06 : event.key === 'ArrowDown' ? 0.06 : 0),
      -0.12,
      0.12,
    );
    schedule();
  }
  function contextLost(event) {
    event.preventDefault();
    lost = true;
    up();
    host.classList.remove('is-3d');
    cancelAnimationFrame(frame);
    clearTimeout(hold);
  }
  function contextRestored() {
    lost = false;
    renderer.shadowMap.needsUpdate = true;
    illuminate();
    resize();
    schedule();
  }
  const handlers = [
    ['pointerdown', down],
    ['pointermove', move],
    [
      'pointerleave',
      () => {
        if (!drag) hover(false);
      },
    ],
    ['pointerup', up],
    ['pointercancel', up],
    ['lostpointercapture', up],
    ['keydown', key],
    ['webglcontextlost', contextLost],
    ['webglcontextrestored', contextRestored],
  ];
  handlers.forEach(([name, handler]) => canvas.addEventListener(name, handler));
  canvas.addEventListener('touchstart', touch, { passive: false });
  button.addEventListener('click', toggle);
  const observer = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    schedule();
  });
  observer.observe(host);
  const dimensions = new ResizeObserver(resize);
  dimensions.observe(host);
  const banner = host.closest('#banner'),
    mutations = new MutationObserver(schedule);
  const pauseButton = banner?.querySelector('.b-pause');
  function pauseManual() {
    manualActive = false;
  }
  pauseButton?.addEventListener('click', pauseManual);
  if (banner) mutations.observe(banner, { attributes: true, attributeFilter: ['class', 'hidden'] });
  document.addEventListener('visibilitychange', schedule);
  function dispose() {
    if (disposed) return;
    disposed = true;
    up();
    ++version;
    cancelAnimationFrame(frame);
    clearTimeout(hold);
    observer.disconnect();
    dimensions.disconnect();
    mutations.disconnect();
    document.removeEventListener('visibilitychange', schedule);
    handlers.forEach(([name, handler]) => canvas.removeEventListener(name, handler));
    canvas.removeEventListener('touchstart', touch);
    button.removeEventListener('click', toggle);
    pauseButton?.removeEventListener('click', pauseManual);
    clearModel();
    scene.environment = null;
    scene.background = null;
    environment?.dispose();
    hdr?.dispose();
    shadow.geometry.dispose();
    shadow.material.dispose();
    light.shadow.dispose();
    pipeline.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    button.remove();
  }
  update(initial);
  return {
    update,
    dispose,
    setOpening,
    setPaused(value) {
      paused = !!value;
      manualActive = false;
      schedule();
    },
  };
}
