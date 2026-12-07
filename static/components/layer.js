import { layer, focusHeading, onClick } from '../utils/dom.js';
import { TAT, RUS, CATS } from '../services/catalog.js';
import { S } from '../services/store.js';
import { calcForm, prepareForms } from './lead-form.js';

let startBanner, syncContactBar;
let layerReturnFocus;
function setBackgroundInert(inert) {
  document
    .querySelectorAll('body > :is(header,main,footer,.skip-link,.mobile-contact,.toast)')
    .forEach((element) => {
      element.inert = inert;
    });
  startBanner();
}
function closeLayer(restore = true) {
  if (!layer.firstElementChild) return;
  layer.innerHTML = '';
  setBackgroundInert(false);
  syncContactBar();
  if (restore && layerReturnFocus?.isConnected) layerReturnFocus.focus({ preventScroll: true });
  layerReturnFocus = null;
}
function openLayer(html) {
  if (!layer.firstElementChild) layerReturnFocus = document.activeElement;
  layer.innerHTML = html;
  setBackgroundInert(true);
  prepareForms(layer);
  const heading = layer.querySelector('h3');
  if (heading) {
    heading.id = 'layer-title';
    layer.querySelector('[role="dialog"]').setAttribute('aria-labelledby', heading.id);
    focusHeading(heading);
  } else layer.querySelector('.x').focus();
}
function modal(inner, cls = '') {
  openLayer(
    `<div class="modal" data-close><div class="modal-in ${cls}" role="dialog" aria-modal="true"><button class="x" type="button" data-close aria-label="Закрыть">×</button>${inner}</div></div>`,
  );
}
function openModal(k) {
  if (k === 'calc') modal(calcForm('mc'), 'wide');
  if (k === 'call')
    modal(
      `<form class="form lead-form"><h3>Заказать звонок</h3><p class="muted" style="font-size:14px">Перезвоним в течение 15 минут в рабочее время.</p><label>Имя<input id="mn" name="name" required></label><label>Телефон<input id="mp" name="phone" type="tel" required placeholder="+7 ___ ___-__-__"></label><button class="btn btn-main" type="submit">Жду звонка</button><div class="ok-msg" role="status" aria-live="polite" hidden></div></form>`,
    );
  if (k === 'city') {
    const L = (a) =>
      `<div class="city-list">${a.map((c) => `<button type="button" data-city="${c}" class="${c === S.city ? 'on' : ''}">${c}</button>`).join('')}</div>`;
    modal(
      `<div style="padding:24px 24px 10px"><h3>Выберите город</h3></div><div class="city-h">Татарстан</div>${L(TAT)}<div class="city-h">Другие регионы</div>${L(RUS)}`,
      'wide',
    );
  }
}
function drawer() {
  openLayer(`<div class="drawer" data-close><div class="drawer-in" role="dialog" aria-modal="true" aria-label="Меню">
   <button class="x" type="button" data-close aria-label="Закрыть" style="position:static;justify-self:end">×</button>
   <button class="btn btn-main" type="button" data-modal="calc">Рассчитать стоимость</button>
   <a class="btn btn-dark" href="#config">Собрать ворота в 3D</a>
   <div><b style="font-family:var(--f-display);font-size:22px">+7 (000) 000-00-00</b><br><button class="link" type="button" data-modal="call" style="font-size:14px">Заказать звонок</button></div>
   <div><h4>Каталог</h4><nav aria-label="Каталог в меню"><a href="#catalog">Все товары</a>${CATS.map((c) => `<a href="#cat-${c.id}">${c.name}</a>`).join('')}</nav></div>
   <div><h4>Компания</h4><nav aria-label="О компании в меню"><a href="#about">О компании</a><a href="#production">Производство</a><a href="#partners">Сотрудничество</a><a href="#reviews">Отзывы</a><a href="#news">Новости</a><a href="#requisites">Реквизиты</a></nav></div>
   <div><h4>Клиентам</h4><nav aria-label="Клиентам в меню"><a href="#delivery">Доставка и оплата</a><a href="#services">Услуги и монтаж</a><a href="#guarantee">Гарантия</a><a href="#sales">Акции</a><a href="#faq">Вопрос-ответ</a><a href="#contacts">Контакты</a></nav></div>
  </div></div>`);
}
let tt;
function toast(msg) {
  clearTimeout(tt);
  let t = document.querySelector('.toast');
  if (!t) {
    t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.innerHTML = msg;
  tt = setTimeout(() => t.remove(), 3200);
}

export function init(callbacks) {
  ({ startBanner, syncContactBar } = callbacks);
  onClick(20, (event) => {
    const t = event.target;
    const c = t.closest('[data-close]');
    if (c && (t === c || t.closest('.x'))) {
      closeLayer();
      return true;
    }
  });
  onClick(40, (event) => {
    const mo = event.target.closest('[data-modal]');
    if (mo) {
      openModal(mo.dataset.modal);
      return true;
    }
  });
  onClick(70, (event) => {
    if (event.target.closest('#burger')) {
      drawer();
      return true;
    }
    if (event.target.closest('.drawer a')) closeLayer();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLayer();
    const dialog = layer.querySelector('[role=dialog]');
    if (e.key === 'Tab' && dialog) {
      const controls = [
        ...dialog.querySelectorAll('a,button,input,select,textarea,[tabindex="0"]'),
      ].filter((el) => el.offsetParent !== null && !el.disabled && el.tabIndex >= 0);
      const first = controls[0],
        last = controls[controls.length - 1];
      if (
        e.shiftKey &&
        (document.activeElement === first || !controls.includes(document.activeElement))
      ) {
        e.preventDefault();
        last?.focus();
      } else if (
        !e.shiftKey &&
        (document.activeElement === last || !controls.includes(document.activeElement))
      ) {
        e.preventDefault();
        first?.focus();
      }
    }
  });
}
export { modal, openModal, drawer, closeLayer, toast };
