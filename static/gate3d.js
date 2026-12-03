import * as THREE from './vendor/three.module.min.js';

export function createGate(host, initial) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  const canvas = renderer.domElement;
  canvas.className = 'gate-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '3D-модель ворот. Перетаскивайте или используйте стрелки для поворота.');
  canvas.textContent = 'Объёмная модель ворот; тип, размер и цвет указаны рядом с изображением.';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xd6eaff, 0x6d7784, 3.2));
  for (const [color, intensity, position] of [[0xffffff, 5, [4, 7, 5]], [0x98caff, 3, [-5, 3, -4]], [0xffffff, 2, [-3, 2, 5]]]) {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(...position);
    scene.add(light);
  }
  const world = new THREE.Group();
  scene.add(world);
  let model, panels = [], hinges = [], leaf, config, elapsed = 0, last = 0, drawn = 0;
  let active = false, frame = 0, disposed = false, lost = false;
  let targetX = -0.08, targetY = -0.24, drag = null;
  function clearModel() {
    if (!model) return;
    model.traverse(object => {
      object.geometry?.dispose();
      if (object.material) object.material.dispose();
    });
    world.remove(model);
  }
  function update(next) {
    config = next;
    canvas.setAttribute('aria-label', `${{garage:'Секционные',sliding:'Откатные',swing:'Распашные'}[next.type]} ворота, ${next.width} на ${next.height} мм. Перетаскивайте или используйте стрелки для поворота.`);
    clearModel();
    panels = []; hinges = []; leaf = null;
    model = new THREE.Group();
    world.add(model);
    const w = next.width / 1000, h = next.height / 1000;
    const paint = new THREE.MeshStandardMaterial({ color: next.color, metalness: 0.62, roughness: 0.3 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x9aa7b4, metalness: 0.75, roughness: 0.26 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x202a35, metalness: 0.4, roughness: 0.55 });
    function box(parent, x, y, z, sx, sy, sz, material) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material.clone());
      mesh.position.set(x, y, z); parent.add(mesh); return mesh;
    }
    for (const x of [-w / 2 - 0.1, w / 2 + 0.1]) {
      box(model, x, h / 2, 0, 0.16, h + 0.22, 0.23, metal);
      box(model, x, 0.025, 0, 0.35, 0.05, 0.42, dark);
    }
    box(model, 0, -0.09, -0.4, w * 2.6, 0.09, Math.max(3, h + 1), dark);
    function sheet(parent, width, offset) {
      box(parent, offset, h / 2, 0, width, h, 0.075, paint);
      for (let x = -width / 2 + 0.09; x < width / 2; x += 0.14) box(parent, offset + x, h / 2, 0.055, 0.028, h - 0.08, 0.045, paint);
      for (const y of [0.045, h - 0.045]) box(parent, offset, y, 0.09, width, 0.09, 0.08, metal);
      for (const x of [-width / 2 + 0.035, width / 2 - 0.035]) box(parent, offset + x, h / 2, 0.09, 0.07, h, 0.08, metal);
    }
    if (next.type === 'garage') {
      box(model, 0, h + 0.11, 0, w + 0.36, 0.18, 0.25, metal);
      for (const x of [-w / 2, w / 2]) box(model, x, h + 0.4, -h / 2, 0.045, 0.045, h, metal);
      const count = Math.max(4, Math.round(h / 0.45)), ph = h / count;
      for (let i = 0; i < count; i++) {
        const panel = new THREE.Group();
        box(panel, 0, 0, 0, w - 0.07, ph - 0.018, 0.09, paint);
        for (const y of [-ph * 0.26, ph * 0.26]) box(panel, 0, y, 0.05, w - 0.1, 0.008, 0.012, metal);
        panel.userData.base = (i + 0.5) * ph;
        model.add(panel); panels.push(panel);
      }
    } else if (next.type === 'sliding') {
      leaf = new THREE.Group(); model.add(leaf); sheet(leaf, w, 0);
      for (const x of [-w * 0.3, w * 0.3]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.09, 20), metal.clone());
        wheel.rotation.x = Math.PI / 2; wheel.position.set(x, 0.02, 0); leaf.add(wheel);
      }
      box(model, 0, 0, 0, w * 2.5, 0.025, 0.09, metal);
    } else {
      for (const side of [-1, 1]) {
        const hinge = new THREE.Group(); hinge.position.x = side * w / 2;
        hinge.userData.side = side; sheet(hinge, w / 2 - 0.025, -side * w / 4);
        model.add(hinge); hinges.push(hinge);
      }
    }
    if (next.automation) box(model, w / 2 + 0.24, next.type === 'garage' ? h + 0.3 : 0.16, -0.12, 0.26, 0.3, 0.3, dark);
    paint.dispose(); metal.dispose(); dark.dispose();
    resize();
  }
  function pose(progress) {
    const h = config.height / 1000, radius = 0.38, arc = Math.PI * radius / 2;
    const w = config.width / 1000, sliding = config.type === 'sliding';
    camera.position.set(w * 0.24, h * 1.02, Math.max(h * 2.5, w * (sliding ? 2.5 + progress : 1.7) / camera.aspect));
    camera.lookAt(sliding ? -w * (0.12 + progress * 0.32) : 0, h * 0.5, -0.2);
    for (const panel of panels) {
      const distance = panel.userData.base + progress * (h + arc);
      const angle = Math.min(Math.PI / 2, Math.max(0, (distance - h) / radius));
      panel.position.set(0, distance <= h ? distance : h + radius * Math.sin(angle),
        distance <= h ? 0 : -radius * (1 - Math.cos(angle)) - Math.max(0, distance - h - arc));
      panel.rotation.x = -angle;
    }
    if (leaf) leaf.position.x = -progress * config.width / 1000 * 1.02;
    for (const hinge of hinges) hinge.rotation.y = hinge.userData.side * progress * 1.35;
  }
  function resize() {
    if (disposed) return;
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height || !config) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    pose((1 - Math.cos(elapsed * Math.PI / 8)) / 2);
    renderer.render(scene, camera);
    host.classList.add('is-3d');
  }
  function tick(now) {
    frame = 0;
    if (disposed || lost || !active || document.hidden) return;
    frame = requestAnimationFrame(tick);
    if (now - drawn < 33) return;
    elapsed += last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now; drawn = now;
    world.rotation.x += (targetX - world.rotation.x) * 0.12;
    world.rotation.y += (targetY - world.rotation.y) * 0.12;
    pose((1 - Math.cos(elapsed * Math.PI / 8)) / 2);
    renderer.render(scene, camera);
    host.classList.add('is-3d');
    canvas.dataset.frames = String(renderer.info.render.frame);
  }
  function schedule() {
    cancelAnimationFrame(frame); frame = 0; last = 0;
    if (!disposed && !lost && active && !document.hidden) frame = requestAnimationFrame(tick);
  }
  const observer = new IntersectionObserver(entries => { active = entries[0].isIntersecting; schedule(); });
  observer.observe(host);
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
  function contextRestored() { lost = false; schedule(); }
  for (const [name, handler] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['lostpointercapture', up], ['keydown', key], ['webglcontextlost', contextLost], ['webglcontextrestored', contextRestored]]) canvas.addEventListener(name, handler);
  document.addEventListener('visibilitychange', schedule);
  try { update(initial); } catch (error) { renderer.dispose(); clearModel(); throw error; }
  host.append(canvas);
  return {
    update,
    dispose() {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect(); dimensions.disconnect();
      document.removeEventListener('visibilitychange', schedule);
      clearModel(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); host.classList.remove('is-3d');
    },
  };
}
