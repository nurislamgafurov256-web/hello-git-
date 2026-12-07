export function maskPhone(input, inputType) {
  let digits = input.value.replace(/\D/g, '');
  const raw = input.value.trim();
  const international = raw.startsWith('+');
  input.setCustomValidity('');
  if (
    !/^\+?[0-9().\s-]*$/.test(raw) ||
    (international && digits && !digits.startsWith('7')) ||
    digits.length > 11 ||
    (!international && digits.length === 11 && !/^[78]/.test(digits))
  ) {
    input.setCustomValidity('Укажите российский номер с кодом +7 или 8 и десятью цифрами.');
    return;
  }
  if (!digits) {
    input.value = input.value.includes('+') ? '+' : '';
    return;
  }
  if (/^[78]/.test(digits) && (international || digits.length === 11 || digits.length === 1))
    digits = digits.slice(1);
  digits = digits.slice(0, 10);
  let value = '+7';
  if (digits.length) value += ' (' + digits.slice(0, 3);
  if (digits.length >= 3) value += ') ';
  if (digits.length > 3) value += digits.slice(3, 6);
  if (digits.length > 6) value += '-' + digits.slice(6, 8);
  if (digits.length > 8) value += '-' + digits.slice(8, 10);
  input.value = inputType === 'deleteContentBackward' ? value.replace(/\D+$/, '') : value;
}
