import { S, save } from '../services/store.js';
import { PRODUCTS } from '../services/catalog.js';
import { rub, esc } from '../utils/format.js';
import { onClick } from '../utils/dom.js';
import { FLAG, img, heart, bars } from './icons.js';
import { counters } from './header.js';
import { toast } from './layer.js';

function card(p) {
  const inCart = S.cart[p.id];
  const fl =
    p.flag === 'sale'
      ? `<span class="flag sale">−${Math.round((1 - p.price / p.old) * 100)}%</span>`
      : FLAG[p.flag] || '';
  return `<article class="pcard">
   <div class="pic"><a href="#item-${p.id}" aria-label="${esc(p.name)}">${img(p)}</a><div class="flags">${fl}</div>
    <div class="p-acts"><button class="p-act ${S.fav.includes(p.id) ? 'on' : ''}" type="button" data-fav="${p.id}" aria-pressed="${S.fav.includes(p.id)}" aria-label="В закладки">${heart}</button><button class="p-act cmp ${S.cmp.includes(p.id) ? 'on' : ''}" type="button" data-cmp="${p.id}" aria-pressed="${S.cmp.includes(p.id)}" aria-label="К сравнению">${bars}</button></div></div>
   <div class="pbody"><span class="art">Артикул: ${p.id}</span><a class="pname" href="#item-${p.id}">${esc(p.name)}</a>
    <div class="pfoot"><div class="price">${p.old ? `<span class="old">${rub(p.old)}</span>` : ''}${rub(p.price)}</div>
    <button class="btn btn-sm ${inCart ? 'btn-main buy in' : 'btn-main buy'}" type="button" data-buy="${p.id}">${inCart ? 'В корзине' : 'Купить'}</button></div></div>
  </article>`;
}

export function init({ rerender }) {
  onClick(30, (e) => {
    const t = e.target;
    const b = t.closest('[data-buy]');
    if (b) {
      const id = +b.dataset.buy;
      if (S.cart[id]) {
        location.hash = 'cart';
        return true;
      }
      S.cart[id] = 1;
      save();
      counters();
      b.textContent = 'В корзине';
      b.classList.add('in');
      toast(`Товар добавлен в корзину <a href="#cart">Оформить</a>`);
      return true;
    }
    const f = t.closest('[data-fav]');
    if (f) {
      const id = +f.dataset.fav,
        added = !S.fav.includes(id);
      S.fav = added ? [...S.fav, id] : S.fav.filter((x) => x !== id);
      save();
      counters();
      if (location.hash === '#fav') rerender(`[data-fav="${id}"]`, '[data-fav]');
      else {
        f.classList.toggle('on', added);
        f.setAttribute('aria-pressed', added);
      }
      return true;
    }
    const m = t.closest('[data-cmp]');
    if (m) {
      const id = +m.dataset.cmp,
        added = !S.cmp.includes(id);
      S.cmp = added ? [...S.cmp, id] : S.cmp.filter((x) => x !== id);
      save();
      counters();
      if (location.hash === '#compare') rerender(`[data-cmp="${id}"]`, '[data-cmp]');
      else {
        m.classList.toggle('on', added);
        m.setAttribute('aria-pressed', added);
        if (added) toast(`Добавлено к сравнению <a href="#compare">Сравнить</a>`);
      }
      return true;
    }
    const q = t.closest('[data-qty]');
    if (q) {
      const id = q.dataset.qty;
      S.cart[id] = Math.min(999, Math.max(1, (S.cart[id] || 1) + +q.dataset.d));
      save();
      rerender(`[data-qty="${id}"][data-d="${q.dataset.d}"]`);
      document.getElementById('cart-update').textContent = `Количество: ${S.cart[id]}`;
      return true;
    }
    const d = t.closest('[data-del]');
    if (d) {
      delete S.cart[d.dataset.del];
      save();
      rerender(`[data-del="${d.dataset.del}"]`, '[data-del]');
      return true;
    }
    const tb = t.closest('[data-tab]');
    if (tb) {
      S.tab = tb.dataset.tab;
      document.querySelectorAll('[data-tab]').forEach((x) => {
        x.classList.toggle('on', x === tb);
        x.setAttribute('aria-selected', x === tb);
      });
      document.getElementById('tabGrid').innerHTML = PRODUCTS.filter((p) => p.flag === S.tab)
        .map(card)
        .join('');
      return true;
    }
  });
}
export { card };
