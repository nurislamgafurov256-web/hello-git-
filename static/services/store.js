import { CITIES, byId } from './catalog.js';

const S = { cart: {}, fav: [], cmp: [], city: 'Казань', sort: 'pop', q: '', tab: 'day' };
try {
  const d = JSON.parse(localStorage.getItem('vorota-shop') || '{}');
  if (d && typeof d === 'object') {
    if (CITIES.includes(d.city)) S.city = d.city;
    for (const key of ['fav', 'cmp'])
      if (Array.isArray(d[key]))
        S[key] = [...new Set(d[key].filter((id) => Number.isInteger(id) && byId(id)))];
    if (d.cart && typeof d.cart === 'object' && !Array.isArray(d.cart)) {
      S.cart = Object.fromEntries(
        Object.entries(d.cart).filter(
          ([id, q]) => /^\d+$/.test(id) && byId(id) && Number.isInteger(q) && q > 0 && q <= 999,
        ),
      );
    }
  }
} catch (e) {}
const save = () => {
  try {
    localStorage.setItem(
      'vorota-shop',
      JSON.stringify({ cart: S.cart, fav: S.fav, cmp: S.cmp, city: S.city }),
    );
  } catch (e) {}
};
const cartCount = () => Object.values(S.cart).reduce((a, b) => a + b, 0);
const cartTotal = () =>
  Object.entries(S.cart).reduce((a, [id, q]) => a + (byId(id) ? byId(id).price * q : 0), 0);

export { S, save, cartCount, cartTotal };
