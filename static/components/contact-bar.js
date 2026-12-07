import { layer } from '../utils/dom.js';

let mobileContact;
function syncContactBar() {
  const editing = document.activeElement?.matches(
    'input:not([type=checkbox]):not([type=radio]),textarea,select',
  );
  const formVisible = [...document.querySelectorAll('form.lead-form')].some((form) => {
    const rect = form.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
  });
  mobileContact.hidden = !!layer.firstElementChild || !!editing || formVisible;
  mobileContact.inert = mobileContact.hidden;
}

export function init() {
  mobileContact = document.createElement('nav');
  mobileContact.className = 'mobile-contact';
  mobileContact.setAttribute('aria-label', 'Быстрая связь');
  mobileContact.innerHTML = `<a href="${document.querySelector('.hm-phone').getAttribute('href')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 3h4l2 5-3 2a15 15 0 006 6l2-3 5 2v4a2 2 0 01-2 2C10 21 3 14 3 5a2 2 0 012-2z"/></svg>Позвонить</a><button class="btn btn-main" type="button" data-modal="call">Заявка</button>`;
  document.body.append(mobileContact);
  document.body.classList.add('has-contact-bar');
  new MutationObserver(syncContactBar).observe(layer, { childList: true });
  new MutationObserver(syncContactBar).observe(document.getElementById('app'), { childList: true });
  window.addEventListener('scroll', syncContactBar, { passive: true });
  window.addEventListener('resize', syncContactBar);
  document.addEventListener('focusin', syncContactBar);
  document.addEventListener('focusout', () => queueMicrotask(syncContactBar));
  window.visualViewport?.addEventListener('resize', syncContactBar);
}
export { syncContactBar };
