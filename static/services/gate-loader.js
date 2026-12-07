import { motionMedia, accepts3d } from '../utils/media.js';

const gateViews = new Map();
const gateOptions = new WeakMap();
let gateModule, webglAvailable;
let heroCanLoad, updateHeroVideo;
function allows3d() {
  if (!accepts3d()) return false;
  if (webglAvailable === undefined) {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    webglAvailable = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return webglAvailable;
}
async function loadGate(host) {
  if (!host.isConnected || host.dataset.loading || gateViews.has(host) || !allows3d()) return;
  gateObserver?.unobserve(host);
  host.dataset.loading = 'true';
  host.setAttribute('aria-busy', 'true');
  try {
    gateModule ||= import('/static/gate3d.js');
    const module = await gateModule;
    if (host.isConnected && allows3d() && (!host.matches('.hero-film') || heroCanLoad(host)))
      gateViews.set(host, module.createGate(host, gateOptions.get(host)));
  } catch {
    host.dataset.fallback = 'true';
    if (host.matches('.hero-film')) {
      host.dataset.glbFailed = 'true';
      updateHeroVideo();
    }
  } finally {
    delete host.dataset.loading;
    if (!gateViews.has(host)) host.removeAttribute('aria-busy');
  }
}
const gateObserver =
  typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(
        (entries) => {
          for (const { isIntersecting, target } of entries) {
            if (!target.isConnected) gateObserver.unobserve(target);
            else if (isIntersecting) loadGate(target);
          }
        },
        { threshold: 0.05 },
      )
    : null;
function watchGate(host, options) {
  gateOptions.set(host, options);
  const view = gateViews.get(host);
  if (view) view.update(options);
  else gateObserver?.observe(host);
}
function cleanGates() {
  for (const [host, view] of gateViews)
    if (!host.isConnected) {
      view.dispose();
      gateViews.delete(host);
    }
}

export function init(callbacks) {
  ({ heroCanLoad, updateHeroVideo } = callbacks);
  motionMedia.addEventListener('change', () => {
    if (motionMedia.matches) {
      gateViews.forEach((view) => view.dispose());
      gateViews.clear();
    } else
      document
        .querySelectorAll('#app .gate-preview')
        .forEach((host) => gateObserver?.observe(host));
  });
}

export {
  gateViews,
  gateOptions,
  gateObserver,
  accepts3d,
  allows3d,
  loadGate,
  watchGate,
  cleanGates,
};
