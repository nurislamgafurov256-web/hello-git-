import { TAT, RUS, CATS, byId } from '../services/catalog.js';
import { S } from '../services/store.js';
import { maskPhone } from '../utils/phone.js';
import { postLead } from '../api/leads.js';

const cityOptions = () =>
  `<optgroup label="Татарстан">${TAT.map((c) => `<option ${c === S.city ? 'selected' : ''}>${c}</option>`).join('')}</optgroup><optgroup label="Другие регионы">${RUS.map((c) => `<option ${c === S.city ? 'selected' : ''}>${c}</option>`).join('')}</optgroup>`;
const leadForm = (
  title = 'Вызовите замерщика бесплатно',
  id = 'lf',
) => `<form class="form lead-form" aria-label="${title}">
  <h3>${title}</h3>
  <label>Имя<input id="${id}n" name="name" required placeholder="Как к вам обращаться"></label>
  <label>Телефон<input id="${id}p" name="phone" type="tel" required placeholder="+7 ___ ___-__-__"></label>
  <label>Город<select id="${id}c" name="city">${cityOptions()}</select></label>
  <button class="btn btn-main" type="submit">Отправить заявку</button>

  <div class="ok-msg" role="status" aria-live="polite" hidden></div>
</form>`;
const calcForm = (id = 'cf') => `<form class="form lead-form" aria-label="Рассчитать стоимость">
  <h3>Рассчитать стоимость</h3>
  <p class="fine" style="font-size:14px">Оставьте контакты и параметры проёма. Менеджер рассчитает стоимость и перезвонит.</p>
  <div class="split" style="gap:14px;align-items:start"><label>Имя<input id="${id}n" name="name" required></label><label>Телефон<input id="${id}p" name="phone" type="tel" required placeholder="+7 ___ ___-__-__"></label></div>
  <div class="split" style="gap:14px;align-items:start"><label>Город<select id="${id}c" name="city">${cityOptions()}</select></label>
  <label>Тип ворот<select id="${id}t" name="door">${CATS.map((c) => `<option>${c.name}</option>`).join('')}<option>Пока не знаю</option></select></label></div>
  <label>Размер проёма<input id="${id}s" name="opening_size" placeholder="Ширина × высота, например 3000 × 2500"></label>
  <label>Комментарий<textarea id="${id}m" name="comment" rows="3" placeholder="Нужна ли автоматика, монтаж, удобное время для звонка"></textarea></label>
  <button class="btn btn-main" type="submit">Получить расчёт</button>

  <div class="ok-msg" role="status" aria-live="polite" hidden></div>
</form>`;
let errorId = 0;
function setFieldError(input, message) {
  const ids = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  if (input.dataset.errorId) {
    document.getElementById(input.dataset.errorId)?.remove();
    const index = ids.indexOf(input.dataset.errorId);
    if (index >= 0) ids.splice(index, 1);
    delete input.dataset.errorId;
  }
  if (message) {
    const error = document.createElement('span');
    error.className = 'field-error';
    error.id = `lead-error-${++errorId}`;
    error.textContent = message;
    if (input.name === 'consent') input.closest('label').after(error);
    else {
      error.setAttribute('aria-hidden', 'true');
      input.after(error);
    }
    ids.push(error.id);
    input.dataset.errorId = error.id;
    input.setAttribute('aria-invalid', 'true');
  } else input.removeAttribute('aria-invalid');
  if (ids.length) input.setAttribute('aria-describedby', ids.join(' '));
  else input.removeAttribute('aria-describedby');
}
function validateLead(form) {
  const { company, name, phone, quantity, consent } = form.elements;
  const length = [...name.value.trim()].length;
  const messages = [
    ...(company ? [[company, !company.value.trim() ? 'Укажите название компании.' : '']] : []),
    [
      name,
      !length
        ? 'Укажите ваше имя.'
        : length < 2 || length > 250
          ? 'Введите имя от 2 до 250 символов.'
          : '',
    ],
    [
      phone,
      !phone.validity.valid
        ? 'Укажите российский номер телефона, например +7 (999) 123-45-67.'
        : '',
    ],
    ...(quantity
      ? [[quantity, !quantity.validity.valid ? 'Введите целое количество ворот от 1.' : '']]
      : []),
    [consent, !consent.checked ? 'Подтвердите согласие на обработку персональных данных.' : ''],
  ];
  for (const [input, message] of messages) setFieldError(input, message);
  const first = messages.find(([, message]) => message);
  if (first) first[0].focus();
  return !first;
}
function prepareForms(root) {
  root.querySelectorAll('form.lead-form').forEach((form) => {
    if (form.dataset.prepared) return;
    form.dataset.prepared = 'true';
    form.method = 'post';
    form.action = '/api/lead';
    form.noValidate = true;
    const controls = document.createElement('div');
    controls.innerHTML =
      '<div class="honeypot" aria-hidden="true"><label>Ваш сайт<input name="website" tabindex="-1" autocomplete="off"></label></div><input type="hidden" name="token"><label class="lead-consent"><input type="checkbox" name="consent" required><span>Даю согласие на обработку персональных данных в соответствии с <a href="/privacy" target="_blank" rel="noopener">политикой конфиденциальности</a> (152-ФЗ).</span></label>';
    form.querySelector('button[type=submit]').before(controls);
    form.elements.name.minLength = 2;
    form.elements.name.maxLength = 250;
    form.elements.name.autocomplete = 'name';
    form.elements.phone.autocomplete = 'tel';
    form.elements.phone.pattern = '\\+7 \\(\\d{3}\\) \\d{3}-\\d{2}-\\d{2}';
    form.elements.phone.title = 'Российский номер: +7 (999) 123-45-67';
    const product = location.hash.startsWith('#item-') ? byId(location.hash.slice(6)) : null;
    if (product && form.elements.door) {
      const category = CATS.find((cat) => cat.id === product.cat).name;
      Array.from(form.elements.door.options).forEach((option) => {
        option.defaultSelected = option.value === category;
      });
    }
    form.querySelectorAll('textarea').forEach((input) => {
      input.maxLength = 500;
    });
    form.querySelector('.ok-msg').hidden = false;
  });
}

export function init() {
  document.addEventListener('change', (event) => {
    if (event.target.matches('form.lead-form select[name=city]'))
      event.target.dataset.cityEdited = 'true';
  });
  document.addEventListener('input', (event) => {
    const input = event.target;
    if (input.dataset.errorId) setFieldError(input, '');
    if (!input.matches('input[type=tel]')) return;
    maskPhone(input, event.inputType);
  });
  document.addEventListener('submit', async (event) => {
    const form = event.target;
    if (!form.matches('form.lead-form')) return;
    event.preventDefault();
    const box = form.querySelector('.ok-msg');
    const button = form.querySelector('button[type=submit]');
    if (button.hasAttribute('aria-disabled')) return;
    box.classList.remove('error');
    box.textContent = '';
    if (!validateLead(form)) return;
    button.setAttribute('aria-disabled', 'true');
    box.textContent = 'Отправляем заявку…';
    try {
      const { response, result } = await postLead(form);
      if (!response.ok) {
        const field = result.field && form.elements.namedItem(result.field);
        if (field?.closest && result.detail) {
          box.textContent = '';
          setFieldError(field, result.detail);
          field.focus();
          return;
        }
        throw new Error(result.detail || 'Не удалось отправить заявку. Попробуйте ещё раз.');
      }
      box.textContent = 'Спасибо! Заявка отправлена, мы скоро перезвоним.';
      if (form.closest('.modal-in')) {
        form.classList.add('is-success');
        box.classList.add('success-box');
        box.tabIndex = -1;
        box.focus();
      }
      form.reset();
      if (form.elements.city) {
        form.elements.city.value = S.city;
        delete form.elements.city.dataset.cityEdited;
      }
    } catch (error) {
      box.textContent =
        error instanceof TypeError
          ? 'Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.'
          : error.message;
      box.classList.add('error');
    } finally {
      button.removeAttribute('aria-disabled');
    }
  });
}
export { cityOptions, leadForm, calcForm, setFieldError, validateLead, prepareForms };
