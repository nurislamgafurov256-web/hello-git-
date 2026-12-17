const photos = [
  ['hall-wood-panels', 'Производственный цех со штабелями панелей под дерево', 1280, 960],
  ['graphite-panels', 'Графитовые панели с маркировкой RAL 7016', 1280, 960],
  ['brown-panel', 'Коричневая фактурная панель на рабочем столе в цехе', 1280, 960],
  ['panel-insulation', 'Торцы панелей в штабеле с видимым слоем утеплителя', 960, 1280],
  ['white-raised-panels', 'Белые панели с филёнчатым рисунком в производственном цехе', 1280, 960],
  ['tracks-and-rails', 'Комплект металлических направляющих и рельсов для ворот', 960, 1280],
];

export const productionGallery = () => `
  <div class="gallery production-gallery">
    ${photos
      .map(
        ([name, alt, width, height]) => `
      <figure>
        <img src="/static/images/production/${name}.webp" alt="${alt}" width="${width}" height="${height}" loading="lazy" decoding="async">
      </figure>`,
      )
      .join('')}
  </div>`;
