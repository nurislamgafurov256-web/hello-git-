
const BRAND='TatTech';
const TAT=['Казань','Набережные Челны','Нижнекамск','Альметьевск','Зеленодольск','Елабуга','Бугульма','Лениногорск','Чистополь','Азнакаево','Менделеевск','Заинск','Лаишево','Иннополис'];
const RUS=['Москва','Санкт-Петербург','Новосибирск','Екатеринбург','Нижний Новгород','Самара','Уфа','Челябинск','Ростов-на-Дону','Краснодар','Пермь','Воронеж','Волгоград','Омск','Красноярск','Саратов','Тюмень','Ижевск','Ульяновск','Чебоксары','Оренбург','Йошкар-Ола'];
const CITIES=[...TAT,...RUS];
const cityOptions=()=>`<optgroup label="Татарстан">${TAT.map(c=>`<option ${c===S.city?'selected':''}>${c}</option>`).join('')}</optgroup><optgroup label="Другие регионы">${RUS.map(c=>`<option ${c===S.city?'selected':''}>${c}</option>`).join('')}</optgroup>`;
const COL={8017:['коричневые','#5A4234','#3E2D24','RAL 8017 (шоколадно-коричневый)'],7016:['антрацит','#3B4146','#272C30','RAL 7016 (антрацит)'],9003:['белые','#EEF0F0','#C2C7CB','RAL 9003 (сигнальный белый)'],5005:['синие','#24467E','#183059','RAL 5005 (сигнальный синий)'],wood:['под дерево','#9A6A3E','#6E4A2A','Под дерево (золотой дуб)']};
const CATS=[
 {id:'garage',name:'Гаражные ворота',sub:'Секционные, с автоматикой'},
 {id:'sliding',name:'Откатные ворота',sub:'Для въезда на участок'},
 {id:'swing',name:'Распашные ворота',sub:'Для дома и дачи'},
 {id:'industrial',name:'Промышленные ворота',sub:'Склады, цеха, автосервисы'},
 {id:'roller',name:'Рольворота',sub:'Компактный короб над проёмом'},
 {id:'barrier',name:'Шлагбаумы',sub:'Дворы, парковки, предприятия'},
 {id:'auto',name:'Автоматика',sub:'Приводы для любых ворот'},
 {id:'parts',name:'Пульты и аксессуары',sub:'Пульты, фотоэлементы, GSM'}
];
// [категория, название, ширина, высота, цвет, цена, старая цена, метки, автоматика в комплекте]
const RAW=[
['garage','Гаражные секционные ворота',2500,2000,8017,48900,0,'hit',0],
['garage','Гаражные секционные ворота',2500,2000,7016,48900,0,'',0],
['garage','Гаражные секционные ворота',2700,2200,9003,54500,0,'',0],
['garage','Гаражные секционные ворота',3000,2500,8017,61200,68000,'sale',0],
['garage','Гаражные ворота с автоматикой',2500,2000,7016,69900,0,'hit',1],
['garage','Гаражные ворота с автоматикой',3000,2500,'wood',89400,0,'day',1],
['garage','Гаражные ворота с калиткой',3500,2500,8017,94800,0,'',0],
['sliding','Откатные ворота',4000,2000,8017,72000,0,'hit',0],
['sliding','Откатные ворота с автоматикой',4000,2000,7016,99500,109000,'sale',1],
['sliding','Откатные ворота с автоматикой',5000,2000,8017,118000,0,'day',1],
['sliding','Откатные ворота',6000,2200,7016,129000,0,'',0],
['swing','Распашные ворота',3500,2000,8017,38500,0,'',0],
['swing','Распашные ворота',4000,2000,7016,42900,0,'hit',0],
['swing','Распашные ворота с автоматикой',4000,2000,8017,79800,0,'',1],
['industrial','Промышленные секционные ворота',3500,3500,9003,159800,0,'day',0],
['industrial','Промышленные секционные ворота',4000,4000,7016,189500,0,'',0],
['industrial','Промышленные ворота с окнами',5000,4500,5005,248000,265000,'sale',0],
['roller','Рольворота',2500,2200,9003,32400,0,'',0],
['roller','Рольворота с электроприводом',3000,2500,8017,46800,0,'hit',1],
['barrier','Шлагбаум автоматический, стрела 4 м',0,0,0,58900,0,'',1],
['barrier','Шлагбаум автоматический, стрела 6 м',0,0,0,74500,0,'',1],
['auto','Привод для откатных ворот до 800 кг',0,0,0,27900,0,'hit',1],
['auto','Привод для откатных ворот до 1500 кг',0,0,0,38500,0,'',1],
['auto','Привод для гаражных ворот до 12 м²',0,0,0,19900,22500,'sale',1],
['auto','Комплект приводов для распашных ворот',0,0,0,36900,0,'',1],
['parts','Пульт 4-канальный',0,0,0,1490,0,'',0],
['parts','Фотоэлементы безопасности',0,0,0,3200,0,'',0],
['parts','Сигнальная лампа',0,0,0,1850,0,'',0],
['parts','GSM-модуль управления с телефона',0,0,0,6900,0,'hit',0]
];
const PANEL={garage:'Сэндвич-панель 40 мм, утеплитель ППУ',industrial:'Сэндвич-панель 40 мм, утеплитель ППУ',sliding:'Каркас из профтрубы, заполнение профлистом',swing:'Каркас из профтрубы, заполнение профлистом',roller:'Алюминиевый профиль с утеплителем'};
const PRODUCTS=RAW.map((r,i)=>{
  const [cat,label,w,h,col,price,old,flag,auto]=r;
  const c=COL[col];
  const name=w?`${label} ${BRAND} ${w}×${h} мм ${c[0]}`:`${label} ${BRAND}`;
  let kind=cat;
  if(cat==='auto')kind=/откатн/.test(label)?'d-slide':/гараж/.test(label)?'d-garage':'d-swing';
  if(cat==='parts')kind=/Пульт/.test(label)?'p-remote':/Фото/.test(label)?'p-photo':/лампа/.test(label)?'p-lamp':'p-gsm';
  const specs=[['Категория',CATS.find(x=>x.id===cat).name]];
  if(w){specs.push(['Размер проёма (Ш×В)',`${w}×${h} мм`],['Площадь',`${(w*h/1e6).toFixed(2)} м²`],['Цвет',c[3]]);if(PANEL[cat])specs.push(['Полотно',PANEL[cat]]);specs.push(['Автоматика',auto?'В комплекте: привод и 2 пульта':'Можно добавить']);}
  else if(cat==='barrier')specs.push(['Длина стрелы',/6 м/.test(label)?'6 м':'4 м'],['Комплект','Тумба с приводом, стрела, 2 пульта']);
  else if(cat==='auto')specs.push(['Комплект','Привод, 2 пульта'+(/откатн/.test(label)?', зубчатая рейка 4 м':'')]);
  specs.push(['Гарантия','По договору']);
  return {id:1001+i,cat,label,name,w,h,col,c,price,old,flag,auto,kind,specs};
});
const byId=id=>PRODUCTS.find(p=>p.id===+id);
const rub=n=>(Math.round(n)).toLocaleString('ru-RU')+' ₽';
const esc=s=>String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));

/* ---------- картинки товаров ---------- */
function img(p,big){
  // технический чертёж изделия: фасад в цвете RAL, тонкие линии, размерные линии и подпись цвета
  const fill=p.c?p.c[1]:'none',dk=p.c?p.c[2]:'currentColor';
  const sw=big?1.1:0.8, fs=big?6.5:7;
  const T=(x,y,t,a='middle',r=0)=>`<text x="${x}" y="${y}" font-family="IBM Plex Mono,monospace" font-size="${fs}" fill="currentColor" text-anchor="${a}"${r?` transform="rotate(${r} ${x} ${y})"`:''}>${t}</text>`;
  const dimH=(x1,x2,y,t)=>`<g stroke="currentColor" stroke-width=".5" opacity=".75"><path d="M${x1} ${y}H${x2}M${x1} ${y-3}v6M${x2} ${y-3}v6"/></g>${T((x1+x2)/2,y-3,t)}`;
  const dimV=(y1,y2,x,t)=>`<g stroke="currentColor" stroke-width=".5" opacity=".75"><path d="M${x} ${y1}V${y2}M${x-3} ${y1}h6M${x-3} ${y2}h6"/></g>${T(x-4,(y1+y2)/2,t,'middle',-90)}`;
  const chip=()=>p.c?`<rect x="10" y="3" width="20" height="8" fill="${p.c[1]}" stroke="currentColor" stroke-width=".4"/>${T(33,9.6,p.col==='wood'?'дуб':'RAL '+p.col,'start')}`:'';
  const ground=(y,x1=8,x2=152)=>`<path d="M${x1} ${y}H${x2}" stroke="currentColor" stroke-width="${sw}"/><path d="${Array.from({length:Math.floor((x2-x1)/6)},(_,i)=>`M${x1+i*6+4} ${y}l-4 4`).join('')}" stroke="currentColor" stroke-width=".4" opacity=".6"/>`;
  const st=`stroke="currentColor" stroke-width="${sw}"`;
  const hl=(x,y,w,n,step,o=.35)=>`<path d="${Array.from({length:n},(_,i)=>`M${x} ${y+i*step}h${w}`).join('')}" stroke="${dk}" stroke-width=".6" opacity="${o}"/>`;
  const dims=(x1,x2,y1,y2)=>p.w?dimH(x1,x2,y2+10,p.w)+dimV(y1,y2,x1-8,p.h):'';
  switch(p.kind){
  case 'garage':{const x=34,y=22,w=96,h=78;return `<svg viewBox="0 0 160 130">${chip()}<path d="M${x-4} ${y-4}h${w+8}v${h+4}M${x-4} ${y-4}v${h+4}" fill="none" ${st}/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${st}/>${[1,2,3].map(i=>`<path d="M${x} ${y+i*h/4}h${w}" ${st}/>`).join('')}${hl(x,y+h/8,w,4,h/4)}${p.label.includes('калитк')?`<rect x="${x+58}" y="${y+18}" width="24" height="${h-18}" fill="none" ${st}/>`:''}<rect x="${x+w/2-6}" y="${y+h-7}" width="12" height="2" fill="currentColor"/>${p.auto?`<rect x="${x+w/2-10}" y="${y-12}" width="20" height="6" fill="none" ${st}/>`:''}${ground(y+h)}${dims(x,x+w,y,y+h)}</svg>`;}
  case 'sliding':{const x=34,y=36,w=104,h=54;return `<svg viewBox="0 0 160 130">${chip()}<rect x="${x-10}" y="${y-8}" width="7" height="${h+8}" fill="none" ${st}/><rect x="${x+w+3}" y="${y-8}" width="7" height="${h+8}" fill="none" ${st}/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${st}/>${hl(x,y+6,w,8,6,.45)}<path d="M${x-30} ${y+h}L${x} ${y+h-16}" ${st} opacity=".6"/><path d="M${x-30} ${y+h}H${x}" ${st} opacity=".6"/><g fill="none" ${st}><rect x="${x+8}" y="${y+h+1}" width="10" height="5"/><rect x="${x+30}" y="${y+h+1}" width="10" height="5"/></g>${p.auto?`<rect x="${x+w-14}" y="${y+h-2}" width="12" height="8" fill="none" ${st}/>`:''}${ground(y+h+6)}${p.w?dimH(x,x+w,y+h+16,p.w)+dimV(y,y+h,x-16,p.h):''}</svg>`;}
  case 'swing':{const x=32,y=34,w=104,h=60;return `<svg viewBox="0 0 160 130">${chip()}<rect x="${x-8}" y="${y-8}" width="7" height="${h+8}" fill="none" ${st}/><rect x="${x+w+1}" y="${y-8}" width="7" height="${h+8}" fill="none" ${st}/><rect x="${x}" y="${y}" width="${w/2-1}" height="${h}" fill="${fill}" ${st}/><rect x="${x+w/2+1}" y="${y}" width="${w/2-1}" height="${h}" fill="${fill}" ${st}/><path d="${Array.from({length:9},(_,i)=>`M${x+5+i*11} ${y}v${h}`).join('')}" stroke="${dk}" stroke-width=".6" opacity=".45"/>${p.auto?`<path d="M${x+3} ${y+h-14}l20 -4M${x+w-3} ${y+h-14}l-20 -4" ${st}/>`:''}${ground(y+h)}${dims(x,x+w,y,y+h)}</svg>`;}
  case 'industrial':{const x=30,y=24,w=104,h=80;return `<svg viewBox="0 0 160 130">${chip()}<path d="M${x-4} ${y-4}h${w+8}v${h+4}M${x-4} ${y-4}v${h+4}" fill="none" ${st}/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${st}/>${[1,2,3,4].map(i=>`<path d="M${x} ${y+i*h/5}h${w}" ${st}/>`).join('')}${hl(x,y+h/10,w,5,h/5)}${p.label.includes('окн')?[0,1,2,3].map(i=>`<rect x="${x+8+i*24}" y="${y+5}" width="18" height="8" fill="#BFD0DC" ${st}/>`).join(''):''}${ground(y+h)}${dims(x,x+w,y,y+h)}</svg>`;}
  case 'roller':{const x=36,y=26,w=92,h=72;return `<svg viewBox="0 0 160 130">${chip()}<rect x="${x-3}" y="${y-12}" width="${w+6}" height="12" fill="none" ${st}/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${st}/>${hl(x,y+4,w,17,4,.55)}<path d="M${x-3} ${y}v${h}M${x+w+3} ${y}v${h}" ${st}/>${ground(y+h)}${dims(x,x+w,y-12,y+h)}</svg>`;}
  case 'barrier':{const long=p.label.includes('6 м'),L=long?118:96;return `<svg viewBox="0 0 160 130"><rect x="14" y="52" width="16" height="44" fill="none" ${st}/><rect x="30" y="56" width="${L}" height="6" fill="#fff" ${st}/>${Array.from({length:long?6:5},(_,i)=>`<rect x="${38+i*18}" y="56" width="9" height="6" fill="#C62828"/>`).join('')}${ground(96)}${dimH(30,30+L,108,long?'6000':'4000')}</svg>`;}
  case 'd-slide':return `<svg viewBox="0 0 160 130"><rect x="46" y="28" width="68" height="60" rx="4" fill="none" ${st}/><path d="M46 44h68" ${st}/><circle cx="80" cy="70" r="9" fill="none" ${st}/><path d="M24 96h112" ${st}/><path d="${Array.from({length:28},(_,i)=>`M${24+i*4} 96v4`).join('')}" stroke="currentColor" stroke-width=".6"/>${T(80,116,'зубчатая рейка')}</svg>`;
  case 'd-garage':return `<svg viewBox="0 0 160 130"><path d="M14 44h96" ${st}/><path d="M14 48h96" ${st} opacity=".5"/><rect x="104" y="34" width="42" height="26" rx="3" fill="none" ${st}/><path d="M60 48v28" ${st}/><rect x="22" y="76" width="70" height="30" fill="none" ${st}/><path d="M22 86h70M22 96h70" stroke="currentColor" stroke-width=".5"/>${T(57,120,'шина + привод')}</svg>`;
  case 'd-swing':return `<svg viewBox="0 0 160 130"><g transform="rotate(-10 80 50)"><rect x="24" y="40" width="84" height="16" rx="8" fill="none" ${st}/><path d="M108 48h28" ${st}/><circle cx="136" cy="48" r="3" fill="none" ${st}/></g><g transform="rotate(-10 80 90)"><rect x="24" y="80" width="84" height="16" rx="8" fill="none" ${st}/><path d="M108 88h28" ${st}/><circle cx="136" cy="88" r="3" fill="none" ${st}/></g>${T(80,122,'2 линейных привода')}</svg>`;
  case 'p-remote':return `<svg viewBox="0 0 160 130"><rect x="60" y="16" width="40" height="96" rx="16" fill="none" ${st}/><circle cx="72" cy="48" r="6" fill="none" ${st}/><circle cx="88" cy="48" r="6" fill="none" ${st}/><circle cx="72" cy="66" r="6" fill="none" ${st}/><circle cx="88" cy="66" r="6" fill="none" ${st}/><circle cx="80" cy="28" r="1.8" fill="currentColor"/></svg>`;
  case 'p-photo':return `<svg viewBox="0 0 160 130"><rect x="20" y="36" width="24" height="52" rx="3" fill="none" ${st}/><rect x="116" y="36" width="24" height="52" rx="3" fill="none" ${st}/><circle cx="32" cy="52" r="6" fill="none" ${st}/><circle cx="128" cy="52" r="6" fill="none" ${st}/><path d="M40 52h80" stroke="#C62828" stroke-width=".8" stroke-dasharray="4 3"/>${T(80,112,'ИК-луч')}</svg>`;
  case 'p-lamp':return `<svg viewBox="0 0 160 130"><rect x="54" y="88" width="52" height="16" rx="2" fill="none" ${st}/><path d="M60 88V60a20 20 0 0140 0v28z" fill="none" ${st}/><path d="M60 72h40" stroke="currentColor" stroke-width=".5"/></svg>`;
  default:return `<svg viewBox="0 0 160 130"><rect x="46" y="30" width="68" height="64" rx="4" fill="none" ${st}/><rect x="56" y="40" width="48" height="22" fill="none" ${st}/><path d="M104 30V12" ${st}/><circle cx="62" cy="80" r="3" fill="none" ${st}/><circle cx="80" cy="80" r="3" fill="none" ${st}/><circle cx="98" cy="80" r="3" fill="none" ${st}/>${T(80,114,'GSM')}</svg>`;
  }
}

/* ---------- состояние ---------- */
const S={cart:{},fav:[],cmp:[],city:'Казань',sort:'pop',q:'',tab:'day'};
try {
  const d=JSON.parse(localStorage.getItem('vorota-shop')||'{}');
  if(d && typeof d==='object'){
    if(CITIES.includes(d.city)) S.city=d.city;
    for(const key of ['fav','cmp']) if(Array.isArray(d[key])) S[key]=[...new Set(d[key].filter(id=>Number.isInteger(id)&&byId(id)))];
    if(d.cart && typeof d.cart==='object' && !Array.isArray(d.cart)){
      S.cart=Object.fromEntries(Object.entries(d.cart).filter(([id,q])=>/^\d+$/.test(id)&&byId(id)&&Number.isInteger(q)&&q>0&&q<=999));
    }
  }
}catch(e){}
const save=()=>{try{localStorage.setItem('vorota-shop',JSON.stringify({cart:S.cart,fav:S.fav,cmp:S.cmp,city:S.city}))}catch(e){}};
const cartCount=()=>Object.values(S.cart).reduce((a,b)=>a+b,0);
const cartTotal=()=>Object.entries(S.cart).reduce((a,[id,q])=>a+(byId(id)?byId(id).price*q:0),0);
function counters(){
  const set=(id,n)=>{const e=document.getElementById(id);e.textContent=n;e.dataset.n=n;};
  set('cartN',cartCount());set('favN',S.fav.length);set('cmpN',S.cmp.length);
  document.getElementById('cartSum').textContent=rub(cartTotal());
  document.getElementById('cityName').textContent=S.city;
}

/* ---------- компоненты ---------- */
const FLAG={hit:'<span class="flag hit">Хит</span>',day:'<span class="flag day">Товар дня</span>'};
const heart='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg>';
const bars='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 20V10M12 20V4M18 20v-7"/></svg>';
function card(p){
  const inCart=S.cart[p.id];
  const fl=(p.flag==='sale'?`<span class="flag sale">−${Math.round((1-p.price/p.old)*100)}%</span>`:FLAG[p.flag]||'');
  return `<article class="pcard">
   <div class="pic"><a href="#item-${p.id}" aria-label="${esc(p.name)}">${img(p)}</a><div class="flags">${fl}</div>
    <div class="p-acts"><button class="p-act ${S.fav.includes(p.id)?'on':''}" type="button" data-fav="${p.id}" aria-pressed="${S.fav.includes(p.id)}" aria-label="В закладки">${heart}</button><button class="p-act cmp ${S.cmp.includes(p.id)?'on':''}" type="button" data-cmp="${p.id}" aria-pressed="${S.cmp.includes(p.id)}" aria-label="К сравнению">${bars}</button></div></div>
   <div class="pbody"><span class="art">Артикул: ${p.id}</span><a class="pname" href="#item-${p.id}">${esc(p.name)}</a>
    <div class="pfoot"><div class="price">${p.old?`<span class="old">${rub(p.old)}</span>`:''}${rub(p.price)}</div>
    <button class="btn btn-sm ${inCart?'btn-main buy in':'btn-main buy'}" type="button" data-buy="${p.id}">${inCart?'В корзине':'Купить'}</button></div></div>
  </article>`;
}
const crumbs=(...c)=>`<div class="wrap"><nav class="crumbs" aria-label="Навигация"><a href="#home">Главная</a>${c.map(x=>Array.isArray(x)?`<span><a href="#${x[1]}">${x[0]}</a></span>`:`<span>${x}</span>`).join('')}</nav></div>`;
const head=(t,sub)=>`<div class="wrap page-title"><h1>${t}</h1>${sub?`<p class="muted" style="margin-top:10px;max-width:70ch">${sub}</p>`:''}</div>`;
const leadForm=(title='Вызовите замерщика бесплатно',id='lf')=>`<form class="form lead-form" aria-label="${title}">
  <h3>${title}</h3>
  <label>Имя<input id="${id}n" name="name" required placeholder="Как к вам обращаться"></label>
  <label>Телефон<input id="${id}p" name="phone" type="tel" required placeholder="+7 ___ ___-__-__"></label>
  <label>Город<select id="${id}c" name="city">${cityOptions()}</select></label>
  <button class="btn btn-main" type="submit">Отправить заявку</button>

  <div class="ok-msg" role="status" aria-live="polite" hidden></div>
</form>`;
const catImg=id=>img(PRODUCTS.find(p=>p.cat===id));

const gateViews = new Map();
const gateOptions = new WeakMap();
const motionMedia = matchMedia('(prefers-reduced-motion: reduce)');
let gateModule, webglAvailable;
function accepts3d() {
  return !motionMedia.matches && !navigator.connection?.saveData && !(navigator.deviceMemory < 2);
}
function allows3d() {
  if (!accepts3d()) return false;
  if (webglAvailable === undefined) {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    webglAvailable = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return webglAvailable;
}
async function loadGate(host) {
  if (!host.isConnected || host.dataset.loading || gateViews.has(host) || !allows3d()) return;
  gateObserver?.unobserve(host);
  host.dataset.loading = 'true';
  host.setAttribute('aria-busy', 'true');
  try {
    gateModule ||= import('/static/gate3d.js');
    const module = await gateModule;
    if (host.isConnected && allows3d() && (!host.matches('.hero-film') || heroCanLoad(host))) gateViews.set(host, module.createGate(host, gateOptions.get(host)));
  } catch {
    host.dataset.fallback = 'true';
    if(host.matches('.hero-film')){host.dataset.glbFailed='true';updateHeroVideo();}
  } finally {
    delete host.dataset.loading;
    if(!gateViews.has(host))host.removeAttribute('aria-busy');
  }
}
const gateObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
  for (const {isIntersecting,target} of entries) {
    if (!target.isConnected) gateObserver.unobserve(target);
    else if (isIntersecting) loadGate(target);
  }
}, { threshold: 0.05 }) : null;
function watchGate(host, options) {
  gateOptions.set(host, options);
  const view = gateViews.get(host);
  if (view) view.update(options);
  else gateObserver?.observe(host);
}
function cleanGates() {
  for (const [host, view] of gateViews) if (!host.isConnected) { view.dispose(); gateViews.delete(host); }
}
function gateSettings(p) {
  return { type: p.cat === 'industrial' ? 'garage' : p.cat, width: p.w, height: p.h, color: p.c[1], automation: !!p.auto };
}
function gateMarkup(p) {
  return `<div class="gate-preview" role="group" aria-label="Предпросмотр ворот"><div class="gate-fallback">${img(p, true)}</div><span class="gate-loading" aria-hidden="true">Готовим 3D-модель</span></div>`;
}
motionMedia.addEventListener('change', () => {
  if (motionMedia.matches) {
    gateViews.forEach(view => view.dispose()); gateViews.clear();
  } else document.querySelectorAll('#app .gate-preview').forEach(host => gateObserver?.observe(host));
});

/* ---------- страницы ---------- */
const V={};
const CONFIG_TYPES = {
  garage: { label: 'Гаражные секционные', category: 'Гаражные ворота', width: [2000, 6000], height: [1800, 3500] },
  sliding: { label: 'Откатные', category: 'Откатные ворота', width: [2500, 6500], height: [1500, 2500] },
  swing: { label: 'Распашные', category: 'Распашные ворота', width: [2500, 6000], height: [1500, 2500] },
};
const configuration = { type: 'garage', width: 3000, height: 2200, color: '7016', automation: true };
function normalizedOpeningSize(value) {
  const dimensions = value.replace(/\s/g, '').replace(/,/g, '.').match(/^(\d+(?:\.\d+)?)[xх×*](\d+(?:\.\d+)?)$/i);
  return dimensions ? dimensions.slice(1).map(Number).join('×') : null;
}
const median = values => { if (!values.length) return 0; const sorted = [...values].sort((a, b) => a - b); return sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2; };
function configEstimate(config) {
  const rows = RAW.filter(row => row[0] === config.type);
  const rate = median(rows.filter(row => !row[8]).map(row => row[5] / (row[2] * row[3] / 1e6)));
  const surcharge = median(rows.filter(row => row[8]).map(row => Math.max(0, row[5] - rate * row[2] * row[3] / 1e6)));
  // Area × median non-automated catalog price/m² + median automated-model premium above that rate.
  return Math.round((rate * config.width * config.height / 1e6 + (config.automation ? surcharge : 0)) / 100) * 100;
}
function configProduct() {
  const sample = PRODUCTS.find(p => p.cat === configuration.type);
  return { ...sample, w: configuration.width, h: configuration.height, c: COL[configuration.color], col: configuration.color, auto: configuration.automation };
}
function configSummary() {
  return `${CONFIG_TYPES[configuration.type].label}, ${configuration.width}×${configuration.height} мм, ${COL[configuration.color][3]}, автоматика: ${configuration.automation ? 'да' : 'нет'}, ориентировочно от ${rub(configEstimate(configuration))}`;
}
V.config = () => crumbs('Конфигуратор') + head('Ваши ворота. В каждой детали.', 'Выберите конструкцию, размер и цвет. Посмотрите, как ворота будут открываться, и получите ориентир по стоимости.') + `
<section class="wrap configurator">
  <div class="config-visual"><div id="configPreview">${gateMarkup(configProduct())}</div><p class="preview-hint">Перетаскивайте модель или используйте стрелки · при недоступности 3D показан чертёж</p><p id="configDescription">${esc(configSummary())}</p></div>
  <div class="config-panel">
    <form id="configControls" class="form" aria-label="Настройка ворот">
      <label>Конструкция<select name="type">${Object.entries(CONFIG_TYPES).map(([id, type]) => `<option value="${id}" ${configuration.type === id ? 'selected' : ''}>${type.label}</option>`).join('')}</select></label>
      <div class="config-dimensions">${['width', 'height'].map(key => `<label>${key === 'width' ? 'Ширина' : 'Высота'}, мм<input type="number" name="${key}" min="${CONFIG_TYPES[configuration.type][key][0]}" max="${CONFIG_TYPES[configuration.type][key][1]}" step="100" value="${configuration[key]}" required><small data-bound="${key}">${CONFIG_TYPES[configuration.type][key].join('–')} мм</small></label>`).join('')}</div>
      <fieldset class="config-colors"><legend>Цвет покрытия</legend>${Object.entries(COL).map(([id, color]) => `<label class="swatch"><input type="radio" name="color" value="${id}" ${configuration.color === id ? 'checked' : ''}><span style="--swatch:${color[1]}" aria-hidden="true"></span><b>${id === 'wood' ? 'Дуб' : 'RAL ' + id}</b></label>`).join('')}</fieldset>
      <label class="chk"><input type="checkbox" name="automation" ${configuration.automation ? 'checked' : ''}> Автоматика</label>
    </form>
    <div class="config-price"><span class="eyebrow">Предварительная стоимость</span><p id="configPrice" aria-live="polite">ориентировочно от ${rub(configEstimate(configuration))}</p><p class="fine">Площадь × медианная цена за м² из каталога, плюс доплата за автоматику. Не оферта: точная цена после замера.</p><button class="btn btn-main" type="button" data-config-lead>Получить точный расчёт</button></div>
  </div>
</section>`;
function refreshConfig() {
  const root = document.getElementById('configPreview');
  if (!root) return;
  const p = configProduct(), host = root.querySelector('.gate-preview');
  host.querySelector('.gate-fallback').innerHTML = img(p, true);
  watchGate(host, { ...gateSettings(p), color: p.c[1] });
  document.getElementById('configPrice').textContent = `ориентировочно от ${rub(configEstimate(configuration))}`;
  document.getElementById('configDescription').textContent = configSummary();
}
document.addEventListener('input', event => {
  const form = event.target.closest('#configControls');
  if (!form) return;
  configuration.type = form.elements.type.value;
  configuration.color = form.elements.color.value;
  configuration.automation = form.elements.automation.checked;
  for (const key of ['width', 'height']) {
    const input = form.elements[key], bounds = CONFIG_TYPES[configuration.type][key];
    input.min = bounds[0]; input.max = bounds[1];
    configuration[key] = Math.min(bounds[1], Math.max(bounds[0], Number(input.value) || configuration[key]));
    form.querySelector(`[data-bound="${key}"]`).textContent = bounds.join('–') + ' мм';
    if (event.target.name === 'type') input.value = configuration[key];
  }
  refreshConfig();
});
document.addEventListener('change', event => {
  if (event.target.matches('#configControls input[type=number]')) event.target.value = configuration[event.target.name];
});
document.addEventListener('submit', event => { if (event.target.id === 'configControls') event.preventDefault(); });
V.home=()=>{
  const tabs={day:'Товар дня',sale:'Акции',hit:'Хиты продаж'};
  return `
<section class="catalog-stats wrap" aria-label="Каталог в цифрах"><div><strong data-count="${CATS.length}">${CATS.length}</strong><span>категорий для вашего проекта</span></div><div><strong data-count="${PRODUCTS.length}">${PRODUCTS.length}</strong><span>моделей в каталоге</span></div><div><strong data-count="${Object.keys(COL).length}">${Object.keys(COL).length}</strong><span>вариантов покрытия</span></div></section>
<section class="band"><div class="wrap">
  <div class="sec-head"><div><div class="eyebrow">Каталог</div><h2 style="margin-top:6px">Ворота и автоматика</h2></div><a class="link" href="#catalog">Весь каталог →</a></div>
  <div class="tiles">${CATS.map(c=>`<a class="tile" href="#cat-${c.id}"><div class="pic">${catImg(c.id)}</div><div><b>${c.name}</b><small>${c.sub} · ${PRODUCTS.filter(p=>p.cat===c.id).length} товаров</small></div></a>`).join('')}</div>
</div></section>

<section class="band" style="padding-top:0"><div class="wrap">
  <div class="sec-head"><div class="tabs" role="tablist">${Object.entries(tabs).map(([k,v])=>`<button type="button" role="tab" data-tab="${k}" class="${S.tab===k?'on':''}" aria-selected="${S.tab===k}">${v}</button>`).join('')}</div><a class="link" href="#sales">Все акции →</a></div>
  <div class="grid" id="tabGrid">${PRODUCTS.filter(p=>p.flag===S.tab).map(card).join('')}</div>
</div></section>

<section class="band dark-band"><div class="wrap split">
  <div><div class="eyebrow" style="color:var(--accent)">О компании</div><h2 style="margin-top:6px">${BRAND}: ворота и автоматика</h2>
   <p class="muted" style="margin-top:14px;max-width:56ch">Продаём, устанавливаем и обслуживаем гаражные, откатные, распашные и промышленные ворота. Работаем с частными клиентами и строительными компаниями в Татарстане, Москве и крупных городах России.</p>
   <div class="cta-row"><a class="btn btn-main" href="#about">Подробнее о компании</a><a class="btn btn-ghost" href="#production">Производство</a></div></div>
  <div class="cards3" style="grid-template-columns:1fr 1fr">
   <div class="box" style="background:transparent;border-color:rgba(255,255,255,.16)"><b style="font-family:var(--f-display);font-size:17px">Под ключ</b><p style="color:inherit;opacity:.7">Замер, ворота, автоматика и монтаж в одном договоре</p></div>
   <div class="box" style="background:transparent;border-color:rgba(255,255,255,.16)"><b style="font-family:var(--f-display);font-size:17px">Любой цвет</b><p style="color:inherit;opacity:.7">Стандартные цвета и палитра RAL под заказ</p></div>
   <div class="box" style="background:transparent;border-color:rgba(255,255,255,.16)"><b style="font-family:var(--f-display);font-size:17px">Татарстан и Россия</b><p style="color:inherit;opacity:.7">Казань, Москва и крупные города России</p></div>
   <div class="box" style="background:transparent;border-color:rgba(255,255,255,.16)"><b style="font-family:var(--f-display);font-size:17px">Сервис</b><p style="color:inherit;opacity:.7">Ремонт и обслуживание после установки</p></div>
  </div>
</div></section>

<section class="band"><div class="wrap">
  <div class="sec-head"><div><div class="eyebrow">Почему мы</div><h2 style="margin-top:6px">Преимущества</h2></div></div>
  <div class="cards4">
   <div class="pro"><h3>Бесплатный замер</h3><p>Замерщик приезжает, показывает образцы и считает цену на месте.</p></div>
   <div class="pro"><h3>Фиксированная цена</h3><p>Стоимость ворот, автоматики и монтажа фиксируем в договоре.</p></div>
   <div class="pro"><h3>Монтаж своей бригадой</h3><p>Устанавливаем и настраиваем автоматику, учим пользоваться пультами.</p></div>
   <div class="pro"><h3>Гарантия и сервис</h3><p>Гарантия по договору и обслуживание после её окончания.</p></div>
  </div>
</div></section>

<section class="band" style="padding-top:0"><div class="wrap">
  <div class="sec-head"><div><div class="eyebrow">Услуги</div><h2 style="margin-top:6px">Ремонт и обслуживание</h2></div><a class="link" href="#services">Все услуги →</a></div>
  <div class="cards4">${SERVICES.map(s=>`<div class="box"><h3>${s[0]}</h3><p>${s[1]}</p><span class="price" style="font-size:18px;margin-top:6px">${s[2]}</span></div>`).join('')}</div>
</div></section>

<section class="band" style="padding-top:0"><div class="wrap">
  <div class="sec-head"><div><div class="eyebrow">Вопрос-ответ</div><h2 style="margin-top:6px">Частые вопросы</h2></div><a class="link" href="#faq">Все вопросы →</a></div>
  <div class="faq">${FAQ.slice(0,4).map(f=>`<details><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join('')}</div>
</div></section>

<section class="band" style="background:var(--surface);border-top:1px solid var(--line)"><div class="wrap split">
  <div><div class="eyebrow">Заявка</div><h2 style="margin-top:6px">Вызовите замерщика бесплатно</h2><p class="muted" style="margin-top:12px;max-width:46ch">Оставьте номер, и мы перезвоним, уточним задачу и договоримся о времени выезда.</p></div>
  ${leadForm('Заявка на замер','hl')}
</div></section>`;};

V.catalog=(cat)=>{
  let list=cat==='search'?PRODUCTS.filter(p=>p.name.toLowerCase().includes(S.q.toLowerCase())):cat?PRODUCTS.filter(p=>p.cat===cat):PRODUCTS;
  if(S.sort==='asc')list=[...list].sort((a,b)=>a.price-b.price);
  if(S.sort==='desc')list=[...list].sort((a,b)=>b.price-a.price);
  const c=CATS.find(x=>x.id===cat);
  const title=cat==='search'?`Поиск: «${esc(S.q)}»`:c?c.name:'Каталог';
  return crumbs(...(c||cat==='search'?[['Каталог','catalog'],title]:['Каталог']))+head(title)+`<div class="wrap config-entry"><a class="btn btn-dark" href="#config">Собрать ворота в 3D <span aria-hidden="true">↗</span></a></div>
<div class="wrap cat-layout">
  <nav class="side" aria-label="Категории"><a href="#catalog" class="${!cat?'on':''}">Все товары<span>${PRODUCTS.length}</span></a>${CATS.map(x=>`<a href="#cat-${x.id}" class="${cat===x.id?'on':''}">${x.name}<span>${PRODUCTS.filter(p=>p.cat===x.id).length}</span></a>`).join('')}</nav>
  <div style="min-width:0">
    <div class="toolbar"><span class="muted">${list.length} товаров</span>
     <label style="font-size:14px">Сортировка: <select id="sort"><option value="pop" ${S.sort==='pop'?'selected':''}>по популярности</option><option value="asc" ${S.sort==='asc'?'selected':''}>сначала дешевле</option><option value="desc" ${S.sort==='desc'?'selected':''}>сначала дороже</option></select></label></div>
    ${list.length?`<div class="grid">${list.map(card).join('')}</div>`:`<div class="empty"><b>Ничего не нашлось</b><span class="muted">Попробуйте другой запрос или посмотрите весь каталог.</span><a class="btn btn-main" href="#catalog">Весь каталог</a></div>`}
  </div>
</div>`;};

V.item=(id)=>{
  const p=byId(id); if(!p)return V.catalog();
  const c=CATS.find(x=>x.id===p.cat);
  const rel=PRODUCTS.filter(x=>(p.cat==='parts'||p.cat==='auto')?x.cat===p.cat&&x.id!==p.id:x.cat==='parts').slice(0,4);
  const fl=(p.flag==='sale'?`<span class="flag sale">−${Math.round((1-p.price/p.old)*100)}%</span>`:FLAG[p.flag]||'');
  return crumbs(['Каталог','catalog'],[c.name,'cat-'+c.id],p.label)+`
<div class="wrap item">
  <div class="pic">${img(p)}<div class="flags">${fl}</div></div>
  <div class="item-info">
    <span class="art">Артикул: ${p.id}</span>
    <h1 style="font-size:clamp(24px,3vw,34px)">${esc(p.name)}</h1>
    <div class="item-buy">
      <div class="price">${p.old?`<span class="old">${rub(p.old)}</span>`:''}${rub(p.price)}</div>
      <div class="item-btns">
        <button class="btn ${S.cart[p.id]?'btn-main buy in':'btn-main buy'}" type="button" data-buy="${p.id}">${S.cart[p.id]?'В корзине':'Купить'}</button>
        <button class="btn btn-ghost" type="button" data-modal="call">Консультация</button>
        <button class="p-act ${S.fav.includes(p.id)?'on':''}" type="button" data-fav="${p.id}" aria-pressed="${S.fav.includes(p.id)}" aria-label="В закладки" style="width:46px;height:46px">${heart}</button>
        <button class="p-act cmp ${S.cmp.includes(p.id)?'on':''}" type="button" data-cmp="${p.id}" aria-pressed="${S.cmp.includes(p.id)}" aria-label="К сравнению" style="width:46px;height:46px">${bars}</button>
      </div>
      <div class="perks"><div>Бесплатный замер</div><div>Доставка по России</div><div>Монтаж под ключ</div><div>Гарантия по договору</div></div>
    </div>
    <div><h3 style="margin-bottom:6px">Характеристики</h3><table class="specs"><tbody>${p.specs.map(s=>`<tr><th>${s[0]}</th><td>${s[1]}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted" style="font-size:13px">Цена указана за стандартную комплектацию без монтажа. Точную стоимость под ваш проём назовёт замерщик.</p>
  </div>
</div>
<section class="band" style="padding-top:8px"><div class="wrap"><div class="sec-head"><h2>С этим товаром покупают</h2></div><div class="grid">${rel.map(card).join('')}</div></div></section>`;};

V.cart=()=>{
  const items=Object.entries(S.cart).map(([id,q])=>[byId(id),q]).filter(x=>x[0]);
  if(!items.length)return crumbs('Корзина')+head('Корзина')+`<div class="wrap" style="padding-bottom:64px"><div class="empty"><b>В корзине пока пусто</b><span class="muted">Добавьте ворота или автоматику из каталога.</span><a class="btn btn-main" href="#catalog">Перейти в каталог</a></div></div>`;
  return crumbs('Корзина')+head('Корзина')+`
<div class="wrap cart">
  <div class="cart-list">${items.map(([p,q])=>`<div class="crow"><div class="pic">${img(p)}</div><a class="pname" href="#item-${p.id}">${esc(p.name)}<span class="art" style="display:block;margin-top:4px">Артикул: ${p.id} · ${rub(p.price)} / шт</span></a>
    <div class="qty"><button type="button" data-qty="${p.id}" data-d="-1" aria-label="Меньше">−</button><span>${q}</span><button type="button" data-qty="${p.id}" data-d="1" aria-label="Больше">+</button></div>
    <b class="lsum price" style="font-size:18px">${rub(p.price*q)}</b><button class="del" type="button" data-del="${p.id}" aria-label="Удалить">×</button></div>`).join('')}
    <form class="form lead-form" style="margin-top:14px" aria-label="Оформление заказа">
      <h2>Оформление заказа</h2>
      <div class="split" style="gap:14px;align-items:start"><label>Имя<input id="on" name="name" required></label><label>Телефон<input id="op" name="phone" type="tel" required></label></div>
      <label>Город<select id="oc" name="city">${cityOptions()}</select></label>
      <label class="chk"><input type="checkbox" id="om" name="installation" checked> Нужен замер и монтаж</label>
      <label>Комментарий<textarea id="ot" name="comment" rows="3" placeholder="Адрес, удобное время для звонка"></textarea></label>
      <button class="btn btn-main" type="submit">Оформить заказ</button>
      <p class="fine">Менеджер перезвонит, уточнит размеры и подтвердит итоговую стоимость.</p>
      <div class="ok-msg" role="status" aria-live="polite" hidden></div>
    </form>
  </div>
  <aside class="summary"><span class="eyebrow" style="color:inherit;opacity:.65">Итого</span><div class="price">${rub(cartTotal())}</div>
    <div class="row"><span>Товаров</span><span>${cartCount()} шт</span></div><div class="row"><span>Замер</span><span>бесплатно</span></div><div class="row"><span>Монтаж</span><span>по итогам замера</span></div>
    <small>Цены носят информационный характер и не являются публичной офертой.</small></aside>
</div>`;};

V.fav=()=>{const l=S.fav.map(byId).filter(Boolean);return crumbs('Закладки')+head('Закладки')+`<div class="wrap" style="padding-bottom:64px">${l.length?`<div class="grid">${l.map(card).join('')}</div>`:`<div class="empty"><b>Закладок пока нет</b><span class="muted">Нажмите на сердечко у товара, чтобы сохранить его здесь.</span><a class="btn btn-main" href="#catalog">В каталог</a></div>`}</div>`;};
V.compare=()=>{const l=S.cmp.map(byId).filter(Boolean);
  if(!l.length)return crumbs('Сравнение')+head('Сравнение')+`<div class="wrap" style="padding-bottom:64px"><div class="empty"><b>Нет товаров для сравнения</b><span class="muted">Нажмите на значок графика у товара, чтобы добавить его к сравнению.</span><a class="btn btn-main" href="#catalog">В каталог</a></div></div>`;
  const keys=[...new Set(l.flatMap(p=>p.specs.map(s=>s[0])))];
  return crumbs('Сравнение')+head('Сравнение')+`<div class="wrap cmp-wrap"><table class="cmp-t"><tbody>
   <tr><td></td>${l.map(p=>`<th scope="col"><div class="pic" style="aspect-ratio:4/3;border-radius:4px">${img(p)}</div><a class="pname" href="#item-${p.id}" style="display:block;margin-top:8px">${esc(p.name)}</a><button class="link" type="button" data-cmp="${p.id}" style="font-size:13px;margin-top:6px">Убрать</button></th>`).join('')}</tr>
   <tr><th scope="row">Цена</th>${l.map(p=>`<td class="price" style="font-size:20px">${rub(p.price)}</td>`).join('')}</tr>
   ${keys.map(k=>`<tr><th scope="row">${k}</th>${l.map(p=>`<td>${(p.specs.find(s=>s[0]===k)||[,'—'])[1]}</td>`).join('')}</tr>`).join('')}
   <tr><td></td>${l.map(p=>`<td><button class="btn btn-main btn-sm buy ${S.cart[p.id]?'in':''}" type="button" data-buy="${p.id}">${S.cart[p.id]?'В корзине':'Купить'}</button></td>`).join('')}</tr>
  </tbody></table></div>`;};
V.sales=()=>crumbs(['Клиентам','delivery'],'Акции')+head('Акции','Товары со скидкой. Количество ограничено, актуальность уточняйте у менеджера.')+`<div class="wrap" style="padding-bottom:64px"><div class="grid">${PRODUCTS.filter(p=>p.old).map(card).join('')}</div></div>`;

V.about=()=>crumbs(['Компания','about'],'О компании')+`
<section class="dark-band"><div class="wrap split" style="padding-block:48px">
  <div><div class="eyebrow" style="color:var(--accent)">О компании</div><h1 style="margin-top:10px">${BRAND}</h1>
   <p class="lead-txt">Ворота и автоматика для частных домов, гаражей и предприятий.</p></div>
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
  <div><h2 style="margin-bottom:20px">География работы</h2><p class="eyebrow" style="margin-bottom:10px">Татарстан</p><ul class="cities">${TAT.map(c=>`<li>${c}</li>`).join('')}</ul><p class="eyebrow" style="margin:20px 0 10px">Другие регионы</p><ul class="cities">${RUS.map(c=>`<li>${c}</li>`).join('')}</ul></div>
  <div class="cta-row" style="margin:0"><a class="btn btn-main" href="#production">Производство</a><a class="btn btn-ghost" href="#requisites">Реквизиты</a><a class="btn btn-ghost" href="#contacts">Контакты</a></div>
</div></section>`;

V.production=()=>crumbs(['Компания','about'],'Производство')+`
<section class="dark-band"><div class="wrap split" style="padding-block:48px">
  <div><div class="eyebrow" style="color:var(--accent)">Производство</div><h1 style="margin-top:10px">Производство</h1><p class="lead-txt">Текст о производстве появится здесь.</p></div>
  <div class="video-box"><div><div class="play" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 28 28"><path d="M9 6l14 8-14 8z" fill="#fff"/></svg></div><p style="opacity:.75;font-size:14px">Место для видео</p></div></div>
</div></section>
<div class="hazard" aria-hidden="true"></div>
<section class="band"><div class="wrap"><div class="sec-head"><h2>Фото производства</h2></div>
  <div class="gallery">${Array.from({length:6},()=>`<div class="ph">Фото</div>`).join('')}</div></div></section>`;

V.partners=()=>crumbs('Сотрудничество')+`
<section class="dark-band"><div class="wrap split" style="padding-block:48px">
  <div><div class="eyebrow" style="color:var(--accent)">Сотрудничество</div><h1 style="margin-top:10px">Ворота и автоматика <span style="color:var(--accent)">для строительных компаний</span></h1>
   <p class="lead-txt">Работаем с застройщиками, генподрядчиками и управляющими компаниями. Считаем по проекту, держим цену на весь объём и ставим ворота по графику стройки.</p>
   <div class="cta-row"><a class="btn btn-main" href="#b2b">Получить коммерческое предложение</a></div></div>
  <ul class="who"><li><b>Застройщики</b><span>коттеджные посёлки и таунхаусы</span></li><li><b>Генподрядчики</b><span>жилые комплексы, паркинги</span></li><li><b>Промышленные объекты</b><span>склады, цеха, автосервисы</span></li><li><b>Управляющие компании</b><span>шлагбаумы и ворота во дворах</span></li></ul>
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
   <div class="pro"><h3>Въездные группы</h3><p>Шлагбаумы и ворота с управлением по пульту, звонку или номеру авто.</p></div>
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
   <label>Тип объекта<select id="bt" name="object_type"><option>Коттеджный посёлок</option><option>Жилой комплекс / паркинг</option><option>Склад или производство</option><option>Двор / территория УК</option><option>Другое</option></select></label>
   <label>Примерное количество ворот<input id="bq" name="quantity" type="number" min="1" placeholder="Например, 20"></label>
   <label>Смета или проект<input id="bf" name="project_file" type="file"></label><p class="fine">Передаётся только имя файла. Сам проект можно отправить менеджеру после звонка.</p>
   <button class="btn btn-main" type="submit">Отправить заявку</button>

   <div class="ok-msg" role="status" aria-live="polite" hidden></div></form>
</div></section>`;

const SERVICES=[['Замер','Выезд замерщика, подбор комплектации и расчёт цены на месте.','бесплатно'],['Доставка','По Татарстану, в Москву и крупные города России.','по запросу'],['Монтаж','Устанавливаем ворота, подключаем и настраиваем привод.','по итогам замера'],['Сервис','Обслуживание и ремонт установленных нами ворот и приводов.','по запросу']];
V.services=()=>crumbs(['Клиентам','delivery'],'Услуги и монтаж')+head('Услуги и монтаж','Замер, доставка, монтаж и обслуживание ворот.')+`<div class="wrap" style="padding-bottom:40px"><div class="cards4">${SERVICES.map(s=>`<div class="box"><h3>${s[0]}</h3><p>${s[1]}</p><span class="price" style="font-size:18px;margin-top:6px">${s[2]}</span></div>`).join('')}</div></div>
<section class="band" style="padding-top:16px"><div class="wrap"><div class="sec-head"><h2>Как проходит установка</h2></div><ol class="steps"><li><h3>Заявка</h3><p>Звонок, сообщение или форма на сайте.</p></li><li><h3>Замер</h3><p>Снимаем размеры проёма и подбираем комплектацию.</p></li><li><h3>Договор</h3><p>Фиксируем цену, сроки и гарантию.</p></li><li><h3>Изготовление</h3><p>Готовим ворота под ваш размер и цвет.</p></li><li><h3>Монтаж</h3><p>Устанавливаем, подключаем автоматику, сдаём работу.</p></li></ol></div></section>
<section class="band" style="background:var(--surface);border-top:1px solid var(--line)"><div class="wrap split"><div><h2>Заказать услугу</h2><p class="muted" style="margin-top:12px">Опишите задачу в комментарии менеджеру при звонке.</p></div>${leadForm('Заявка на услугу','sv')}</div></section>`;

V.delivery=()=>crumbs(['Клиентам','delivery'],'Доставка и оплата')+head('Доставка и оплата')+`<div class="wrap" style="padding-bottom:64px;display:grid;gap:32px">
 <div class="cards3"><div class="box"><h3>Доставка</h3><p>Доставляем по Татарстану, в Москву и крупные города России. Стоимость зависит от адреса и объёма заказа, её назовёт менеджер.</p></div>
 <div class="box"><h3>Самовывоз</h3><p>Со склада в Казани по предварительной договорённости. Адрес уточняется.</p></div>
 <div class="box"><h3>Монтаж</h3><p>При заказе с монтажом доставка и установка выполняются одной бригадой.</p></div></div>
 <div><h2 style="margin-bottom:16px">Способы оплаты</h2><div class="cards4"><div class="box"><h3>Наличными</h3><p>При получении или монтаже.</p></div><div class="box"><h3>Картой</h3><p>Банковской картой или по QR-коду.</p></div><div class="box"><h3>По счёту</h3><p>Безналичный расчёт для юрлиц и ИП.</p></div><div class="box"><h3>По этапам</h3><p>Порядок оплаты фиксируем в договоре.</p></div></div></div>
 <p class="muted" style="font-size:13px">Условия на этой странице предварительные и будут уточнены.</p></div>`;

V.guarantee=()=>crumbs(['Клиентам','delivery'],'Гарантия')+head('Гарантия')+`<div class="wrap prose" style="padding-bottom:64px">
 <p>Гарантийный срок на ворота, автоматику и монтаж указывается в договоре.</p>
 <h2>Что входит в гарантию</h2><p>Устранение заводских дефектов полотна, фурнитуры и привода, а также недостатков монтажа.</p>
 <h2>Как обратиться</h2><p>Позвоните или оставьте заявку. Мастер приедет, проведёт диагностику и устранит неисправность.</p>
 <div class="cta-row"><button class="btn btn-main" type="button" data-modal="call">Обратиться по гарантии</button></div></div>`;

const FAQ=[
['Сколько стоят автоматические ворота с установкой?','Зависит от типа, размера и привода. Ориентир дают цены в каталоге и калькулятор, точную цену назовёт замерщик.'],
['Какие ворота выбрать для частного дома?','Для въезда на участок чаще ставят откатные: им не нужно место для распашки и они не боятся снега. Для гаража подойдут секционные, они утеплены и поднимаются под потолок.'],
['Что будет, если отключат электричество?','Привод можно разблокировать ключом и открыть ворота вручную.'],
['Можно ли управлять воротами с телефона?','Да. Устанавливаем GSM-модуль: ворота открываются звонком или через приложение.'],
['Работаете ли вы с юрлицами?','Да, работаем по безналичному расчёту и предоставляем закрывающие документы. Для строительных компаний есть отдельные условия, они описаны в разделе «Сотрудничество».']
];
V.faq=()=>crumbs(['Клиентам','delivery'],'Вопрос-ответ')+head('Вопрос-ответ')+`<div class="wrap" style="padding-bottom:64px"><div class="faq">${FAQ.map(f=>`<details><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join('')}</div></div>`;
V.reviews=()=>crumbs(['Компания','about'],'Отзывы')+head('Отзывы')+`<div class="wrap" style="padding-bottom:64px"><div class="empty"><b>Здесь будут отзывы клиентов</b><span class="muted">Раздел заполнится после первых установок.</span></div></div>`;
V.news=()=>crumbs(['Компания','about'],'Новости')+head('Новости')+`<div class="wrap" style="padding-bottom:64px"><div class="empty"><b>Новостей пока нет</b><span class="muted">Здесь будут акции, новые товары и выполненные объекты.</span></div></div>`;
V.requisites=()=>crumbs(['Компания','about'],'Реквизиты')+head('Реквизиты')+`<div class="wrap" style="padding-bottom:64px"><table class="specs" style="max-width:680px"><tbody>${[['Полное наименование','уточняется'],['ИНН','—'],['КПП','—'],['ОГРН / ОГРНИП','—'],['Юридический адрес','—'],['Банк','—'],['Р/с','—'],['К/с','—'],['БИК','—']].map(r=>`<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('')}</tbody></table></div>`;
V.contacts=()=>crumbs('Контакты')+head('Контакты')+`<div class="wrap split" style="padding-bottom:64px;align-items:start">
 <div class="cards3 contact-cards">${[['Телефон','+7 (000) 000-00-00'],['WhatsApp / Telegram','+7 (000) 000-00-00'],['Почта','info@название.рф'],['Режим работы','пн–сб 9:00–18:00'],['Адрес','г. Казань, адрес уточняется'],['Соцсети','ссылки добавим позже']].map(c=>`<div class="box"><span class="muted" style="font-size:13px">${c[0]}</span><b style="font-size:17px">${c[1]}</b></div>`).join('')}</div>
 ${leadForm('Напишите нам','ct')}</div>`;

/* заявка на расчёт стоимости */
const calcForm=(id='cf')=>`<form class="form lead-form" aria-label="Рассчитать стоимость">
  <h3>Рассчитать стоимость</h3>
  <p class="fine" style="font-size:14px">Оставьте контакты и параметры проёма. Менеджер рассчитает стоимость и перезвонит.</p>
  <div class="split" style="gap:14px;align-items:start"><label>Имя<input id="${id}n" name="name" required></label><label>Телефон<input id="${id}p" name="phone" type="tel" required placeholder="+7 ___ ___-__-__"></label></div>
  <div class="split" style="gap:14px;align-items:start"><label>Город<select id="${id}c" name="city">${cityOptions()}</select></label>
  <label>Тип ворот<select id="${id}t" name="door">${CATS.map(c=>`<option>${c.name}</option>`).join('')}<option>Пока не знаю</option></select></label></div>
  <label>Размер проёма<input id="${id}s" name="opening_size" placeholder="Ширина × высота, например 3000 × 2500"></label>
  <label>Комментарий<textarea id="${id}m" name="comment" rows="3" placeholder="Нужна ли автоматика, монтаж, удобное время для звонка"></textarea></label>
  <button class="btn btn-main" type="submit">Получить расчёт</button>

  <div class="ok-msg" role="status" aria-live="polite" hidden></div>
</form>`;
V.calc=()=>crumbs('Рассчитать стоимость')+head('Рассчитать стоимость','Оставьте заявку, и менеджер рассчитает стоимость ворот с автоматикой и монтажом.')+`<div class="wrap" style="padding-bottom:64px"><div style="max-width:720px">${calcForm('pc')}</div></div>`;

/* ---------- роутер ---------- */
const GROUP={about:'company',production:'company',reviews:'company',news:'company',requisites:'company',delivery:'clients',services:'clients',guarantee:'clients',sales:'clients',faq:'clients'};
const main = document.getElementById('main');
const app = document.getElementById('app');
function routeHeading(){
  return main.querySelector('#banner:not([hidden]) .slide.on .h1, #app h1') || main;
}
function focusHeading(heading = routeHeading(), preventScroll = false){
  heading.tabIndex = -1;
  heading.focus({preventScroll});
}
function route({navigate = false, refresh = false} = {}){
  let h='home';
  try{h=decodeURIComponent(location.hash.slice(1))||'home';}catch(e){}
  let html,key=h,cat=null;
  if(h==='home'||h==='top')html=V.home(),key='home';
  else if(h==='catalog')html=V.catalog();
  else if(h.startsWith('cat-'))cat=h.slice(4),html=V.catalog(cat);
  else if(h==='search')html=V.catalog('search');
  else if(h.startsWith('item-'))html=V.item(h.slice(5));
  else if(h==='b2b'){html=V.partners();key='partners';}
  else if(Object.prototype.hasOwnProperty.call(V,h))html=V[h]();
  else html=V.home(),key='home';
  const home=key==='home';
  document.getElementById('banner').hidden=!home;document.getElementById('bannerHz').hidden=!home;
  document.getElementById('app').innerHTML=html;
  if(!refresh){
    if(h==='b2b')document.getElementById('b2b').scrollIntoView();else window.scrollTo(0,0);
  }
  document.querySelectorAll('.tb-menu [data-link]').forEach(a=>a.classList.toggle('on',a.dataset.link===key));
  document.querySelectorAll('.tb-menu .dd').forEach(d=>d.classList.toggle('on',d.dataset.group===GROUP[key]));
  document.querySelectorAll('#cbLinks a').forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+h));
  startBanner();
  closeLayer(!navigate); counters(); prepareForms(app);
  cleanGates();
  const configHost = document.querySelector('#configPreview .gate-preview');
  if (configHost) watchGate(configHost, gateSettings(configProduct()));
  enhanceMotion(app);
  if(navigate){
    const heading=home?main:h==='b2b'?app.querySelector('#b2b h2'):routeHeading();
    focusHeading(heading || routeHeading(), home || h==='b2b');
  }
}
function rerender(focusSelector, fallbackSelector = focusSelector){
  const y=scrollY;
  const controls = [...app.querySelectorAll(fallbackSelector)];
  const index = controls.indexOf(document.activeElement);
  const form=location.hash==='#cart'&&document.querySelector('#app form.lead-form');
  const values=form?Array.from(form.elements).filter(input=>input.name&&input.name!=='token').map(input=>({name:input.name,value:input.value,checked:input.checked,cityEdited:input.dataset.cityEdited})):[];
  route({refresh:true});
  const restored=location.hash==='#cart'&&document.querySelector('#app form.lead-form');
  if(restored)values.forEach(saved=>{
    const input=restored.elements.namedItem(saved.name);
    if(!input)return;
    if(input.type==='checkbox')input.checked=saved.checked;else input.value=saved.value;
    if(saved.cityEdited)input.dataset.cityEdited=saved.cityEdited;
  });
  const remaining = app.querySelectorAll(fallbackSelector);
  const target = app.querySelector(focusSelector) || remaining[Math.min(Math.max(index, 0), remaining.length - 1)];
  scrollTo(0,y);
  if(target)target.focus();else focusHeading();
}

/* ---------- слои: модалки, меню, уведомления ---------- */
const layer=document.getElementById('layer');
let layerReturnFocus;
function setBackgroundInert(inert){
  document.querySelectorAll('body > :is(header,main,footer,.skip-link,.mobile-contact,.toast)').forEach(element=>{element.inert=inert;});
  startBanner();
}
function closeLayer(restore = true){
  if(!layer.firstElementChild)return;
  layer.innerHTML='';
  setBackgroundInert(false);
  syncContactBar();
  if(restore && layerReturnFocus?.isConnected)layerReturnFocus.focus({preventScroll:true});
  layerReturnFocus=null;
}
function openLayer(html){
  if(!layer.firstElementChild)layerReturnFocus=document.activeElement;
  layer.innerHTML=html;
  setBackgroundInert(true);
  prepareForms(layer);
  const heading=layer.querySelector('h3');
  if(heading){
    heading.id='layer-title';
    layer.querySelector('[role="dialog"]').setAttribute('aria-labelledby',heading.id);
    focusHeading(heading);
  }else layer.querySelector('.x').focus();
}
function modal(inner,cls=''){openLayer(`<div class="modal" data-close><div class="modal-in ${cls}" role="dialog" aria-modal="true"><button class="x" type="button" data-close aria-label="Закрыть">×</button>${inner}</div></div>`);}
function openModal(k){
  if(k==='calc')modal(calcForm('mc'),'wide');
  if(k==='call')modal(`<form class="form lead-form"><h3>Заказать звонок</h3><p class="muted" style="font-size:14px">Перезвоним в течение 15 минут в рабочее время.</p><label>Имя<input id="mn" name="name" required></label><label>Телефон<input id="mp" name="phone" type="tel" required placeholder="+7 ___ ___-__-__"></label><button class="btn btn-main" type="submit">Жду звонка</button><div class="ok-msg" role="status" aria-live="polite" hidden></div></form>`);
  if(k==='city'){const L=a=>`<div class="city-list">${a.map(c=>`<button type="button" data-city="${c}" class="${c===S.city?'on':''}">${c}</button>`).join('')}</div>`;modal(`<div style="padding:24px 24px 10px"><h3>Выберите город</h3></div><div class="city-h">Татарстан</div>${L(TAT)}<div class="city-h">Другие регионы</div>${L(RUS)}`,'wide');}
}
function drawer(){
  openLayer(`<div class="drawer" data-close><div class="drawer-in" role="dialog" aria-modal="true" aria-label="Меню">
   <button class="x" type="button" data-close aria-label="Закрыть" style="position:static;justify-self:end">×</button>
   <button class="btn btn-main" type="button" data-modal="calc">Рассчитать стоимость</button>
   <a class="btn btn-dark" href="#config">Собрать ворота в 3D</a>
   <div><b style="font-family:var(--f-display);font-size:22px">+7 (000) 000-00-00</b><br><button class="link" type="button" data-modal="call" style="font-size:14px">Заказать звонок</button></div>
   <div><h4>Каталог</h4><nav aria-label="Каталог в меню"><a href="#catalog">Все товары</a>${CATS.map(c=>`<a href="#cat-${c.id}">${c.name}</a>`).join('')}</nav></div>
   <div><h4>Компания</h4><nav aria-label="О компании в меню"><a href="#about">О компании</a><a href="#production">Производство</a><a href="#partners">Сотрудничество</a><a href="#reviews">Отзывы</a><a href="#news">Новости</a><a href="#requisites">Реквизиты</a></nav></div>
   <div><h4>Клиентам</h4><nav aria-label="Клиентам в меню"><a href="#delivery">Доставка и оплата</a><a href="#services">Услуги и монтаж</a><a href="#guarantee">Гарантия</a><a href="#sales">Акции</a><a href="#faq">Вопрос-ответ</a><a href="#contacts">Контакты</a></nav></div>
  </div></div>`);
}
let tt;function toast(msg){clearTimeout(tt);let t=document.querySelector('.toast');if(!t){t=document.createElement('div');t.className='toast';t.setAttribute('role','status');document.body.appendChild(t);}t.innerHTML=msg;tt=setTimeout(()=>t.remove(),3200);}

document.addEventListener('click',e=>{
  const t=e.target;
  if(t.closest('.skip-link')){e.preventDefault();main.focus();return;}
  const c=t.closest('[data-close]');if(c&&(t===c||t.closest('.x'))){closeLayer();return;}
  const b=t.closest('[data-buy]');if(b){const id=+b.dataset.buy;if(S.cart[id]){location.hash='cart';return;}S.cart[id]=1;save();counters();b.textContent='В корзине';b.classList.add('in');toast(`Товар добавлен в корзину <a href="#cart">Оформить</a>`);return;}
  const f=t.closest('[data-fav]');if(f){const id=+f.dataset.fav,added=!S.fav.includes(id);S.fav=added?[...S.fav,id]:S.fav.filter(x=>x!==id);save();counters();if(location.hash==='#fav')rerender(`[data-fav="${id}"]`,'[data-fav]');else{f.classList.toggle('on',added);f.setAttribute('aria-pressed',added);}return;}
  const m=t.closest('[data-cmp]');if(m){const id=+m.dataset.cmp,added=!S.cmp.includes(id);S.cmp=added?[...S.cmp,id]:S.cmp.filter(x=>x!==id);save();counters();if(location.hash==='#compare')rerender(`[data-cmp="${id}"]`,'[data-cmp]');else{m.classList.toggle('on',added);m.setAttribute('aria-pressed',added);if(added)toast(`Добавлено к сравнению <a href="#compare">Сравнить</a>`);}return;}
  const q=t.closest('[data-qty]');if(q){const id=q.dataset.qty;S.cart[id]=Math.min(999,Math.max(1,(S.cart[id]||1)+ +q.dataset.d));save();rerender(`[data-qty="${id}"][data-d="${q.dataset.d}"]`);document.getElementById('cart-update').textContent=`Количество: ${S.cart[id]}`;return;}
  const d=t.closest('[data-del]');if(d){delete S.cart[d.dataset.del];save();rerender(`[data-del="${d.dataset.del}"]`,'[data-del]');return;}
  const tb=t.closest('[data-tab]');if(tb){S.tab=tb.dataset.tab;document.querySelectorAll('[data-tab]').forEach(x=>{x.classList.toggle('on',x===tb);x.setAttribute('aria-selected',x===tb)});document.getElementById('tabGrid').innerHTML=PRODUCTS.filter(p=>p.flag===S.tab).map(card).join('');return;}
  const mo=t.closest('[data-modal]');if(mo){openModal(mo.dataset.modal);return;}
  if(t.closest('[data-config-lead]')){
    modal(calcForm('configLead'),'wide');
    const form=layer.querySelector('form');
    form.setAttribute('aria-label','Конфигуратор');
    form.elements.door.value=CONFIG_TYPES[configuration.type].category;
    form.elements.opening_size.value=`${configuration.width}×${configuration.height}`;
    form.dataset.configDoor=form.elements.door.value;
    form.dataset.configOpening=normalizedOpeningSize(form.elements.opening_size.value) ?? form.elements.opening_size.value.trim();
    const product=document.createElement('input');product.type='hidden';product.name='product';product.value=configSummary();form.append(product);
    return;
  }
  const ci=t.closest('[data-city]');if(ci){S.city=ci.dataset.city;save();counters();document.querySelectorAll('form.lead-form select[name=city]').forEach(select=>{if(!select.dataset.cityEdited)select.value=S.city;});closeLayer();return;}
  if(t.closest('#burger')){drawer();return;}
  if(t.closest('.drawer a'))closeLayer();
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeLayer();
  const dialog=layer.querySelector('[role=dialog]');
  if(e.key==='Tab'&&dialog){
    const controls=[...dialog.querySelectorAll('a,button,input,select,textarea,[tabindex="0"]')].filter(el=>el.offsetParent!==null&&!el.disabled&&el.tabIndex>=0);
    const first=controls[0],last=controls[controls.length-1];
    if(e.shiftKey&&(document.activeElement===first||!controls.includes(document.activeElement))){e.preventDefault();last?.focus();}
    else if(!e.shiftKey&&(document.activeElement===last||!controls.includes(document.activeElement))){e.preventDefault();first?.focus();}
  }
});
document.addEventListener('change', event => {
  if (event.target.matches('form.lead-form select[name=city]')) event.target.dataset.cityEdited = 'true';
});
const initialToken = main.dataset.formToken;
let formTokenPromise = initialToken ? Promise.resolve(initialToken) : null;
let tokenIssuedAt = initialToken ? Number(initialToken.slice(0, initialToken.lastIndexOf('.'))) * 1000 : 0;
function getFormToken() {
  if (!formTokenPromise || Date.now() - tokenIssuedAt > 7000000) {
    tokenIssuedAt = Date.now();
    formTokenPromise = fetch('/api/form-token').then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Не удалось загрузить форму.');
      return result.token;
    }).catch(error => { formTokenPromise = null; throw error; });
  }
  return formTokenPromise;
}
let errorId = 0;
function setFieldError(input,message){
  const ids = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  if(input.dataset.errorId){
    document.getElementById(input.dataset.errorId)?.remove();
    const index=ids.indexOf(input.dataset.errorId);
    if(index>=0)ids.splice(index,1);
    delete input.dataset.errorId;
  }
  if(message){
    const error=document.createElement('span');
    error.className='field-error';
    error.id=`lead-error-${++errorId}`;
    error.textContent=message;
    if(input.name==='consent')input.closest('label').after(error);
    else {
      error.setAttribute('aria-hidden','true');
      input.after(error);
    }
    ids.push(error.id);
    input.dataset.errorId=error.id;
    input.setAttribute('aria-invalid','true');
  }else input.removeAttribute('aria-invalid');
  if(ids.length)input.setAttribute('aria-describedby',ids.join(' '));
  else input.removeAttribute('aria-describedby');
}
function validateLead(form){
  const {company,name,phone,quantity,consent}=form.elements;
  const length=[...name.value.trim()].length;
  const messages=[
    ...(company ? [[company,!company.value.trim()?'Укажите название компании.':'']] : []),
    [name,!length?'Укажите ваше имя.':length<2||length>250?'Введите имя от 2 до 250 символов.':''],
    [phone,!phone.validity.valid?'Укажите российский номер телефона, например +7 (999) 123-45-67.':''],
    ...(quantity ? [[quantity,!quantity.validity.valid?'Введите целое количество ворот от 1.':'']] : []),
    [consent,!consent.checked?'Подтвердите согласие на обработку персональных данных.':''],
  ];
  for(const [input,message] of messages)setFieldError(input,message);
  const first=messages.find(([,message])=>message);
  if(first)first[0].focus();
  return !first;
}
function prepareForms(root) {
  root.querySelectorAll('form.lead-form').forEach(form => {
    if (form.dataset.prepared) return;
    form.dataset.prepared = 'true';
    form.method = 'post';
    form.action = '/api/lead';
    form.noValidate = true;
    const controls = document.createElement('div');
    controls.innerHTML = '<div class="honeypot" aria-hidden="true"><label>Ваш сайт<input name="website" tabindex="-1" autocomplete="off"></label></div><input type="hidden" name="token"><label class="lead-consent"><input type="checkbox" name="consent" required><span>Даю согласие на обработку персональных данных в соответствии с <a href="/privacy" target="_blank" rel="noopener">политикой конфиденциальности</a> (152-ФЗ).</span></label>';
    form.querySelector('button[type=submit]').before(controls);
    form.elements.name.minLength = 2;
    form.elements.name.maxLength = 250;
    form.elements.name.autocomplete = 'name';
    form.elements.phone.autocomplete = 'tel';
    form.elements.phone.pattern = '\\+7 \\(\\d{3}\\) \\d{3}-\\d{2}-\\d{2}';
    form.elements.phone.title = 'Российский номер: +7 (999) 123-45-67';
    const product = location.hash.startsWith('#item-') ? byId(location.hash.slice(6)) : null;
    if (product && form.elements.door) {
      const category = CATS.find(cat => cat.id === product.cat).name;
      Array.from(form.elements.door.options).forEach(option => { option.defaultSelected = option.value === category; });
    }
    form.querySelectorAll('textarea').forEach(input => { input.maxLength = 500; });
    form.querySelector('.ok-msg').hidden = false;
  });
}
document.addEventListener('input', event => {
  const input = event.target;
  if(input.dataset.errorId)setFieldError(input,'');
  if (!input.matches('input[type=tel]')) return;
  let digits = input.value.replace(/\D/g, '');
  const raw = input.value.trim();
  const international = raw.startsWith('+');
  input.setCustomValidity('');
  if (!/^\+?[0-9().\s-]*$/.test(raw) || (international && digits && !digits.startsWith('7')) || digits.length > 11 ||
      (!international && digits.length === 11 && !/^[78]/.test(digits))) {
    input.setCustomValidity('Укажите российский номер с кодом +7 или 8 и десятью цифрами.');
    return;
  }
  if (!digits) {
    input.value = input.value.includes('+') ? '+' : '';
    return;
  }
  if (/^[78]/.test(digits) && (international || digits.length === 11 || digits.length === 1)) digits = digits.slice(1);
  digits = digits.slice(0, 10);
  let value = '+7';
  if (digits.length) value += ' (' + digits.slice(0, 3);
  if (digits.length >= 3) value += ') ';
  if (digits.length > 3) value += digits.slice(3, 6);
  if (digits.length > 6) value += '-' + digits.slice(6, 8);
  if (digits.length > 8) value += '-' + digits.slice(8, 10);
  input.value = event.inputType === 'deleteContentBackward' ? value.replace(/\D+$/, '') : value;
});
function leadPayload(form) {
  const data = Object.fromEntries(new FormData(form));
  data.consent = form.elements.consent.checked;
  data.form_title = form.getAttribute('aria-label') || form.querySelector('h2,h3').textContent;
  data.city = data.city || S.city;
  data.section = location.hash || '#home';
  if (form.dataset.configDoor !== undefined) {
    const opening = normalizedOpeningSize(data.opening_size), original = normalizedOpeningSize(form.dataset.configOpening);
    const sameOpening = opening !== null && original !== null ? opening === original : data.opening_size.trim() === form.dataset.configOpening.trim();
    if (data.door !== form.dataset.configDoor || !sameOpening) delete data.product;
  }
  const product = location.hash.startsWith('#item-') ? byId(location.hash.slice(6)) : null;
  const category = CATS.find(cat => cat.id === location.hash.slice(5));
  if (product) {
    data.product = `${product.name} (арт. ${product.id})`;
    if (!data.door) data.door = CATS.find(cat => cat.id === product.cat).name;
  } else if (!data.door && category) data.door = category.name;
  if (form.elements.installation) data.installation = form.elements.installation.checked ? 'Да' : 'Нет';
  if (data.project_file instanceof File) data.project_file = data.project_file.name;
  if (location.hash === '#cart') {
    data.cart_items = Object.entries(S.cart).map(([id, quantity]) => {
      const p = byId(id);
      return `арт. ${p.id} × ${quantity} = ${rub(p.price * quantity)}`;
    }).join('; ') + `; Итого: ${rub(cartTotal())}`;
  }
  return data;
}
document.addEventListener('submit', async event => {
  const form = event.target;
  if (!form.matches('form.lead-form')) return;
  event.preventDefault();
  const box = form.querySelector('.ok-msg');
  const button = form.querySelector('button[type=submit]');
  if (button.hasAttribute('aria-disabled')) return;
  box.classList.remove('error');
  box.textContent = '';
  if(!validateLead(form))return;
  button.setAttribute('aria-disabled','true');
  box.textContent = 'Отправляем заявку…';
  try {
    const data = leadPayload(form);
    data.token = await getFormToken();
    const response = await fetch('/api/lead', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data),
    });
    const result = await response.json();
    if (result.retry_token) {
      formTokenPromise = Promise.resolve(result.retry_token);
      tokenIssuedAt = Date.now();
    }
    if (!response.ok) {
      const field = result.field && form.elements.namedItem(result.field);
      if(field?.closest && result.detail){
        box.textContent='';
        setFieldError(field,result.detail);
        field.focus();
        return;
      }
      throw new Error(result.detail || 'Не удалось отправить заявку. Попробуйте ещё раз.');
    }
    box.textContent = 'Спасибо! Заявка отправлена, мы скоро перезвоним.';
    if (form.closest('.modal-in')) {
      form.classList.add('is-success');
      box.classList.add('success-box');
      box.tabIndex=-1;
      box.focus();
    }
    form.reset();
    if (form.elements.city) {
      form.elements.city.value = S.city;
      delete form.elements.city.dataset.cityEdited;
    }
  } catch (error) {
    box.textContent = error instanceof TypeError ? 'Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.' : error.message;
    box.classList.add('error');
  } finally {
    button.removeAttribute('aria-disabled');
  }
});
document.addEventListener('change',e=>{if(e.target.id==='sort'){S.sort=e.target.value;rerender('#sort');}});
document.getElementById('searchForm').addEventListener('submit',e=>{e.preventDefault();S.q=document.getElementById('q').value.trim();if(!S.q)return;if(location.hash==='#search')route({navigate:true});else location.hash='search';});

/* шапка: меню каталога */
document.getElementById('catMenu').innerHTML=`<a href="#catalog"><b>Все товары</b></a>`+CATS.map(c=>`<a href="#cat-${c.id}">${c.name}</a>`).join('');
document.getElementById('cbLinks').innerHTML=`<a href="#config">Конфигуратор 3D</a>`+CATS.slice(0,6).map(c=>`<a href="#cat-${c.id}">${c.name}</a>`).join('')+`<a href="#sales">Акции</a>`;
document.getElementById('fCats').innerHTML=`<a href="#catalog">Каталог</a>`+CATS.map(c=>`<a href="#cat-${c.id}">${c.name}</a>`).join('');

/* ---------- баннер ---------- */
const slides=[...document.querySelectorAll('.slide')],tabsB=[...document.querySelectorAll('.b-tab')];
const banner=document.getElementById('banner');
const pauseButton=banner.querySelector('.b-pause');
const mobileVideo=matchMedia('(max-width: 768px)');
let bannerVisible=false;
const visibleFilms=new Set();
const heroFilms=[...banner.querySelectorAll('[data-video]')].map(figure=>{
  const video=document.createElement('video');
  video.muted=true;video.defaultMuted=true;video.loop=true;video.autoplay=true;
  video.playsInline=true;video.preload='none';
  video.setAttribute('muted','');video.setAttribute('playsinline','');
  video.setAttribute('aria-hidden','true');video.tabIndex=-1;
  video.addEventListener('playing',()=>{
    if(heroCanPlay(figure))figure.classList.add('video-ready');
    else video.pause();
  });
  video.addEventListener('error',()=>failHeroVideo(figure,video));
  figure.append(video);
  figure.addEventListener('gateerror',()=>{figure.dataset.glbFailed='true';updateHeroVideo();});
  return {figure,video};
});
function allowsHeroVideo(){
  return !motionMedia.matches&&!navigator.connection?.saveData&&!['slow-2g','2g'].includes(navigator.connection?.effectiveType);
}
function failHeroVideo(figure,video){
  figure.dataset.failed='true';figure.classList.remove('video-ready');video.pause();
}
function prefersHero3D(figure){
  return !mobileVideo.matches&&allowsHeroVideo()&&!figure.dataset.glbFailed&&allows3d();
}
function heroCanLoad(figure){
  return prefersHero3D(figure)&&bannerVisible&&visibleFilms.has(figure)&&!banner.hidden&&figure.closest('.slide').classList.contains('on');
}
function heroCanPlay(figure){
  return allowsHeroVideo()&&bannerVisible&&visibleFilms.has(figure)&&!banner.hidden&&!banner.classList.contains('paused')&&figure.closest('.slide').classList.contains('on')&&!figure.dataset.failed;
}
function updateHeroVideo(){
  const small=mobileVideo.matches;
  for(const {figure,video} of heroFilms){
    const model=prefersHero3D(figure);
    if(heroCanLoad(figure)){
      figure.removeAttribute('aria-hidden');figure.setAttribute('role','group');figure.setAttribute('aria-label','Интерактивная модель ворот');
      const type=figure.dataset.video;
      gateOptions.set(figure,{type,width:type==='garage'?3000:4000,height:type==='garage'?2200:2000,color:'#383e42',automation:true});
      loadGate(figure);
    }else{
      const view=gateViews.get(figure);
      if(view){view.dispose();gateViews.delete(figure);}
      figure.setAttribute('aria-hidden','true');figure.removeAttribute('role');figure.removeAttribute('aria-label');
    }
    const prefix=`/static/video/blender_${figure.dataset.video}`;
    video.poster=`${prefix}_poster${small?'_720':''}.jpg`;
    const variant=small?'720':'1280';
    if(model||!allowsHeroVideo()||(video.dataset.variant&&video.dataset.variant!==variant)){
      video.pause();video.replaceChildren();video.removeAttribute('src');
      delete video.dataset.variant;delete figure.dataset.failed;
      figure.classList.remove('video-ready');video.load();
    }
    if(model||!heroCanPlay(figure)){video.pause();video.preload='none';continue;}
    if(!video.dataset.variant){
      for(const format of ['webm','mp4']){
        const source=document.createElement('source');
        source.type=`video/${format}`;source.src=`${prefix}_loop${small?'_720':''}.${format}`;
        source.addEventListener('error',()=>{
          if(source.parentElement!==video)return;
          source.dataset.failed='true';
          if([...video.querySelectorAll('source')].every(item=>item.dataset.failed))failHeroVideo(figure,video);
        });
        video.append(source);
      }
      video.dataset.variant=variant;video.load();
    }
    video.play().catch(()=>{if(video.paused)figure.classList.remove('video-ready');});
  }
}
let cur=0,timer=null,userPaused=false,pointerInBanner=false;
function show(i){
  cur=(i+slides.length)%slides.length;
  banner.classList.add('has-rotated');
  slides.forEach((s,k)=>s.classList.toggle('on',k===cur));
  tabsB.forEach((t,k)=>{t.classList.toggle('on',k===cur);t.setAttribute('aria-pressed',k===cur);const b=t.querySelector('i');b.style.animation='none';b.offsetWidth;b.style.animation='';});
  startBanner();
}
function startBanner(){
  stopBanner();
  const paused=motionMedia.matches||userPaused||pointerInBanner||banner.contains(document.activeElement)||!!layer.firstElementChild||document.hidden||!bannerVisible;
  banner.classList.toggle('paused',paused);
  updateHeroVideo();
  if(!paused&&!banner.hidden)timer=setTimeout(()=>show(cur+1),7000);
}
function stopBanner(){clearTimeout(timer);}
pauseButton.addEventListener('click',()=>{
  userPaused=!userPaused;
  pauseButton.setAttribute('aria-pressed',userPaused);
  pauseButton.textContent=userPaused?'▶':'Ⅱ';
  startBanner();
});
tabsB.forEach(t=>t.addEventListener('click',()=>show(+t.dataset.i)));
document.getElementById('bPrev').addEventListener('click',()=>show(cur-1));
document.getElementById('bNext').addEventListener('click',()=>show(cur+1));
banner.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'){pointerInBanner=true;startBanner();}});
banner.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'){pointerInBanner=false;startBanner();}});
banner.addEventListener('focusin',startBanner);
banner.addEventListener('focusout',()=>queueMicrotask(startBanner));
motionMedia.addEventListener('change',startBanner);
document.addEventListener('visibilitychange',startBanner);

if(typeof IntersectionObserver==='function'){
  const filmObserver=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.target===banner)bannerVisible=entry.isIntersecting;
      else if(entry.isIntersecting)visibleFilms.add(entry.target);
      else visibleFilms.delete(entry.target);
    }
    startBanner();
  },{threshold:0.05});
  filmObserver.observe(banner);
  heroFilms.forEach(({figure})=>filmObserver.observe(figure));
}
mobileVideo.addEventListener('change',updateHeroVideo);
navigator.connection?.addEventListener('change',startBanner);

const revealTargets = new Set();
const revealObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
  for (const entry of entries) if (entry.isIntersecting) {
    const element = entry.target;
    element.classList.add('is-visible'); revealObserver.unobserve(element);
    revealTargets.delete(element);
    if (element.dataset.count) {
      const total = Number(element.dataset.count), start = performance.now();
      function count(now) {
        const progress = motionMedia.matches ? 1 : Math.min(1, (now - start) / 850);
        element.textContent = String(Math.round(total * (1 - (1 - progress) ** 3)));
        if (progress < 1) requestAnimationFrame(count);
      }
      requestAnimationFrame(count);
    }
  }
}, { threshold: 0.08 }) : null;
function enhanceMotion(root) {
  for (const element of revealTargets) if (!element.isConnected) { revealObserver.unobserve(element); revealTargets.delete(element); }
  if (motionMedia.matches || !revealObserver) return;
  root.querySelectorAll('section.band,.pcard,[data-count]').forEach(element => {
    if (!element.dataset.count) element.classList.add('reveal');
    revealTargets.add(element);
    revealObserver.observe(element);
  });
}
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
document.addEventListener('pointermove', event => {
  if (!finePointer.matches || motionMedia.matches) return;
  const card = event.target.closest('.pcard');
  if (!card) return;
  const bounds = card.getBoundingClientRect();
  card.style.setProperty('--tilt-y', ((event.clientX - bounds.left) / bounds.width * 5 - 2.5).toFixed(2) + 'deg');
  card.style.setProperty('--tilt-x', (2.5 - (event.clientY - bounds.top) / bounds.height * 5).toFixed(2) + 'deg');
}, { passive: true });
const mobileContact = document.createElement('nav');
mobileContact.className = 'mobile-contact'; mobileContact.setAttribute('aria-label', 'Быстрая связь');
mobileContact.innerHTML = `<a href="${document.querySelector('.hm-phone').getAttribute('href')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 3h4l2 5-3 2a15 15 0 006 6l2-3 5 2v4a2 2 0 01-2 2C10 21 3 14 3 5a2 2 0 012-2z"/></svg>Позвонить</a><button class="btn btn-main" type="button" data-modal="call">Заявка</button>`;
document.body.append(mobileContact); document.body.classList.add('has-contact-bar');
function syncContactBar() {
  const editing = document.activeElement?.matches('input:not([type=checkbox]):not([type=radio]),textarea,select');
  const formVisible = [...document.querySelectorAll('form.lead-form')].some(form => {
    const rect = form.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
  });
  mobileContact.hidden = !!layer.firstElementChild || !!editing || formVisible;
  mobileContact.inert = mobileContact.hidden;
}
new MutationObserver(syncContactBar).observe(layer, { childList: true });
new MutationObserver(syncContactBar).observe(document.getElementById('app'), { childList: true });
window.addEventListener('scroll', syncContactBar, { passive: true });
window.addEventListener('resize', syncContactBar);
document.addEventListener('focusin', syncContactBar);
document.addEventListener('focusout', () => queueMicrotask(syncContactBar));
window.visualViewport?.addEventListener('resize', syncContactBar);
window.addEventListener('hashchange',()=>route({navigate:true}));
route();
