import { BRAND, CATS, COL, PRODUCTS, SERVICES, FAQ } from '../../services/catalog.js';
import { S } from '../../services/store.js';

import { img } from '../icons.js';
import { card } from '../card.js';
import { head } from '../layout.js';
import { leadForm } from '../lead-form.js';

const catImg = (id) => img(PRODUCTS.find((p) => p.cat === id));
export const home = () => {
  const tabs = { day: 'Товар дня', sale: 'Акции', hit: 'Хиты продаж' };
  return `
<section class="catalog-stats wrap" aria-label="Каталог в цифрах"><div><strong data-count="${CATS.length}">${CATS.length}</strong><span>категорий для вашего проекта</span></div><div><strong data-count="${PRODUCTS.length}">${PRODUCTS.length}</strong><span>моделей в каталоге</span></div><div><strong data-count="${Object.keys(COL).length}">${Object.keys(COL).length}</strong><span>вариантов покрытия</span></div></section>
<section class="band"><div class="wrap">
  <div class="sec-head"><div><div class="eyebrow">Каталог</div><h2 style="margin-top:6px">Гаражные ворота и автоматика</h2></div><a class="link" href="#catalog">Весь каталог →</a></div>
  <div class="tiles">${CATS.map((c) => `<a class="tile" href="#cat-${c.id}"><div class="pic">${catImg(c.id)}</div><div><b>${c.name}</b><small>${c.sub} · ${PRODUCTS.filter((p) => p.cat === c.id).length} товаров</small></div></a>`).join('')}</div>
</div></section>

<section class="band" style="padding-top:0"><div class="wrap">
  <div class="sec-head"><div class="tabs" role="tablist">${Object.entries(tabs)
    .map(
      ([k, v]) =>
        `<button type="button" role="tab" data-tab="${k}" class="${S.tab === k ? 'on' : ''}" aria-selected="${S.tab === k}">${v}</button>`,
    )
    .join('')}</div><a class="link" href="#sales">Все акции →</a></div>
  <div class="grid" id="tabGrid">${PRODUCTS.filter((p) => p.flag === S.tab)
    .map(card)
    .join('')}</div>
</div></section>

<section class="band dark-band"><div class="wrap split">
  <div><div class="eyebrow" style="color:var(--accent)">О компании</div><h2 style="margin-top:6px">${BRAND}: гаражные ворота и автоматика</h2>
   <p class="muted" style="margin-top:14px;max-width:56ch">Продаём, устанавливаем и обслуживаем гаражные ворота. Работаем с частными клиентами и строительными компаниями в Татарстане, Москве и крупных городах России.</p>
   <div class="cta-row"><a class="btn btn-main" href="#about">Подробнее о компании</a><a class="btn btn-ghost" href="#production">Производство</a></div></div>
  <div class="cards3" style="grid-template-columns:1fr 1fr">
   <div class="box" style="background:transparent;border-color:rgba(255,255,255,.16)"><b style="font-family:var(--f-display);font-size:17px">Под ключ</b><p style="color:inherit;opacity:.7">Замер, ворота, автоматика и монтаж в одном договоре</p></div>
   <div class="box" style="background:transparent;border-color:rgba(255,255,255,.16)"><b style="font-family:var(--f-display);font-size:17px">Любой цвет</b><p style="color:inherit;opacity:.7">Стандартные цвета и палитра RAL под заказ</p></div>
   <div class="box" style="background:transparent;border-color:rgba(255,255,255,.16)"><b style="font-family:var(--f-display);font-size:17px">Татарстан и Россия</b><p style="color:inherit;opacity:.7">Казань, Москва и крупные города России</p></div>
   <div class="box" style="background:transparent;border-color:rgba(255,255,255,.16)"><b style="font-family:var(--f-display);font-size:17px">Сервис</b><p style="color:inherit;opacity:.7">Ремонт и обслуживание после установки</p></div>
  </div>
</div></section>

<section class="band"><div class="wrap">
  <div class="sec-head"><div><div class="eyebrow">Почему мы</div><h2 style="margin-top:6px">Преимущества</h2></div></div>
  <div class="cards4">
   <div class="pro"><h3>Бесплатный замер</h3><p>Замерщик приезжает, показывает образцы и считает цену на месте.</p></div>
   <div class="pro"><h3>Фиксированная цена</h3><p>Стоимость ворот, автоматики и монтажа фиксируем в договоре.</p></div>
   <div class="pro"><h3>Монтаж своей бригадой</h3><p>Устанавливаем и настраиваем автоматику, учим пользоваться пультами.</p></div>
   <div class="pro"><h3>Гарантия и сервис</h3><p>Гарантия по договору и обслуживание после её окончания.</p></div>
  </div>
</div></section>

<section class="band" style="padding-top:0"><div class="wrap">
  <div class="sec-head"><div><div class="eyebrow">Услуги</div><h2 style="margin-top:6px">Ремонт и обслуживание</h2></div><a class="link" href="#services">Все услуги →</a></div>
  <div class="cards4">${SERVICES.map((s) => `<div class="box"><h3>${s[0]}</h3><p>${s[1]}</p><span class="price" style="font-size:18px;margin-top:6px">${s[2]}</span></div>`).join('')}</div>
</div></section>

<section class="band" style="padding-top:0"><div class="wrap">
  <div class="sec-head"><div><div class="eyebrow">Вопрос-ответ</div><h2 style="margin-top:6px">Частые вопросы</h2></div><a class="link" href="#faq">Все вопросы →</a></div>
  <div class="faq">${FAQ.slice(0, 4)
    .map((f) => `<details><summary>${f[0]}</summary><p>${f[1]}</p></details>`)
    .join('')}</div>
</div></section>

<section class="band" style="background:var(--surface);border-top:1px solid var(--line)"><div class="wrap split">
  <div><div class="eyebrow">Заявка</div><h2 style="margin-top:6px">Вызовите замерщика бесплатно</h2><p class="muted" style="margin-top:12px;max-width:46ch">Оставьте номер, и мы перезвоним, уточним задачу и договоримся о времени выезда.</p></div>
  ${leadForm('Заявка на замер', 'hl')}
</div></section>`;
};
