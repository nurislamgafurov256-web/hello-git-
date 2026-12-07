import { BRAND, TAT, RUS, SERVICES, FAQ } from '../../services/catalog.js';

import { crumbs, head } from '../layout.js';
import { leadForm, calcForm } from '../lead-form.js';

export const about = () =>
  crumbs(['Компания', 'about'], 'О компании') +
  `
<section class="dark-band"><div class="wrap split" style="padding-block:48px">
  <div><div class="eyebrow" style="color:var(--accent)">О компании</div><h1 style="margin-top:10px">${BRAND}</h1>
   <p class="lead-txt">Гаражные ворота и автоматика для частных домов, гаражей и предприятий.</p></div>
  <div class="video-box"><div><div class="play" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 28 28"><path d="M9 6l14 8-14 8z" fill="#fff"/></svg></div><p style="opacity:.75;font-size:14px">Место для видео о компании</p></div></div>
</div></section>
<div class="hazard" aria-hidden="true"></div>
<section class="band"><div class="wrap" style="display:grid;gap:40px">
  <div class="prose">
    <p>Текст о компании: история, кто вы, чем занимаетесь и почему вам можно доверять. Пришлите несколько фактов, и я напишу этот блок.</p>
  </div>
  <div><h2 style="margin-bottom:20px">Наши принципы</h2>
   <div class="cards3">
    <div class="box"><h3>Честная цена</h3><p>Считаем стоимость после замера и фиксируем её в договоре. Никаких доплат после монтажа.</p></div>
    <div class="box"><h3>Сроки</h3><p>Называем реальный срок изготовления и монтажа и соблюдаем его.</p></div>
    <div class="box"><h3>Надёжность</h3><p>Подбираем ворота и привод под ваш проём и режим использования, чтобы они служили долго.</p></div>
   </div></div>
  <div><h2 style="margin-bottom:20px">География работы</h2><p class="eyebrow" style="margin-bottom:10px">Татарстан</p><ul class="cities">${TAT.map((c) => `<li>${c}</li>`).join('')}</ul><p class="eyebrow" style="margin:20px 0 10px">Другие регионы</p><ul class="cities">${RUS.map((c) => `<li>${c}</li>`).join('')}</ul></div>
  <div class="cta-row" style="margin:0"><a class="btn btn-main" href="#production">Производство</a><a class="btn btn-ghost" href="#requisites">Реквизиты</a><a class="btn btn-ghost" href="#contacts">Контакты</a></div>
</div></section>`;

export const production = () =>
  crumbs(['Компания', 'about'], 'Производство') +
  `
<section class="dark-band"><div class="wrap split" style="padding-block:48px">
  <div><div class="eyebrow" style="color:var(--accent)">Производство</div><h1 style="margin-top:10px">Производство</h1><p class="lead-txt">Текст о производстве появится здесь.</p></div>
  <div class="video-box"><div><div class="play" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 28 28"><path d="M9 6l14 8-14 8z" fill="#fff"/></svg></div><p style="opacity:.75;font-size:14px">Место для видео</p></div></div>
</div></section>
<div class="hazard" aria-hidden="true"></div>
<section class="band"><div class="wrap"><div class="sec-head"><h2>Фото производства</h2></div>
  <div class="gallery">${Array.from({ length: 6 }, () => `<div class="ph">Фото</div>`).join('')}</div></div></section>`;

export const partners = () =>
  crumbs('Сотрудничество') +
  `
<section class="dark-band"><div class="wrap split" style="padding-block:48px">
  <div><div class="eyebrow" style="color:var(--accent)">Сотрудничество</div><h1 style="margin-top:10px">Гаражные ворота и автоматика <span style="color:var(--accent)">для строительных компаний</span></h1>
   <p class="lead-txt">Работаем с застройщиками, генподрядчиками и управляющими компаниями. Считаем по проекту, держим цену на весь объём и ставим ворота по графику стройки.</p>
   <div class="cta-row"><a class="btn btn-main" href="#b2b">Получить коммерческое предложение</a></div></div>
  <ul class="who"><li><b>Застройщики</b><span>гаражи в коттеджных посёлках и таунхаусах</span></li><li><b>Подрядчики</b><span>гаражные ворота для частных домов</span></li></ul>
</div></section>
<div class="hazard" aria-hidden="true"></div>
<section class="band"><div class="wrap">
  <div class="sec-head"><div><div class="eyebrow">Условия</div><h2 style="margin-top:6px">Что получает партнёр</h2></div><p>Конкретные условия зависят от объёма и сроков объекта.</p></div>
  <div class="cards4" style="row-gap:30px">
   <div class="pro"><h3>Цены от объёма</h3><p>Индивидуальный прайс в зависимости от количества ворот на объекте.</p></div>
   <div class="pro"><h3>Расчёт по проекту</h3><p>Присылайте чертежи или смету: подберём ворота и автоматику под каждый проём.</p></div>
   <div class="pro"><h3>Монтаж по графику</h3><p>Привязываем поставку и установку к этапам стройки.</p></div>
   <div class="pro"><h3>Один менеджер</h3><p>Персональный менеджер ведёт объект от расчёта до сдачи.</p></div>
   <div class="pro"><h3>Документы</h3><p>Договор, счета и закрывающие документы для юрлиц и ИП.</p></div>
   <div class="pro"><h3>Единый стиль</h3><p>Одинаковые ворота и цвет на весь посёлок или комплекс.</p></div>
   <div class="pro"><h3>Гарантия и сервис</h3><p>Обслуживание ворот после сдачи объекта жильцам или УК.</p></div>
   <div class="pro"><h3>Гаражная автоматика</h3><p>Управление гаражными воротами с пульта или телефона.</p></div>
  </div>
</div></section>
<section class="band" style="padding-top:0"><div class="wrap">
  <div class="sec-head"><div><div class="eyebrow">Порядок работы</div><h2 style="margin-top:6px">Как начать сотрудничество</h2></div></div>
  <ol class="steps"><li><h3>Заявка</h3><p>Оставьте контакты и коротко опишите объект.</p></li><li><h3>Расчёт</h3><p>Изучаем проект или смету и готовим коммерческое предложение.</p></li><li><h3>Договор</h3><p>Фиксируем цены, объёмы и график поставок.</p></li><li><h3>Поставка и монтаж</h3><p>Привозим и устанавливаем по этапам стройки.</p></li><li><h3>Сдача объекта</h3><p>Передаём документы, гарантию и пульты.</p></li></ol>
</div></section>
<section class="band" style="background:var(--surface);border-top:1px solid var(--line)" id="b2b"><div class="wrap split">
  <div><div class="eyebrow">Заявка для компаний</div><h2 style="margin-top:6px">Получите коммерческое предложение</h2><p class="muted" style="margin-top:12px;max-width:46ch">Расскажите об объекте, и мы подготовим расчёт. Смету или проект можно приложить сразу.</p></div>
  <form class="form lead-form" aria-label="Заявка на сотрудничество"><h3>Заявка на сотрудничество</h3>
   <label>Компания<input id="bc" name="company" required placeholder="Название организации"></label>
   <label>Контактное лицо<input id="bn" name="name" required placeholder="Имя и должность"></label>
   <label>Телефон<input id="bp" name="phone" type="tel" required placeholder="+7 ___ ___-__-__"></label>
   <label>Тип объекта<select id="bt" name="object_type"><option>Коттеджный посёлок</option><option>Частный гараж</option><option>Гаражный кооператив</option><option>Другое</option></select></label>
   <label>Примерное количество ворот<input id="bq" name="quantity" type="number" min="1" placeholder="Например, 20"></label>
   <label>Смета или проект<input id="bf" name="project_file" type="file"></label><p class="fine">Передаётся только имя файла. Сам проект можно отправить менеджеру после звонка.</p>
   <button class="btn btn-main" type="submit">Отправить заявку</button>

   <div class="ok-msg" role="status" aria-live="polite" hidden></div></form>
</div></section>`;

export const services = () =>
  crumbs(['Клиентам', 'delivery'], 'Услуги и монтаж') +
  head('Услуги и монтаж', 'Замер, доставка, монтаж и обслуживание ворот.') +
  `<div class="wrap" style="padding-bottom:40px"><div class="cards4">${SERVICES.map((s) => `<div class="box"><h3>${s[0]}</h3><p>${s[1]}</p><span class="price" style="font-size:18px;margin-top:6px">${s[2]}</span></div>`).join('')}</div></div>
<section class="band" style="padding-top:16px"><div class="wrap"><div class="sec-head"><h2>Как проходит установка</h2></div><ol class="steps"><li><h3>Заявка</h3><p>Звонок, сообщение или форма на сайте.</p></li><li><h3>Замер</h3><p>Снимаем размеры проёма и подбираем комплектацию.</p></li><li><h3>Договор</h3><p>Фиксируем цену, сроки и гарантию.</p></li><li><h3>Изготовление</h3><p>Готовим ворота под ваш размер и цвет.</p></li><li><h3>Монтаж</h3><p>Устанавливаем, подключаем автоматику, сдаём работу.</p></li></ol></div></section>
<section class="band" style="background:var(--surface);border-top:1px solid var(--line)"><div class="wrap split"><div><h2>Заказать услугу</h2><p class="muted" style="margin-top:12px">Опишите задачу в комментарии менеджеру при звонке.</p></div>${leadForm('Заявка на услугу', 'sv')}</div></section>`;

export const delivery = () =>
  crumbs(['Клиентам', 'delivery'], 'Доставка и оплата') +
  head('Доставка и оплата') +
  `<div class="wrap" style="padding-bottom:64px;display:grid;gap:32px">
 <div class="cards3"><div class="box"><h3>Доставка</h3><p>Доставляем по Татарстану, в Москву и крупные города России. Стоимость зависит от адреса и объёма заказа, её назовёт менеджер.</p></div>
 <div class="box"><h3>Самовывоз</h3><p>Со склада в Казани по предварительной договорённости. Адрес уточняется.</p></div>
 <div class="box"><h3>Монтаж</h3><p>При заказе с монтажом доставка и установка выполняются одной бригадой.</p></div></div>
 <div><h2 style="margin-bottom:16px">Способы оплаты</h2><div class="cards4"><div class="box"><h3>Наличными</h3><p>При получении или монтаже.</p></div><div class="box"><h3>Картой</h3><p>Банковской картой или по QR-коду.</p></div><div class="box"><h3>По счёту</h3><p>Безналичный расчёт для юрлиц и ИП.</p></div><div class="box"><h3>По этапам</h3><p>Порядок оплаты фиксируем в договоре.</p></div></div></div>
 <p class="muted" style="font-size:13px">Условия на этой странице предварительные и будут уточнены.</p></div>`;

export const guarantee = () =>
  crumbs(['Клиентам', 'delivery'], 'Гарантия') +
  head('Гарантия') +
  `<div class="wrap prose" style="padding-bottom:64px">
 <p>Гарантийный срок на ворота, автоматику и монтаж указывается в договоре.</p>
 <h2>Что входит в гарантию</h2><p>Устранение заводских дефектов полотна, фурнитуры и привода, а также недостатков монтажа.</p>
 <h2>Как обратиться</h2><p>Позвоните или оставьте заявку. Мастер приедет, проведёт диагностику и устранит неисправность.</p>
 <div class="cta-row"><button class="btn btn-main" type="button" data-modal="call">Обратиться по гарантии</button></div></div>`;

export const faq = () =>
  crumbs(['Клиентам', 'delivery'], 'Вопрос-ответ') +
  head('Вопрос-ответ') +
  `<div class="wrap" style="padding-bottom:64px"><div class="faq">${FAQ.map((f) => `<details><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join('')}</div></div>`;
export const reviews = () =>
  crumbs(['Компания', 'about'], 'Отзывы') +
  head('Отзывы') +
  `<div class="wrap" style="padding-bottom:64px"><div class="empty"><b>Здесь будут отзывы клиентов</b><span class="muted">Раздел заполнится после первых установок.</span></div></div>`;
export const news = () =>
  crumbs(['Компания', 'about'], 'Новости') +
  head('Новости') +
  `<div class="wrap" style="padding-bottom:64px"><div class="empty"><b>Новостей пока нет</b><span class="muted">Здесь будут акции, новые товары и выполненные объекты.</span></div></div>`;
export const requisites = () =>
  crumbs(['Компания', 'about'], 'Реквизиты') +
  head('Реквизиты') +
  `<div class="wrap" style="padding-bottom:64px"><table class="specs" style="max-width:680px"><tbody>${[
    ['Полное наименование', 'уточняется'],
    ['ИНН', '—'],
    ['КПП', '—'],
    ['ОГРН / ОГРНИП', '—'],
    ['Юридический адрес', '—'],
    ['Банк', '—'],
    ['Р/с', '—'],
    ['К/с', '—'],
    ['БИК', '—'],
  ]
    .map((r) => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`)
    .join('')}</tbody></table></div>`;
export const contacts = () =>
  crumbs('Контакты') +
  head('Контакты') +
  `<div class="wrap split" style="padding-bottom:64px;align-items:start">
 <div class="cards3 contact-cards">${[
   ['Телефон', '+7 (000) 000-00-00'],
   ['WhatsApp / Telegram', '+7 (000) 000-00-00'],
   ['Почта', 'info@название.рф'],
   ['Режим работы', 'пн–сб 9:00–18:00'],
   ['Адрес', 'г. Казань, адрес уточняется'],
   ['Соцсети', 'ссылки добавим позже'],
 ]
   .map(
     (c) =>
       `<div class="box"><span class="muted" style="font-size:13px">${c[0]}</span><b style="font-size:17px">${c[1]}</b></div>`,
   )
   .join('')}</div>
 ${leadForm('Напишите нам', 'ct')}</div>`;

export const calc = () =>
  crumbs('Рассчитать стоимость') +
  head(
    'Рассчитать стоимость',
    'Оставьте заявку, и менеджер рассчитает стоимость ворот с автоматикой и монтажом.',
  ) +
  `<div class="wrap" style="padding-bottom:64px"><div style="max-width:720px">${calcForm('pc')}</div></div>`;
