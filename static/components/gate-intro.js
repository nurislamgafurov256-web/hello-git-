// Run before the main module graph loads, never on internal navigation.
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function firstVisit() {
  if (location.pathname !== '/' || !['', '#home', '#top'].includes(location.hash)) return false;
  if (motion.matches || navigator.connection?.saveData || !Element.prototype.animate) return false;
  try {
    if (sessionStorage.getItem('tattech-intro') === 'sectional') return false;
    sessionStorage.setItem('tattech-intro', 'sectional');
    return true;
  } catch {
    return false;
  }
}

function lift(gate, panels, shade) {
  const timing = { delay: 320, duration: 1550, easing: 'cubic-bezier(.44,0,.32,1)', fill: 'both' };
  // Keep the daylight fixed while each panel pivots at the lintel.
  shade.animate({ transform: ['translateY(0)', 'translateY(100%)'] }, timing);
  panels.forEach((panel, index) => {
    panel.animate(
      [
        {
          offset: index / panels.length,
          transform: 'perspective(115vh) rotateX(0deg)',
          opacity: 1,
        },
        {
          offset: (index + 1) / panels.length,
          transform: 'perspective(115vh) rotateX(88deg)',
          opacity: 0.45,
        },
      ],
      timing,
    );
  });
  return gate.animate(
    [
      { transform: 'translateY(0)', opacity: 1 },
      { offset: 0.94, opacity: 1 },
      { transform: 'translateY(-100%)', opacity: 0 },
    ],
    timing,
  );
}

if (firstVisit()) {
  const gate = document.createElement('div');
  gate.className = 'gate-intro';
  gate.setAttribute('aria-hidden', 'true');
  const panels = Array.from({ length: 4 }, () => {
    const panel = document.createElement('div');
    panel.className = 'gate-intro-panel';
    return panel;
  });
  const shade = document.createElement('div');
  shade.className = 'gate-intro-shade';
  gate.append(...panels, shade);

  const listeners = new AbortController();
  const { signal } = listeners;
  function finish() {
    clearTimeout(timeout);
    listeners.abort();
    gate.remove();
  }

  let timeout = setTimeout(finish, 900);
  gate.addEventListener('click', finish, { signal });
  for (const event of ['keydown', 'focusin', 'hashchange', 'pagehide', 'wheel']) {
    window.addEventListener(event, finish, { signal, passive: true });
  }
  motion.addEventListener('change', finish, { signal });
  document.body.prepend(gate);
  const textures = ['intro-gate', 'intro-shadow'].map((name) => {
    const texture = new Image();
    texture.src = `/static/images/${name}.webp`;
    return texture.decode();
  });
  Promise.all(textures).then(() => {
    if (signal.aborted) return;
    clearTimeout(timeout);
    timeout = setTimeout(finish, 2300);
    lift(gate, panels, shade).finished.then(finish, finish);
  }, finish);
}
