import { CATS } from '../services/catalog.js';
import { S, save, cartCount, cartTotal } from '../services/store.js';
import { rub } from '../utils/format.js';
import { onClick } from '../utils/dom.js';
import { closeLayer } from './layer.js';

function counters() {
  const set = (id, n) => {
    const e = document.getElementById(id);
    e.textContent = n;
    e.dataset.n = n;
  };
  set('cartN', cartCount());
  set('favN', S.fav.length);
  set('cmpN', S.cmp.length);
  document.getElementById('cartSum').textContent = rub(cartTotal());
  document.getElementById('cityName').textContent = S.city;
}

export function init({ route, rerender }) {
  onClick(60, (event) => {
    const t = event.target;
    const ci = t.closest('[data-city]');
    if (ci) {
      S.city = ci.dataset.city;
      save();
      counters();
      document.querySelectorAll('form.lead-form select[name=city]').forEach((select) => {
        if (!select.dataset.cityEdited) select.value = S.city;
      });
      closeLayer();
      return true;
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'sort') {
      S.sort = e.target.value;
      rerender('#sort');
    }
  });
  document.getElementById('searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    S.q = document.getElementById('q').value.trim();
    if (!S.q) return;
    if (location.hash === '#search') route({ navigate: true });
    else location.hash = 'search';
  });

  /* шапка: меню каталога */
  document.getElementById('catMenu').innerHTML =
    `<a href="#catalog"><b>Все товары</b></a>` +
    CATS.map((c) => `<a href="#cat-${c.id}">${c.name}</a>`).join('');
  document.getElementById('cbLinks').innerHTML =
    `<a href="#config">Конфигуратор 3D</a>` +
    CATS.slice(0, 6)
      .map((c) => `<a href="#cat-${c.id}">${c.name}</a>`)
      .join('') +
    `<a href="#sales">Акции</a>`;
  document.getElementById('fCats').innerHTML =
    `<a href="#catalog">Каталог</a>` +
    CATS.map((c) => `<a href="#cat-${c.id}">${c.name}</a>`).join('');
}
export { counters };
