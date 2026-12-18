// Run before the main module graph loads, never on internal navigation.
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function firstVisit() {
  if (location.pathname !== '/' || !['', '#home', '#top'].includes(location.hash)) return false;
  if (motion.matches || navigator.connection?.saveData) return false;
  try {
    if (sessionStorage.getItem('tattech-intro')) return false;
    sessionStorage.setItem('tattech-intro', 'seen');
    return true;
  } catch {
    return false;
  }
}

if (firstVisit()) {
  const gate = document.createElement('div');
  gate.className = 'gate-intro';
  gate.setAttribute('aria-hidden', 'true');

  const listeners = new AbortController();
  const { signal } = listeners;
  function finish() {
    clearTimeout(timeout);
    listeners.abort();
    gate.remove();
  }

  let timeout = setTimeout(finish, 900);
  for (const event of ['animationend', 'animationcancel', 'click']) {
    gate.addEventListener(event, finish, { signal });
  }
  for (const event of ['keydown', 'focusin', 'hashchange', 'pagehide', 'wheel']) {
    window.addEventListener(event, finish, { signal, passive: true });
  }
  motion.addEventListener('change', finish, { signal });
  gate.style.animationPlayState = 'paused';
  document.body.prepend(gate);
  const texture = new Image();
  texture.src = '/static/images/intro-gate.webp';
  texture.decode().then(() => {
    if (signal.aborted) return;
    clearTimeout(timeout);
    timeout = setTimeout(finish, 2300);
    gate.style.animationPlayState = 'running';
  }, finish);
}
