import { main } from '../utils/dom.js';

const initialToken = main.dataset.formToken;
let formTokenPromise = initialToken ? Promise.resolve(initialToken) : null;
let tokenIssuedAt = initialToken
  ? Number(initialToken.slice(0, initialToken.lastIndexOf('.'))) * 1000
  : 0;
function getFormToken() {
  if (!formTokenPromise || Date.now() - tokenIssuedAt > 7000000) {
    tokenIssuedAt = Date.now();
    formTokenPromise = fetch('/api/form-token')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Не удалось загрузить форму.');
        return result.token;
      })
      .catch((error) => {
        formTokenPromise = null;
        throw error;
      });
  }
  return formTokenPromise;
}

export function refreshFormToken(token) {
  formTokenPromise = Promise.resolve(token);
  tokenIssuedAt = Date.now();
}
export { getFormToken };
