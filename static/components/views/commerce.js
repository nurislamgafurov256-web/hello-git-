import { CATS, PRODUCTS, byId } from '../../services/catalog.js';
import { S, cartCount, cartTotal } from '../../services/store.js';
import { rub, esc } from '../../utils/format.js';
import { FLAG, heart, bars, img } from '../icons.js';
import { card } from '../card.js';
import { crumbs, head } from '../layout.js';
import { cityOptions } from '../lead-form.js';

export const catalog = (cat) => {
  let list =
    cat === 'search'
      ? PRODUCTS.filter((p) => p.name.toLowerCase().includes(S.q.toLowerCase()))
      : cat
        ? PRODUCTS.filter((p) => p.cat === cat)
        : PRODUCTS;
  if (S.sort === 'asc') list = [...list].sort((a, b) => a.price - b.price);
  if (S.sort === 'desc') list = [...list].sort((a, b) => b.price - a.price);
  const c = CATS.find((x) => x.id === cat);
  const title = cat === 'search' ? `Поиск: «${esc(S.q)}»` : c ? c.name : 'Каталог';
  return (
    crumbs(...(c || cat === 'search' ? [['Каталог', 'catalog'], title] : ['Каталог'])) +
    head(title) +
    `<div class="wrap config-entry"><a class="btn btn-dark" href="#config">Собрать ворота в 3D <span aria-hidden="true">↗</span></a></div>
<div class="wrap cat-layout">
  <nav class="side" aria-label="Категории"><a href="#catalog" class="${!cat ? 'on' : ''}">Все товары<span>${PRODUCTS.length}</span></a>${CATS.map((x) => `<a href="#cat-${x.id}" class="${cat === x.id ? 'on' : ''}">${x.name}<span>${PRODUCTS.filter((p) => p.cat === x.id).length}</span></a>`).join('')}</nav>
  <div style="min-width:0">
    <div class="toolbar"><span class="muted">${list.length} товаров</span>
     <label style="font-size:14px">Сортировка: <select id="sort"><option value="pop" ${S.sort === 'pop' ? 'selected' : ''}>по популярности</option><option value="asc" ${S.sort === 'asc' ? 'selected' : ''}>сначала дешевле</option><option value="desc" ${S.sort === 'desc' ? 'selected' : ''}>сначала дороже</option></select></label></div>
    ${list.length ? `<div class="grid">${list.map(card).join('')}</div>` : `<div class="empty"><b>Ничего не нашлось</b><span class="muted">Попробуйте другой запрос или посмотрите весь каталог.</span><a class="btn btn-main" href="#catalog">Весь каталог</a></div>`}
  </div>
</div>`
  );
};

export const item = (id) => {
  const p = byId(id);
  if (!p) return catalog();
  const c = CATS.find((x) => x.id === p.cat);
  const rel = PRODUCTS.filter((x) =>
    p.cat === 'parts' || p.cat === 'auto' ? x.cat === p.cat && x.id !== p.id : x.cat === 'parts',
  ).slice(0, 4);
  const fl =
    p.flag === 'sale'
      ? `<span class="flag sale">−${Math.round((1 - p.price / p.old) * 100)}%</span>`
      : FLAG[p.flag] || '';
  return (
    crumbs(['Каталог', 'catalog'], [c.name, 'cat-' + c.id], p.label) +
    `
<div class="wrap item">
  <div class="pic">${img(p)}<div class="flags">${fl}</div></div>
  <div class="item-info">
    <span class="art">Артикул: ${p.id}</span>
    <h1 style="font-size:clamp(24px,3vw,34px)">${esc(p.name)}</h1>
    <div class="item-buy">
      <div class="price">${p.old ? `<span class="old">${rub(p.old)}</span>` : ''}${rub(p.price)}</div>
      <div class="item-btns">
        <button class="btn ${S.cart[p.id] ? 'btn-main buy in' : 'btn-main buy'}" type="button" data-buy="${p.id}">${S.cart[p.id] ? 'В корзине' : 'Купить'}</button>
        <button class="btn btn-ghost" type="button" data-modal="call">Консультация</button>
        <button class="p-act ${S.fav.includes(p.id) ? 'on' : ''}" type="button" data-fav="${p.id}" aria-pressed="${S.fav.includes(p.id)}" aria-label="В закладки" style="width:46px;height:46px">${heart}</button>
        <button class="p-act cmp ${S.cmp.includes(p.id) ? 'on' : ''}" type="button" data-cmp="${p.id}" aria-pressed="${S.cmp.includes(p.id)}" aria-label="К сравнению" style="width:46px;height:46px">${bars}</button>
      </div>
      <div class="perks"><div>Бесплатный замер</div><div>Доставка по России</div><div>Монтаж под ключ</div><div>Гарантия по договору</div></div>
    </div>
    <div><h3 style="margin-bottom:6px">Характеристики</h3><table class="specs"><tbody>${p.specs.map((s) => `<tr><th>${s[0]}</th><td>${s[1]}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted" style="font-size:13px">Цена указана за стандартную комплектацию без монтажа. Точную стоимость под ваш проём назовёт замерщик.</p>
  </div>
</div>
<section class="band" style="padding-top:8px"><div class="wrap"><div class="sec-head"><h2>С этим товаром покупают</h2></div><div class="grid">${rel.map(card).join('')}</div></div></section>`
  );
};

export const cart = () => {
  const items = Object.entries(S.cart)
    .map(([id, q]) => [byId(id), q])
    .filter((x) => x[0]);
  if (!items.length)
    return (
      crumbs('Корзина') +
      head('Корзина') +
      `<div class="wrap" style="padding-bottom:64px"><div class="empty"><b>В корзине пока пусто</b><span class="muted">Добавьте ворота или автоматику из каталога.</span><a class="btn btn-main" href="#catalog">Перейти в каталог</a></div></div>`
    );
  return (
    crumbs('Корзина') +
    head('Корзина') +
    `
<div class="wrap cart">
  <div class="cart-list">${items
    .map(
      ([
        p,
        q,
      ]) => `<div class="crow"><div class="pic">${img(p)}</div><a class="pname" href="#item-${p.id}">${esc(p.name)}<span class="art" style="display:block;margin-top:4px">Артикул: ${p.id} · ${rub(p.price)} / шт</span></a>
    <div class="qty"><button type="button" data-qty="${p.id}" data-d="-1" aria-label="Меньше">−</button><span>${q}</span><button type="button" data-qty="${p.id}" data-d="1" aria-label="Больше">+</button></div>
    <b class="lsum price" style="font-size:18px">${rub(p.price * q)}</b><button class="del" type="button" data-del="${p.id}" aria-label="Удалить">×</button></div>`,
    )
    .join('')}
    <form class="form lead-form" style="margin-top:14px" aria-label="Оформление заказа">
      <h2>Оформление заказа</h2>
      <div class="split" style="gap:14px;align-items:start"><label>Имя<input id="on" name="name" required></label><label>Телефон<input id="op" name="phone" type="tel" required></label></div>
      <label>Город<select id="oc" name="city">${cityOptions()}</select></label>
      <label class="chk"><input type="checkbox" id="om" name="installation" checked> Нужен замер и монтаж</label>
      <label>Комментарий<textarea id="ot" name="comment" rows="3" placeholder="Адрес, удобное время для звонка"></textarea></label>
      <button class="btn btn-main" type="submit">Оформить заказ</button>
      <p class="fine">Менеджер перезвонит, уточнит размеры и подтвердит итоговую стоимость.</p>
      <div class="ok-msg" role="status" aria-live="polite" hidden></div>
    </form>
  </div>
  <aside class="summary"><span class="eyebrow" style="color:inherit;opacity:.65">Итого</span><div class="price">${rub(cartTotal())}</div>
    <div class="row"><span>Товаров</span><span>${cartCount()} шт</span></div><div class="row"><span>Замер</span><span>бесплатно</span></div><div class="row"><span>Монтаж</span><span>по итогам замера</span></div>
    <small>Цены носят информационный характер и не являются публичной офертой.</small></aside>
</div>`
  );
};

export const fav = () => {
  const l = S.fav.map(byId).filter(Boolean);
  return (
    crumbs('Закладки') +
    head('Закладки') +
    `<div class="wrap" style="padding-bottom:64px">${l.length ? `<div class="grid">${l.map(card).join('')}</div>` : `<div class="empty"><b>Закладок пока нет</b><span class="muted">Нажмите на сердечко у товара, чтобы сохранить его здесь.</span><a class="btn btn-main" href="#catalog">В каталог</a></div>`}</div>`
  );
};
export const compare = () => {
  const l = S.cmp.map(byId).filter(Boolean);
  if (!l.length)
    return (
      crumbs('Сравнение') +
      head('Сравнение') +
      `<div class="wrap" style="padding-bottom:64px"><div class="empty"><b>Нет товаров для сравнения</b><span class="muted">Нажмите на значок графика у товара, чтобы добавить его к сравнению.</span><a class="btn btn-main" href="#catalog">В каталог</a></div></div>`
    );
  const keys = [...new Set(l.flatMap((p) => p.specs.map((s) => s[0])))];
  return (
    crumbs('Сравнение') +
    head('Сравнение') +
    `<div class="wrap cmp-wrap"><table class="cmp-t"><tbody>
   <tr><td></td>${l.map((p) => `<th scope="col"><div class="pic" style="aspect-ratio:4/3;border-radius:4px">${img(p)}</div><a class="pname" href="#item-${p.id}" style="display:block;margin-top:8px">${esc(p.name)}</a><button class="link" type="button" data-cmp="${p.id}" style="font-size:13px;margin-top:6px">Убрать</button></th>`).join('')}</tr>
   <tr><th scope="row">Цена</th>${l.map((p) => `<td class="price" style="font-size:20px">${rub(p.price)}</td>`).join('')}</tr>
   ${keys.map((k) => `<tr><th scope="row">${k}</th>${l.map((p) => `<td>${(p.specs.find((s) => s[0] === k) || [, '—'])[1]}</td>`).join('')}</tr>`).join('')}
   <tr><td></td>${l.map((p) => `<td><button class="btn btn-main btn-sm buy ${S.cart[p.id] ? 'in' : ''}" type="button" data-buy="${p.id}">${S.cart[p.id] ? 'В корзине' : 'Купить'}</button></td>`).join('')}</tr>
  </tbody></table></div>`
  );
};
export const sales = () =>
  crumbs(['Клиентам', 'delivery'], 'Акции') +
  head('Акции', 'Товары со скидкой. Количество ограничено, актуальность уточняйте у менеджера.') +
  `<div class="wrap" style="padding-bottom:64px"><div class="grid">${PRODUCTS.filter((p) => p.old)
    .map(card)
    .join('')}</div></div>`;
