import { COL } from '../services/catalog.js';
import {
  CONFIG_GARAGE,
  configuration,
  normalizedOpeningSize,
  configEstimate,
  configProduct,
} from '../services/configurator.js';
import { rub, esc } from '../utils/format.js';
import { layer, onClick } from '../utils/dom.js';
import { crumbs, head, gateMarkup, gateSettings } from './layout.js';
import { img } from './icons.js';
import { watchGate } from '../services/gate-loader.js';
import { modal } from './layer.js';
import { calcForm } from './lead-form.js';

function configSummary() {
  return `${CONFIG_GARAGE.label}, ${configuration.width}×${configuration.height} мм, ${COL[configuration.color][3]}, автоматика: ${configuration.automation ? 'да' : 'нет'}, ориентировочно от ${rub(configEstimate(configuration))}`;
}
const configView = () =>
  crumbs('Конфигуратор') +
  head(
    'Ваши ворота. В каждой детали.',
    'Выберите размер и цвет гаражных ворот. Посмотрите, как ворота будут открываться, и получите ориентир по стоимости.',
  ) +
  `
<section class="wrap configurator">
  <div class="config-visual"><div id="configPreview">${gateMarkup(configProduct())}</div><p class="preview-hint">Тяните ворота вверх/вниз или нажмите, чтобы открыть · фон — поворот · ↑/↓ — управление · при недоступности 3D показан чертёж</p><p id="configDescription">${esc(configSummary())}</p></div>
  <div class="config-panel">
    <form id="configControls" class="form" aria-label="Настройка ворот">
      <div class="config-dimensions">${['width', 'height'].map((key) => `<label>${key === 'width' ? 'Ширина' : 'Высота'}, мм<input type="number" name="${key}" min="${CONFIG_GARAGE[key][0]}" max="${CONFIG_GARAGE[key][1]}" step="100" value="${configuration[key]}" required><small data-bound="${key}">${CONFIG_GARAGE[key].join('–')} мм</small></label>`).join('')}</div>
      <fieldset class="config-colors"><legend>Цвет покрытия</legend>${Object.entries(COL)
        .map(
          ([id, color]) =>
            `<label class="swatch"><input type="radio" name="color" value="${id}" ${configuration.color === id ? 'checked' : ''}><span style="--swatch:${color[1]}" aria-hidden="true"></span><b>${id === 'wood' ? 'Дуб' : 'RAL ' + id}</b></label>`,
        )
        .join('')}</fieldset>
      <label class="chk"><input type="checkbox" name="automation" ${configuration.automation ? 'checked' : ''}> Автоматика</label>
    </form>
    <div class="config-price"><span class="eyebrow">Предварительная стоимость</span><p id="configPrice" aria-live="polite">ориентировочно от ${rub(configEstimate(configuration))}</p><p class="fine">Площадь × медианная цена за м² из каталога, плюс доплата за автоматику. Не оферта: точная цена после замера.</p><button class="btn btn-main" type="button" data-config-lead>Получить точный расчёт</button></div>
  </div>
</section>`;
function refreshConfig() {
  const root = document.getElementById('configPreview');
  if (!root) return;
  const p = configProduct(),
    host = root.querySelector('.gate-preview');
  host.querySelector('.gate-fallback').innerHTML = img(p, true);
  watchGate(host, { ...gateSettings(p), color: p.c[1] });
  document.getElementById('configPrice').textContent =
    `ориентировочно от ${rub(configEstimate(configuration))}`;
  document.getElementById('configDescription').textContent = configSummary();
}

export function init() {
  document.addEventListener('input', (event) => {
    const form = event.target.closest('#configControls');
    if (!form) return;
    configuration.color = form.elements.color.value;
    configuration.automation = form.elements.automation.checked;
    for (const key of ['width', 'height']) {
      const input = form.elements[key],
        bounds = CONFIG_GARAGE[key];
      input.min = bounds[0];
      input.max = bounds[1];
      configuration[key] = Math.min(
        bounds[1],
        Math.max(bounds[0], Number(input.value) || configuration[key]),
      );
      form.querySelector(`[data-bound="${key}"]`).textContent = bounds.join('–') + ' мм';
    }
    refreshConfig();
  });
  document.addEventListener('change', (event) => {
    if (event.target.matches('#configControls input[type=number]'))
      event.target.value = configuration[event.target.name];
  });
  document.addEventListener('submit', (event) => {
    if (event.target.id === 'configControls') event.preventDefault();
  });
  onClick(50, (event) => {
    const t = event.target;
    if (t.closest('[data-config-lead]')) {
      modal(calcForm('configLead'), 'wide');
      const form = layer.querySelector('form');
      form.setAttribute('aria-label', 'Конфигуратор');
      form.elements.door.value = CONFIG_GARAGE.category;
      form.elements.opening_size.value = `${configuration.width}×${configuration.height}`;
      form.dataset.configDoor = form.elements.door.value;
      form.dataset.configOpening =
        normalizedOpeningSize(form.elements.opening_size.value) ??
        form.elements.opening_size.value.trim();
      const product = document.createElement('input');
      product.type = 'hidden';
      product.name = 'product';
      product.value = configSummary();
      form.append(product);
      return true;
    }
  });
}
export { configSummary, refreshConfig, configView };
