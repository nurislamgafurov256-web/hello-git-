import { main, app, focusHeading, routeHeading, onClick } from '../utils/dom.js';
import { CATS, GROUP, byId } from './catalog.js';
import { V } from '../components/views.js';
import { startBanner } from '../components/hero.js';
import { closeLayer } from '../components/layer.js';
import { counters } from '../components/header.js';
import { prepareForms } from '../components/lead-form.js';
import { cleanGates, watchGate } from './gate-loader.js';
import { gateSettings } from '../components/layout.js';
import { configProduct } from './configurator.js';
import { enhanceMotion } from '../components/motion.js';
import { mountProductionVideo } from '../components/production-video.js';

let cleanProductionVideo = () => {};

function route({ navigate = false, refresh = false } = {}) {
  let h = 'home';
  try {
    h = decodeURIComponent(location.hash.slice(1)) || 'home';
  } catch (e) {}
  if (
    (h.startsWith('cat-') && !CATS.some((c) => c.id === h.slice(4))) ||
    (h.startsWith('item-') && !byId(h.slice(5)))
  ) {
    h = 'catalog';
    history.replaceState(null, '', '#catalog');
  }
  let html,
    key = h,
    cat = null;
  if (h === 'home' || h === 'top') ((html = V.home()), (key = 'home'));
  else if (h === 'catalog') html = V.catalog();
  else if (h.startsWith('cat-')) ((cat = h.slice(4)), (html = V.catalog(cat)));
  else if (h === 'search') html = V.catalog('search');
  else if (h.startsWith('item-')) html = V.item(h.slice(5));
  else if (h === 'b2b') {
    html = V.partners();
    key = 'partners';
  } else if (Object.prototype.hasOwnProperty.call(V, h)) html = V[h]();
  else ((html = V.home()), (key = 'home'));
  const home = key === 'home';
  document.getElementById('banner').hidden = !home;
  document.getElementById('bannerHz').hidden = !home;
  cleanProductionVideo();
  document.getElementById('app').innerHTML = html;
  if (!refresh) {
    if (h === 'b2b') document.getElementById('b2b').scrollIntoView();
    else window.scrollTo(0, 0);
  }
  document
    .querySelectorAll('.tb-menu [data-link]')
    .forEach((a) => a.classList.toggle('on', a.dataset.link === key));
  document
    .querySelectorAll('.tb-menu .dd')
    .forEach((d) => d.classList.toggle('on', d.dataset.group === GROUP[key]));
  document
    .querySelectorAll('#cbLinks a')
    .forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + h));
  startBanner();
  closeLayer(!navigate);
  counters();
  prepareForms(app);
  cleanGates();
  const configHost = document.querySelector('#configPreview .gate-preview');
  if (configHost) watchGate(configHost, gateSettings(configProduct()));
  enhanceMotion(app);
  cleanProductionVideo = mountProductionVideo(app);
  if (navigate) {
    const heading = home ? main : h === 'b2b' ? app.querySelector('#b2b h2') : routeHeading();
    focusHeading(heading || routeHeading(), home || h === 'b2b');
  }
}
function rerender(focusSelector, fallbackSelector = focusSelector) {
  const y = scrollY;
  const controls = [...app.querySelectorAll(fallbackSelector)];
  const index = controls.indexOf(document.activeElement);
  const form = location.hash === '#cart' && document.querySelector('#app form.lead-form');
  const values = form
    ? Array.from(form.elements)
        .filter((input) => input.name && input.name !== 'token')
        .map((input) => ({
          name: input.name,
          value: input.value,
          checked: input.checked,
          cityEdited: input.dataset.cityEdited,
        }))
    : [];
  route({ refresh: true });
  const restored = location.hash === '#cart' && document.querySelector('#app form.lead-form');
  if (restored)
    values.forEach((saved) => {
      const input = restored.elements.namedItem(saved.name);
      if (!input) return;
      if (input.type === 'checkbox') input.checked = saved.checked;
      else input.value = saved.value;
      if (saved.cityEdited) input.dataset.cityEdited = saved.cityEdited;
    });
  const remaining = app.querySelectorAll(fallbackSelector);
  const target =
    app.querySelector(focusSelector) ||
    remaining[Math.min(Math.max(index, 0), remaining.length - 1)];
  scrollTo(0, y);
  if (target) target.focus();
  else focusHeading();
}

export function init() {
  onClick(10, (event) => {
    if (event.target.closest('.skip-link')) {
      event.preventDefault();
      main.focus();
      return true;
    }
  });
  window.addEventListener('hashchange', () => route({ navigate: true }));
  route();
}
export { route, rerender, focusHeading };
