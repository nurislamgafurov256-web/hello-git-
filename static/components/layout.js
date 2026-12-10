import { img } from './icons.js';

const crumbs = (...c) =>
  `<div class="wrap"><nav class="crumbs" aria-label="Навигация"><a href="#home">Главная</a>${c.map((x) => (Array.isArray(x) ? `<span><a href="#${x[1]}">${x[0]}</a></span>` : `<span>${x}</span>`)).join('')}</nav></div>`;
const head = (t, sub) =>
  `<div class="wrap page-title"><h1>${t}</h1>${sub ? `<p class="muted" style="margin-top:10px;max-width:70ch">${sub}</p>` : ''}</div>`;
function gateSettings(p) {
  return {
    type: 'garage',
    width: p.w,
    height: p.h,
    color: p.c[1],
    finish: p.col === 'wood' ? 'oak' : 'paint',
    automation: !!p.auto,
  };
}
function gateMarkup(p) {
  return `<div class="gate-preview" role="group" aria-label="Предпросмотр ворот"><div class="gate-fallback">${img(p, true)}</div><span class="gate-loading" aria-hidden="true">Готовим 3D-модель</span></div>`;
}

export { crumbs, head, gateSettings, gateMarkup };
