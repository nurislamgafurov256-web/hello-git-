import { motionMedia, finePointer } from '../utils/media.js';

const revealTargets = new Set();
const revealObserver =
  typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(
        (entries) => {
          for (const entry of entries)
            if (entry.isIntersecting) {
              const element = entry.target;
              element.classList.add('is-visible');
              revealObserver.unobserve(element);
              revealTargets.delete(element);
              if (element.dataset.count) {
                const total = Number(element.dataset.count),
                  start = performance.now();
                function count(now) {
                  const progress = motionMedia.matches ? 1 : Math.min(1, (now - start) / 850);
                  element.textContent = String(Math.round(total * (1 - (1 - progress) ** 3)));
                  if (progress < 1) requestAnimationFrame(count);
                }
                requestAnimationFrame(count);
              }
            }
        },
        { threshold: 0.08 },
      )
    : null;
function enhanceMotion(root) {
  for (const element of revealTargets)
    if (!element.isConnected) {
      revealObserver.unobserve(element);
      revealTargets.delete(element);
    }
  if (motionMedia.matches || !revealObserver) return;
  root.querySelectorAll('section.band,.pcard,[data-count]').forEach((element) => {
    if (!element.dataset.count) element.classList.add('reveal');
    revealTargets.add(element);
    revealObserver.observe(element);
  });
}

export function init() {
  document.addEventListener(
    'pointermove',
    (event) => {
      if (!finePointer.matches || motionMedia.matches) return;
      const card = event.target.closest('.pcard');
      if (!card) return;
      const bounds = card.getBoundingClientRect();
      card.style.setProperty(
        '--tilt-y',
        (((event.clientX - bounds.left) / bounds.width) * 5 - 2.5).toFixed(2) + 'deg',
      );
      card.style.setProperty(
        '--tilt-x',
        (2.5 - ((event.clientY - bounds.top) / bounds.height) * 5).toFixed(2) + 'deg',
      );
    },
    { passive: true },
  );
}
export { enhanceMotion };
