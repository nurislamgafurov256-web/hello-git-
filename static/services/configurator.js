import { RAW, PRODUCTS, COL } from './catalog.js';
import { median } from '../utils/format.js';

const CONFIG_GARAGE = {
  label: 'Гаражные секционные',
  category: 'Гаражные ворота',
  width: [2000, 6000],
  height: [1800, 3500],
};
const configuration = {
  type: 'garage',
  width: 3000,
  height: 2200,
  color: '7016',
  automation: true,
};
function normalizedOpeningSize(value) {
  const dimensions = value
    .replace(/\s/g, '')
    .replace(/,/g, '.')
    .match(/^(\d+(?:\.\d+)?)[xх×*](\d+(?:\.\d+)?)$/i);
  return dimensions ? dimensions.slice(1).map(Number).join('×') : null;
}
function configEstimate(config) {
  const rows = RAW.filter((row) => row[0] === config.type);
  const rate = median(
    rows.filter((row) => !row[8]).map((row) => row[5] / ((row[2] * row[3]) / 1e6)),
  );
  const surcharge = median(
    rows.filter((row) => row[8]).map((row) => Math.max(0, row[5] - (rate * row[2] * row[3]) / 1e6)),
  );
  // Area × median non-automated catalog price/m² + median automated-model premium above that rate.
  return (
    Math.round(
      ((rate * config.width * config.height) / 1e6 + (config.automation ? surcharge : 0)) / 100,
    ) * 100
  );
}
function configProduct() {
  const sample = PRODUCTS.find((p) => p.cat === configuration.type);
  return {
    ...sample,
    w: configuration.width,
    h: configuration.height,
    c: COL[configuration.color],
    col: configuration.color,
    auto: configuration.automation,
  };
}

export { CONFIG_GARAGE, configuration, normalizedOpeningSize, configEstimate, configProduct };
