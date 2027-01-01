/* AiBastau CRM: catalog of modules, niche templates, plans, demo data generator. Pure, no DOM. */
const MODULES = [
  // core (входят в базовый тариф)
  {k:'dash',     g:'core', n:'Сводка',            kk:'Шолу',              en:'Overview',      p:0, d:'Главный экран: записи на сегодня, выручка, новые клиенты.'},
  {k:'calendar', g:'core', n:'Журнал записи',     kk:'Жазылу журналы',    en:'Bookings',      p:0, d:'Календарь по сотрудникам, запись клиента в пару кликов, статусы визита.'},
  {k:'clients',  g:'core', n:'Клиенты',           kk:'Клиенттер',         en:'Clients',       p:0, d:'База клиентов: история визитов, сумма покупок, заметки, теги.'},
  {k:'staff',    g:'core', n:'Сотрудники',        kk:'Қызметкерлер',      en:'Staff',         p:0, d:'Карточки сотрудников, процент от услуг, цвет в журнале.'},
  {k:'services', g:'core', n:'Услуги и товары',   kk:'Қызметтер',         en:'Services',      p:0, d:'Прайс: цена, длительность, расход материалов.'},
  {k:'cash',     g:'core', n:'Касса',             kk:'Касса',             en:'Cash desk',     p:0, d:'Оплаты наличными, Kaspi, картой; расходы; итоги дня.'},
  {k:'stock',    g:'core', n:'Склад',             kk:'Қойма',             en:'Inventory',     p:0, d:'Остатки материалов и товаров, приход, списание, минимальный остаток.'},
  {k:'medcard',  g:'core', n:'Медкарта и анкета', kk:'Медкарта', en:'Medical card', p:0, d:'Противопоказания, аллергии, согласие клиента. Видно при записи и в карточке.'},
  {k:'analytics',g:'core', n:'Аналитика',         kk:'Талдау',            en:'Analytics',     p:0, d:'Выручка по дням, мастерам и услугам, средний чек, возвращаемость.'},
  // модули по подписке
  {k:'online',   g:'grow', n:'Онлайн-запись и приложение клиента', kk:'Онлайн жазылу', en:'Online booking', p:5000, d:'Клиент сам выбирает услугу, мастера и время. Ссылка для Instagram и 2GIS, приложение клиента.'},
  {k:'whatsapp', g:'grow', n:'WhatsApp: напоминания и бот', kk:'WhatsApp', en:'WhatsApp bot', p:10000, d:'Подтверждение записи, напоминание за сутки, сообщение после визита, бот записи.'},
  {k:'mailing',  g:'grow', n:'Рассылки',          kk:'Таратулар',         en:'Campaigns',     p:5000, d:'Сегменты: все, «спящие», именинники месяца. Текст и список получателей.'},
  {k:'loyalty',  g:'grow', n:'Бонусы и кэшбэк',   kk:'Бонустар',          en:'Loyalty',       p:5000, d:'Процент от чека на бонусный счёт, списание бонусов при оплате.'},
  {k:'certs',    g:'grow', n:'Подарочные сертификаты', kk:'Сертификаттар', en:'Gift cards',   p:5000, d:'Продажа, номер и баланс сертификата, погашение частями, срок действия.'},
  {k:'subs',     g:'grow', n:'Абонементы',        kk:'Абонементтер',      en:'Memberships',   p:5000, d:'Пакеты посещений: продано, осталось визитов, срок.'},
  {k:'reviews',  g:'grow', n:'Отзывы и рейтинг',  kk:'Пікірлер',          en:'Reviews',       p:3000, d:'Сбор оценок после визита, рейтинг мастеров.'},
  {k:'deals',    g:'grow', n:'Воронка продаж',    kk:'Сату воронкасы',    en:'Sales pipeline',p:7000, d:'Заявки и сделки по этапам, как в amoCRM.'},
  {k:'aibot',    g:'grow', n:'ИИ-администратор 24/7', kk:'ЖИ-әкімші 24/7', en:'AI receptionist', p:15000, d:'Отвечает клиентам в WhatsApp и Instagram круглосуточно, сам находит свободное время и записывает в журнал.'},
  {k:'ai',       g:'grow', n:'ИИ-ассистент',      kk:'ЖИ-көмекші',        en:'AI assistant',  p:10000,d:'Спросите словами: выручка, лучшие мастера, кого вернуть, текст акции.'},
  {k:'payroll',  g:'ops',  n:'Зарплаты',          kk:'Жалақы',            en:'Payroll',       p:5000, d:'Расчёт зарплаты мастеров по проценту от оказанных услуг за период.'},
  
  {k:'kaspi',    g:'ops',  n:'Kaspi-оплата',      kk:'Kaspi төлем',       en:'Kaspi Pay',     p:5000, d:'Счёт и QR на оплату визита или сертификата.'},
  {k:'branches', g:'ops',  n:'Филиалы',           kk:'Филиалдар',         en:'Branches',      p:10000,d:'Несколько точек в одном кабинете, сотрудники по филиалам.'},
  {k:'fiscal',   g:'ops',  n:'Онлайн-касса (ККМ)',kk:'Онлайн касса',      en:'Fiscal receipts',p:5000,d:'Фискальные чеки через Webkassa или ReKassa.'},
  {k:'telegram', g:'ops',  n:'Telegram-бот',      kk:'Telegram-бот',      en:'Telegram bot',  p:5000, d:'Новые записи и итоги дня вам и мастерам, напоминания клиентам в Telegram.'},
  {k:'shop',     g:'ops',  n:'Интернет-витрина',  kk:'Интернет-дүкен',    en:'Web shop',      p:10000,d:'Каталог товаров и сертификатов с заказом онлайн.'},
];
const GROUPS = {core:'Ядро (входит в тариф)', grow:'Продажи и клиенты', ops:'Операции и интеграции'};
const STAGE2 = {fiscal:1}; // подключение интеграции на этапе 2

const PLANS = [
  {k:'start', n:'Старт',  p:29000, staff:3,  incl:0, d:'Ядро, до 3 сотрудников'},
  {k:'biz',   n:'Бизнес', p:49000, staff:10, incl:3, d:'Ядро + 3 модуля на выбор, до 10 сотрудников'},
  {k:'pro',   n:'Про',    p:79000, staff:99, incl:99,d:'Все модули, без ограничений'},
];
const SETUP = [
  {k:'basic', n:'Подключение', p:100000, d:'Настройка кабинета, загрузка прайса и клиентов, обучение 1 час'},
  {k:'full',  n:'Под ключ',    p:200000, d:'Плюс сайт-визитка с онлайн-записью и брендирование приложения'},
];

const NICHES = {
  beauty: {n:'Салон красоты', icon:'✂', staffT:'Мастер', staffTs:'Мастера', clientT:'Клиент', apptT:'Запись', color:'#c2185b',
    mods:['dash','calendar','clients','staff','services','cash','stock','analytics','online','whatsapp','aibot','loyalty','certs','reviews','payroll','ai'],
    staff:[['Айгерим','Парикмахер-стилист',40,['Стрижки','Окрашивание']],['Дана','Мастер маникюра',45,['Ногти']],['Мадина','Бровист',45,['Брови']],['Алина','Колорист',40,['Окрашивание','Стрижки']]],
    services:[['Стрижки','Женская стрижка',6000,60],['Стрижки','Мужская стрижка',4000,40],['Окрашивание','Окрашивание в один тон',18000,120],['Окрашивание','Сложное окрашивание (AirTouch)',35000,180],['Ногти','Маникюр с покрытием',7000,90],['Ногти','Педикюр с покрытием',9000,90],['Брови','Коррекция и окрашивание бровей',4500,40],['Брови','Ламинирование ресниц',8000,60]],
    stock:[['Краска для волос',  'тюб',24,8,2500],['Гель-лак','фл',40,10,1800],['Шампунь профессиональный','л',6,2,7000],['Перчатки','пар',200,50,40],['Хна для бровей','фл',5,2,3000]]},
  massage: {n:'Массажный салон', icon:'◐', staffT:'Массажист', staffTs:'Массажисты', clientT:'Гость', apptT:'Сеанс', color:'#00796b',
    mods:['dash','calendar','clients','staff','services','cash','stock','analytics','online','whatsapp','aibot','subs','certs','loyalty','reviews','payroll','kaspi','ai'],
    staff:[['Ерлан','Массажист',40],['Ольга','Массажист, SPA',40],['Тимур','Спортивный массаж',45]],
    services:[['Массаж','Классический массаж спины',8000,40],['Массаж','Общий массаж тела',15000,60],['Массаж','Антицеллюлитный массаж',12000,60],['Массаж','Спортивный массаж',14000,60],['SPA','SPA-программа «Релакс»',25000,90],['SPA','Стоун-терапия',18000,75]],
    stock:[['Масло массажное','л',8,3,6000],['Одноразовые простыни','шт',300,100,60],['Полотенца','шт',40,20,1500]]},
  laser: {n:'Лазерная эпиляция и косметология', icon:'✦', staffT:'Специалист', staffTs:'Специалисты', clientT:'Клиент', apptT:'Процедура', color:'#6a1b9a',
    mods:['dash','calendar','clients','staff','services','cash','stock','analytics','online','whatsapp','aibot','medcard','subs','certs','loyalty','reviews','kaspi'],
    staff:[['Асель','Специалист по лазеру',35],['Жанна','Косметолог',40]],
    services:[['Лазер','Подмышки',6000,20],['Лазер','Голени',14000,40],['Лазер','Бикини глубокое',12000,30],['Лазер','Всё тело',45000,120],['Косметология','Чистка лица',12000,60],['Косметология','Пилинг',10000,45]],
    stock:[['Гель охлаждающий','фл',12,4,4000],['Одноразовые очки','шт',100,30,100]]},
  certs: {n:'Магазин подарочных сертификатов', icon:'◇', staffT:'Менеджер', staffTs:'Менеджеры', clientT:'Покупатель', apptT:'Заказ', color:'#e65100',
    mods:['dash','clients','staff','services','cash','analytics','certs','kaspi','shop','deals','mailing','whatsapp'],
    staff:[['Камила','Менеджер продаж',10],['Руслан','Курьер',5]],
    services:[['Сертификаты','Сертификат 10 000 ₸',10000,0],['Сертификаты','Сертификат 20 000 ₸',20000,0],['Сертификаты','Сертификат 50 000 ₸',50000,0],['Впечатления','Полёт в аэротрубе',35000,0],['Впечатления','SPA-день для двоих',60000,0],['Упаковка','Подарочная коробка',3000,0]],
    stock:[['Подарочная коробка','шт',60,20,900],['Пластиковая карта','шт',300,100,150],['Лента атласная','м',200,50,50]]},
  clinic: {n:'Медицинская клиника', icon:'✚', staffT:'Врач', staffTs:'Врачи', clientT:'Пациент', apptT:'Приём', color:'#1565c0',
    mods:['dash','calendar','clients','staff','services','cash','stock','analytics','online','whatsapp','medcard','reviews','payroll','kaspi'],
    staff:[['Бауыржан Сейтов','Терапевт',30],['Гульнара Ахметова','Стоматолог',35],['Ирина Ким','Гинеколог',30]],
    services:[['Приём','Первичный приём терапевта',8000,30],['Приём','Повторный приём',6000,20],['Стоматология','Лечение кариеса',20000,60],['Стоматология','Профгигиена',15000,45],['УЗИ','УЗИ брюшной полости',9000,30]],
    stock:[['Перчатки нитриловые','пар',500,100,40],['Анестетик','амп',80,20,600]]},
  auto: {n:'Автосервис', icon:'⚙', staffT:'Мастер', staffTs:'Мастера', clientT:'Клиент', apptT:'Заказ-наряд', color:'#37474f',
    mods:['dash','calendar','clients','staff','services','cash','stock','analytics','online','whatsapp','deals','payroll','kaspi'],
    staff:[['Нурлан','Моторист',35],['Сергей','Ходовая',35],['Ахмет','Шиномонтаж',30]],
    services:[['ТО','Замена масла и фильтра',8000,40],['ТО','Комплексное ТО',25000,120],['Ходовая','Диагностика ходовой',5000,30],['Ходовая','Замена колодок',8000,60],['Шины','Шиномонтаж R15–R17',10000,45],['Диагностика','Компьютерная диагностика',6000,30]],
    stock:[['Масло 5W-30','л',60,20,3500],['Фильтр масляный','шт',25,10,2500],['Колодки передние','компл',8,3,12000]]},
  fitness: {n:'Фитнес и студии', icon:'◎', staffT:'Тренер', staffTs:'Тренеры', clientT:'Клиент', apptT:'Занятие', color:'#2e7d32',
    mods:['dash','calendar','clients','staff','services','cash','analytics','online','whatsapp','subs','loyalty','mailing','payroll'],
    staff:[['Арман','Тренер тренажёрного зала',40],['Виктория','Йога, пилатес',40]],
    services:[['Персональные','Персональная тренировка',8000,60],['Группы','Йога (группа)',3000,60],['Группы','Пилатес (группа)',3500,60],['Абонементы','Безлимит на месяц',25000,0]],
    stock:[['Протеиновый батончик','шт',40,10,600],['Вода 0,5','шт',100,30,150]]},
  restaurant: {n:'Ресторан и кафе', icon:'◍', staffT:'Сотрудник', staffTs:'Сотрудники', clientT:'Гость', apptT:'Бронь', color:'#795548',
    mods:['dash','calendar','clients','staff','services','cash','stock','analytics','online','whatsapp','loyalty','reviews','certs'],
    staff:[['Стол 1–4 (зал)','Зал',0],['VIP-кабинка','VIP',0],['Терраса','Терраса',0]],
    services:[['Бронь','Бронь стола на 2 часа',0,120],['Банкет','Банкет (депозит)',50000,240],['Меню','Бизнес-ланч',3500,0]],
    stock:[['Мука','кг',50,15,450],['Говядина','кг',30,10,4200]]},
  shop: {n:'Магазин и розница', icon:'▣', staffT:'Продавец', staffTs:'Продавцы', clientT:'Покупатель', apptT:'Заказ', color:'#0277bd',
    mods:['dash','clients','staff','services','cash','stock','analytics','shop','deals','loyalty','mailing','kaspi','whatsapp'],
    staff:[['Айдана','Продавец-консультант',5],['Максим','Кладовщик',0]],
    services:[['Товары','Товар A',5000,0],['Товары','Товар B',12000,0],['Доставка','Доставка по городу',1500,0]],
    stock:[['Товар A','шт',40,10,3000],['Товар B','шт',15,5,8000]]},
  edu: {n:'Учебный центр', icon:'▤', staffT:'Преподаватель', staffTs:'Преподаватели', clientT:'Ученик', apptT:'Урок', color:'#ad1457',
    mods:['dash','calendar','clients','staff','services','cash','analytics','online','whatsapp','subs','deals','mailing','payroll'],
    staff:[['Алия','Английский язык',40],['Даурен','Математика',40]],
    services:[['Курсы','Английский, групповое занятие',4000,90],['Курсы','Индивидуальное занятие',9000,60],['Курсы','Подготовка к ЕНТ (месяц)',45000,0]],
    stock:[['Учебник','шт',30,10,4500]]},
};

const FN = ['Айгуль','Жанар','Асем','Сауле','Динара','Елена','Наталья','Айжан','Гаухар','Мария','Камила','Аружан','Томирис','Ольга','Светлана','Мадина','Индира','Альбина','Зарина','Анна'];
const MN = ['Асхат','Данияр','Ерболат','Игорь','Нурсултан','Азамат','Олжас','Марат','Дмитрий','Бекзат','Руслан','Тимур'];
const LN = ['Сапарова','Иванова','Касымова','Ахметова','Ким','Нурланова','Петрова','Жумабаева','Омарова','Смагулова','Ли','Абенова'];
const LNM = ['Сапаров','Иванов','Касымов','Ахметов','Ким','Нурланов','Петров','Жумабаев','Омаров','Смагулов','Ли','Абенов'];
const COLORS = ['#e57373','#64b5f6','#81c784','#ffb74d','#ba68c8','#4db6ac','#f06292','#a1887f'];

function rng(seed){ let a = seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function hash(s){ let h=2166136261; for(const c of s){ h^=c.charCodeAt(0); h=Math.imul(h,16777619);} return h>>>0; }
function pad(n){ return String(n).padStart(2,'0'); }
function ymd(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
function addDays(s,n){ const [y,m,d]=s.split('-').map(Number); const x=new Date(y,m-1,d+n); return ymd(x); }
function newId(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,8); }

/* Returns [{path,data}] for a tenant: services, staff, stock and (optionally) demo clients/visits/payments. */
function seedTenant(tid, nicheKey, today, demo){
  const N = NICHES[nicheKey]; const R = rng(hash(tid)); const pick = a=>a[Math.floor(R()*a.length)];
  const out = []; const P = c=>`t/${tid}/${c}`;
  const staff = N.staff.map((s,i)=>({id:'s'+(i+1), name:s[0], role:s[1], percent:s[2], color:COLORS[i%COLORS.length], phone:'+7 70'+(1+i)+' '+(100+Math.floor(R()*899))+' '+pad(Math.floor(R()*99))+' '+pad(Math.floor(R()*99)), active:true}));
  const stock = N.stock.map((s,i)=>({id:'i'+(i+1), name:s[0], unit:s[1], qty:s[2], min:s[3], cost:s[4]}));
  const services = N.services.map((s,i)=>({id:'v'+(i+1), cat:s[0], name:s[1], price:s[2], dur:s[3], materials: stock.length && s[3]>0 && R()<.6 ? [{itemId:pick(stock).id, qty:1}] : []}));
  N.staff.forEach((x,i)=>{ if(Array.isArray(x[3])) staff[i].svcs=services.filter(v=>x[3].includes(v.cat)).map(v=>v.id); });
  staff.forEach(s=>{ const {id,...d}=s; out.push({path:P('staff')+'/'+id, data:d}); });
  stock.forEach(s=>{ const {id,...d}=s; out.push({path:P('stock')+'/'+id, data:d}); });
  services.forEach(s=>{ const {id,...d}=s; out.push({path:P('services')+'/'+id, data:d}); });
  if(!demo) return out;
  const clients = [];
  for(let i=0;i<14;i++){
    const male = R()<.3; const name = (male?pick(MN):pick(FN))+' '+(male?pick(LNM):pick(LN));
    const c = {id:'c'+(i+1), name, phone:'+7 7'+pick(['01','02','05','07','47','77'])+' '+(100+Math.floor(R()*899))+' '+pad(Math.floor(R()*99))+' '+pad(Math.floor(R()*99)),
      birthday: (1975+Math.floor(R()*30))+'-'+pad(1+Math.floor(R()*12))+'-'+pad(1+Math.floor(R()*28)), tags: R()<.3?['VIP']:(R()<.3?['Новый']:[]), note:'', bonus: Math.floor(R()*8)*500,
      source: pick(['Instagram','2GIS','Рекомендация','Сарафан','Онлайн-запись']), createdAt: addDays(today,-Math.floor(R()*120))};
    if(nicheKey==='auto') c.car = pick(['Toyota Camry 70','Hyundai Accent','Kia Rio','Lada Granta','Toyota Land Cruiser 200','Chevrolet Cobalt'])+', '+pick(['123','456','777','908'])+' ABC 06';
    if(nicheKey==='laser'||nicheKey==='clinic'||nicheKey==='massage') c.med = {allergy: R()<.2?'Лидокаин':'Нет', contra: R()<.15?'Беременность':'Нет', phototype: pick(['II','III','IV']), consent:true};
    clients.push(c);
  }
  clients.forEach(c=>{ const {id,...d}=c; out.push({path:P('clients')+'/'+id, data:d}); });
  if(N.staff.length && services.some(s=>s.dur>0) && N.mods.includes('calendar')){
    let n=0; const bookSv = services.filter(s=>s.dur>0); const nowD = new Date(), nowM = nowD.getHours()*60+nowD.getMinutes();
    for(let day=-14; day<=4; day++){
      const date = addDays(today,day);
      staff.forEach(s=>{
        let t = 10*60 + Math.floor(R()*3)*30;
        const visits = day>0 ? Math.floor(R()*2) : 1+Math.floor(R()*2);
        for(let k=0;k<visits && t<19*60;k++){
          const pool = s.svcs&&s.svcs.length ? bookSv.filter(v=>s.svcs.includes(v.id)) : bookSv; const sv = pick(pool.length?pool:bookSv); const cl = pick(clients); n++;
          // сегодня: закончившиеся визиты оплачены, идущий сейчас — «пришёл», остальные впереди
          const roll = day<=0 ? R() : 1, method = day<=0 ? pick(['kaspi','kaspi','kaspi','cash','card']) : '';
          const st = day<0 || (day===0 && t+sv.dur<=nowM) ? (roll<.08?'noshow':'paid') : (day===0 && t<=nowM ? 'came' : 'booked');
          const price = sv.price || 0;
          const a = {date, time:pad(Math.floor(t/60))+':'+pad(t%60), dur:sv.dur, staffId:s.id, clientId:cl.id, serviceId:sv.id, price, status:st, source: R()<.35?'online':(R()<.3?'whatsapp':'admin'), note:''};
          out.push({path:P('appts')+'/a'+n, data:a});
          if(st==='paid' && price>0){ out.push({path:P('payments')+'/p'+n, data:{date, amount:price, method, type:'income', apptId:'a'+n, clientId:cl.id, staffId:s.id, serviceId:sv.id, note:sv.name}}); }
          t += sv.dur + (R()<.5?30:60);
        }
      });
    }
  } else {
    // магазин/сертификаты: продажи без журнала
    for(let k=1;k<=25;k++){
      const date = addDays(today,-Math.floor(R()*21)); const sv = pick(services); const cl = pick(clients);
      out.push({path:P('payments')+'/p'+k, data:{date, amount:sv.price, method:pick(['kaspi','kaspi','cash','card']), type:'income', clientId:cl.id, staffId:pick(staff).id, serviceId:sv.id, note:sv.name}});
    }
  }
  // расходы
  for(let k=1;k<=4;k++) out.push({path:P('payments')+'/x'+k, data:{date:addDays(today,-k*7), amount:[150000,45000,30000,20000][k-1], method:'kaspi', type:'expense', note:['Аренда помещения','Закуп материалов','Реклама Instagram','Коммунальные услуги'][k-1]}});
  if(N.mods.includes('certs')){
    for(let k=1;k<=6;k++){ const nom=pick([10000,20000,30000,50000]); const used = R()<.4 ? Math.floor(nom*R()/1000)*1000 : 0;
      out.push({path:P('certs')+'/g'+k, data:{code:'AB-'+(1000+Math.floor(R()*8999))+'-'+(1000+Math.floor(R()*8999)), nominal:nom, balance:nom-used, buyer:pick(clients).name, recipient:pick(FN), expires:addDays(today,90+Math.floor(R()*200)), status: used>=nom?'used':'active', createdAt:addDays(today,-Math.floor(R()*60))}}); }
  }
  if(N.mods.includes('subs')){
    for(let k=1;k<=4;k++){ const cl=pick(clients); const total=pick([5,8,10]); out.push({path:P('subs')+'/m'+k, data:{clientId:cl.id, name:total+' посещений', visits:total, left:Math.floor(R()*total)+1, price:total*7000, expires:addDays(today,30+k*15)}}); }
  }
  if(N.mods.includes('reviews')){
    const T=['Всё отлично, спасибо!','Очень доволен(льна), приду ещё','Немного ждал(а), но результат супер','Лучший мастер в городе','Чисто, уютно, вежливо'];
    for(let k=1;k<=6;k++) out.push({path:P('reviews')+'/r'+k, data:{clientName:pick(clients).name, rating: R()<.8?5:4, text:pick(T), date:addDays(today,-k*3), staffId:pick(staff).id}});
  }
  if(N.mods.includes('deals')){
    const st=['new','talk','offer','won'];
    for(let k=1;k<=7;k++){ const cl=pick(clients); out.push({path:P('deals')+'/d'+k, data:{title: nicheKey==='certs'?'Корпоративный заказ сертификатов':'Заявка на услугу', clientName:cl.name, phone:cl.phone, amount:(5+Math.floor(R()*30))*10000, stage:pick(st), createdAt:addDays(today,-k*2)}}); }
  }
  return out;
}

for(const k of ['beauty','massage','laser','clinic','fitness','edu','auto']) if(!NICHES[k].mods.includes('medcard')) NICHES[k].mods.push('medcard');
if(typeof module!=='undefined') module.exports = {MODULES,NICHES,PLANS,SETUP,seedTenant,addDays};
