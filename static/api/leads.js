import { getFormToken, refreshFormToken } from './formToken.js';
import { S, cartTotal } from '../services/store.js';
import { byId, CATS } from '../services/catalog.js';
import { normalizedOpeningSize } from '../services/configurator.js';
import { rub } from '../utils/format.js';

function leadPayload(form) {
  const data = Object.fromEntries(new FormData(form));
  data.consent = form.elements.consent.checked;
  data.form_title = form.getAttribute('aria-label') || form.querySelector('h2,h3').textContent;
  data.city = data.city || S.city;
  data.section = location.hash || '#home';
  if (form.dataset.configDoor !== undefined) {
    const opening = normalizedOpeningSize(data.opening_size),
      original = normalizedOpeningSize(form.dataset.configOpening);
    const sameOpening =
      opening !== null && original !== null
        ? opening === original
        : data.opening_size.trim() === form.dataset.configOpening.trim();
    if (data.door !== form.dataset.configDoor || !sameOpening) delete data.product;
  }
  const product = location.hash.startsWith('#item-') ? byId(location.hash.slice(6)) : null;
  const category = CATS.find((cat) => cat.id === location.hash.slice(5));
  if (product) {
    data.product = `${product.name} (арт. ${product.id})`;
    if (!data.door) data.door = CATS.find((cat) => cat.id === product.cat).name;
  } else if (!data.door && category) data.door = category.name;
  if (form.elements.installation)
    data.installation = form.elements.installation.checked ? 'Да' : 'Нет';
  if (data.project_file instanceof File) data.project_file = data.project_file.name;
  if (location.hash === '#cart') {
    data.cart_items =
      Object.entries(S.cart)
        .map(([id, quantity]) => {
          const p = byId(id);
          return `арт. ${p.id} × ${quantity} = ${rub(p.price * quantity)}`;
        })
        .join('; ') + `; Итого: ${rub(cartTotal())}`;
  }
  return data;
}

export async function postLead(form) {
  const data = leadPayload(form);
  data.token = await getFormToken();
  const response = await fetch('/api/lead', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (result.retry_token) {
    refreshFormToken(result.retry_token);
  }
  return { response, result };
}
export { leadPayload };
