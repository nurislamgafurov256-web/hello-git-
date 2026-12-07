function img(p, big) {
  // технический чертёж изделия: фасад в цвете RAL, тонкие линии, размерные линии и подпись цвета
  const fill = p.c ? p.c[1] : 'none',
    dk = p.c ? p.c[2] : 'currentColor';
  const sw = big ? 1.1 : 0.8,
    fs = big ? 6.5 : 7;
  const T = (x, y, t, a = 'middle', r = 0) =>
    `<text x="${x}" y="${y}" font-family="IBM Plex Mono,monospace" font-size="${fs}" fill="currentColor" text-anchor="${a}"${r ? ` transform="rotate(${r} ${x} ${y})"` : ''}>${t}</text>`;
  const dimH = (x1, x2, y, t) =>
    `<g stroke="currentColor" stroke-width=".5" opacity=".75"><path d="M${x1} ${y}H${x2}M${x1} ${y - 3}v6M${x2} ${y - 3}v6"/></g>${T((x1 + x2) / 2, y - 3, t)}`;
  const dimV = (y1, y2, x, t) =>
    `<g stroke="currentColor" stroke-width=".5" opacity=".75"><path d="M${x} ${y1}V${y2}M${x - 3} ${y1}h6M${x - 3} ${y2}h6"/></g>${T(x - 4, (y1 + y2) / 2, t, 'middle', -90)}`;
  const chip = () =>
    p.c
      ? `<rect x="10" y="3" width="20" height="8" fill="${p.c[1]}" stroke="currentColor" stroke-width=".4"/>${T(33, 9.6, p.col === 'wood' ? 'дуб' : 'RAL ' + p.col, 'start')}`
      : '';
  const ground = (y, x1 = 8, x2 = 152) =>
    `<path d="M${x1} ${y}H${x2}" stroke="currentColor" stroke-width="${sw}"/><path d="${Array.from({ length: Math.floor((x2 - x1) / 6) }, (_, i) => `M${x1 + i * 6 + 4} ${y}l-4 4`).join('')}" stroke="currentColor" stroke-width=".4" opacity=".6"/>`;
  const st = `stroke="currentColor" stroke-width="${sw}"`;
  const hl = (x, y, w, n, step, o = 0.35) =>
    `<path d="${Array.from({ length: n }, (_, i) => `M${x} ${y + i * step}h${w}`).join('')}" stroke="${dk}" stroke-width=".6" opacity="${o}"/>`;
  const dims = (x1, x2, y1, y2) =>
    p.w ? dimH(x1, x2, y2 + 10, p.w) + dimV(y1, y2, x1 - 8, p.h) : '';
  switch (p.kind) {
    case 'garage': {
      const x = 34,
        y = 22,
        w = 96,
        h = 78;
      return `<svg viewBox="0 0 160 130">${chip()}<path d="M${x - 4} ${y - 4}h${w + 8}v${h + 4}M${x - 4} ${y - 4}v${h + 4}" fill="none" ${st}/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${st}/>${[1, 2, 3].map((i) => `<path d="M${x} ${y + (i * h) / 4}h${w}" ${st}/>`).join('')}${hl(x, y + h / 8, w, 4, h / 4)}${p.label.includes('калитк') ? `<rect x="${x + 58}" y="${y + 18}" width="24" height="${h - 18}" fill="none" ${st}/>` : ''}<rect x="${x + w / 2 - 6}" y="${y + h - 7}" width="12" height="2" fill="currentColor"/>${p.auto ? `<rect x="${x + w / 2 - 10}" y="${y - 12}" width="20" height="6" fill="none" ${st}/>` : ''}${ground(y + h)}${dims(x, x + w, y, y + h)}</svg>`;
    }
    case 'd-garage':
      return `<svg viewBox="0 0 160 130"><path d="M14 44h96" ${st}/><path d="M14 48h96" ${st} opacity=".5"/><rect x="104" y="34" width="42" height="26" rx="3" fill="none" ${st}/><path d="M60 48v28" ${st}/><rect x="22" y="76" width="70" height="30" fill="none" ${st}/><path d="M22 86h70M22 96h70" stroke="currentColor" stroke-width=".5"/>${T(57, 120, 'шина + привод')}</svg>`;
    case 'p-remote':
      return `<svg viewBox="0 0 160 130"><rect x="60" y="16" width="40" height="96" rx="16" fill="none" ${st}/><circle cx="72" cy="48" r="6" fill="none" ${st}/><circle cx="88" cy="48" r="6" fill="none" ${st}/><circle cx="72" cy="66" r="6" fill="none" ${st}/><circle cx="88" cy="66" r="6" fill="none" ${st}/><circle cx="80" cy="28" r="1.8" fill="currentColor"/></svg>`;
    case 'p-photo':
      return `<svg viewBox="0 0 160 130"><rect x="20" y="36" width="24" height="52" rx="3" fill="none" ${st}/><rect x="116" y="36" width="24" height="52" rx="3" fill="none" ${st}/><circle cx="32" cy="52" r="6" fill="none" ${st}/><circle cx="128" cy="52" r="6" fill="none" ${st}/><path d="M40 52h80" stroke="#C62828" stroke-width=".8" stroke-dasharray="4 3"/>${T(80, 112, 'ИК-луч')}</svg>`;
    case 'p-lamp':
      return `<svg viewBox="0 0 160 130"><rect x="54" y="88" width="52" height="16" rx="2" fill="none" ${st}/><path d="M60 88V60a20 20 0 0140 0v28z" fill="none" ${st}/><path d="M60 72h40" stroke="currentColor" stroke-width=".5"/></svg>`;
    default:
      return `<svg viewBox="0 0 160 130"><rect x="46" y="30" width="68" height="64" rx="4" fill="none" ${st}/><rect x="56" y="40" width="48" height="22" fill="none" ${st}/><path d="M104 30V12" ${st}/><circle cx="62" cy="80" r="3" fill="none" ${st}/><circle cx="80" cy="80" r="3" fill="none" ${st}/><circle cx="98" cy="80" r="3" fill="none" ${st}/>${T(80, 114, 'GSM')}</svg>`;
  }
}
const FLAG = {
  hit: '<span class="flag hit">Хит</span>',
  day: '<span class="flag day">Товар дня</span>',
};
const heart =
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg>';
const bars =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 20V10M12 20V4M18 20v-7"/></svg>';

export { img, FLAG, heart, bars };
