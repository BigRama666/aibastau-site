{
/* ================= utils ================= */
const $ = s=>document.querySelector(s);
const PROD = !!window.AIB_CFG; // боевая версия на aibastau.kz (иначе демо-артефакт)
const esc = v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// WhatsApp поддержки AiBastau: номер задаётся при боевой сборке (4-й аргумент build-prod.sh), в демо кнопки нет.
const supportWa = ()=>String((window.AIB_CFG&&window.AIB_CFG.supportWa)||'').replace(/\D/g,'');
const waSupport = (msg,label='Написать в WhatsApp')=>{ const n=supportWa(); return n?`<a class="btn" href="https://wa.me/${n}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${esc(label)}</a>`:''; };
const money = n=>(Math.round(Number(n)||0)).toLocaleString('ru-RU')+' ₸';
const num = v=>{ const n=Number(String(v??'').replace(/\s/g,'').replace(',','.')); return isFinite(n)?n:0; };
// Настройки бизнеса попадают в разметку только через эти проверки (часы числом 0–24, цвет только #RRGGBB, ссылка только Kaspi).
const hh = v=>Math.min(24,Math.max(0,num(v)));
const hFrom = t=>hh(((t||{}).hours||{}).from??9), hTo = t=>hh(((t||{}).hours||{}).to??21);
const safeColor = (v,def='')=>/^#[0-9a-f]{3,8}$/i.test(String(v||''))?String(v):def;
const today = ()=>ymd(new Date());
const MON = ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
const WD = ['вс','пн','вт','ср','чт','пт','сб'];
const dt = s=>{ if(!s) return ''; const [y,m,d]=s.split('-').map(Number); return d+' '+MON[m-1]+(y!==new Date().getFullYear()?' '+y:''); };
const wd = s=>{ const [y,m,d]=s.split('-').map(Number); return WD[new Date(y,m-1,d).getDay()]; };
const toMin = t=>{ const [h,m]=String(t||'0:0').split(':').map(Number); return h*60+(m||0); };
const fromMin = m=>pad(Math.floor(m/60))+':'+pad(m%60);
const phoneDigits = p=>String(p||'').replace(/\D/g,'');
const wa = (p,txt)=>'https://wa.me/'+phoneDigits(p)+'?text='+encodeURIComponent(txt||'');
const sum = (a,f=x=>x)=>a.reduce((s,x)=>s+(Number(f(x))||0),0);
const byId = (arr,id)=>arr.find(x=>x.id===id);
let toastT; function toast(m){ let el=$('#toast'); if(!el){ el=document.createElement('div'); el.id='toast'; el.className='toast'; document.body.append(el);} el.textContent=m; el.hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>el.hidden=true,Math.max(2600,String(m).length*60)); }
const MODMAP = Object.fromEntries(MODULES.map(m=>[m.k,m]));
const METH = {cash:'Наличные', kaspi:'Kaspi', card:'Карта', cert:'Сертификат', bonus:'Бонусы'};
const STAT = {booked:['Записан','blue'], came:['Пришёл','warn'], paid:['Оплачен','ok'], cancel:['Отменён','bad'], noshow:['Не пришёл','bad']};
const REPEAT = {'Ногти':21,'Брови':28,'Стрижки':35,'Окрашивание':56,'Массаж':14,'SPA':30,'Лазер':35,'Косметология':30,'ТО':180,'Шины':180,'Персональные':7,'Группы':7,'Курсы':7,'Приём':180,'Стоматология':180};
const repeatDays = s=>num(s&&s.repeat)||REPEAT[s&&s.cat]||0;
function dueClients(){ const t=today(); const out=[]; const fut=new Set(S.d.appts.filter(a=>a.date>=t&&a.status==='booked').map(a=>a.clientId));
  const last={}; S.d.appts.filter(a=>a.status==='paid').forEach(a=>{ if(!last[a.clientId]||a.date>last[a.clientId].date) last[a.clientId]=a; });
  for(const [cid,a] of Object.entries(last)){ if(fut.has(cid)) continue; const sv=byId(S.d.services,a.serviceId); const r=repeatDays(sv); if(!r) continue; const due=addDays(a.date,r); if(due<=addDays(t,3)){ const c=byId(S.d.clients,cid); if(c) out.push({c,sv,last:a.date,due}); } }
  return out.sort((a,b)=>a.due.localeCompare(b.due)); }
const STAGES = [['new','Новая'],['talk','Переговоры'],['offer','Предложение'],['won','Успешно']];
const TCOLL = ['clients','staff','services','appts','payments','stock','certs','subs','reviews','deals','campaigns','branches'];
const L = {
  ru:{platform:'Платформа', biz:'Панель бизнеса', app:'Приложение клиента', cat:'Каталог', settings:'Настройки'},
  kk:{platform:'Платформа', biz:'Бизнес панелі', app:'Клиент қосымшасы', cat:'Каталог', settings:'Баптаулар'},
  en:{platform:'Platform', biz:'Business panel', app:'Client app', cat:'Catalog', settings:'Settings'},
};

/* ================= store: shared db or in-memory demo ================= */
const Store = {
  mode:'loading', db:null, mem:{}, lis:[], q:{},
  async init(){
    let db=null;
    try{ db = await Promise.race([ (window.claude&&window.claude.use)?window.claude.use('db'):Promise.resolve(null), new Promise(r=>setTimeout(()=>r(null),12000)) ]); }catch(e){ db=null; }
    if(db){ this.db=db; this.mode='db'; } else { this.mode='memory'; this.seedMemory(); }
  },
  seedMemory(){
    const t=today(); const demo=[['demo1','Салон красоты «Ару»','beauty'],['demo2','Массажный салон «Релакс»','massage'],['demo3','Сертификаты «Сюрприз»','certs']];
    for(const [id,name,n] of demo){ this.mem['tenants/'+id]={name,niche:n,plan:'biz',setup:'basic',modules:Object.fromEntries(NICHES[n].mods.map(k=>[k,true])),city:'Атырау',phone:'+7 701 000 00 00',owner:'Владелец',status:'active',color:NICHES[n].color,createdAt:t,hours:{from:9,to:21},loyaltyPct:5};
      for(const o of seedTenant(id,n,t,true)) this.mem[o.path]=o.data; }
  },
  coll(path){ const pre=path+'/'; return Object.entries(this.mem).filter(([k])=>k.startsWith(pre)&&!k.slice(pre.length).includes('/')).map(([k,v])=>({id:k.slice(pre.length),...v})); },
  emit(path){ const c=path.split('/').slice(0,-1).join('/'); this.lis.filter(l=>l.c===c).forEach(l=>l.cb(this.coll(c),false)); },
  sub(c, cb){
    if(this.mode==='db'){
      let done=false; const timer=setTimeout(()=>{ if(!done){ S.stale=true; render(); } },10000);
      const un=this.db.collection(c).onSnapshot(s=>{ if(!s.metadata.fromCache){ done=true; clearTimeout(timer); if(S.stale){S.stale=false;} } cb(s.docs.map(d=>({id:d.id,...d.data()})), s.metadata.fromCache); }, e=>{ done=true; clearTimeout(timer); console.warn('db',c,e&&e.code); if(e&&e.code==='revoked'){ S.readonly=true; render(); } });
      return ()=>{ clearTimeout(timer); un(); };
    }
    const l={c,cb}; this.lis.push(l); cb(this.coll(c),false); return ()=>{ this.lis=this.lis.filter(x=>x!==l); };
  },
  async retry(fn){ for(let i=0;;i++){ try{ return await fn(); }catch(e){ const c=e&&e.code; if(i<4&&(c==='resource_exhausted'||c==='unavailable')){ await new Promise(r=>setTimeout(r,600*(i+1)+Math.random()*400)); continue; } throw e; } } },
  chain(path, fn){ const p=(this.q[path]||Promise.resolve()).then(fn,fn); this.q[path]=p.catch(()=>{}); return p; },
  async set(path,data){
    if(this.mode==='db') return this.chain(path,()=>this.retry(()=>this.db.doc(path).set(JSON.parse(JSON.stringify(data))))).catch(err);
    this.mem[path]=JSON.parse(JSON.stringify(data)); this.emit(path);
  },
  async update(path,data){
    if(this.mode==='db') return this.chain(path,()=>this.retry(()=>this.db.doc(path).update(JSON.parse(JSON.stringify(data))))).catch(err);
    this.mem[path]={...(this.mem[path]||{}),...JSON.parse(JSON.stringify(data))}; this.emit(path);
  },
  async del(path){
    if(this.mode==='db') return this.chain(path,()=>this.retry(()=>this.db.doc(path).delete())).catch(err);
    delete this.mem[path]; this.emit(path);
  },
  async add(c,data){ const id=newId(); await this.set(c+'/'+id,data); return id; },
};
function err(e){ console.warn(e); const code=e&&e.code; if(code==='invalid_argument'){ S.readonly=true; toast('Нет прав на запись: попросите владельца дать доступ «Участник» или выше'); } else if(code==='quota_exceeded') toast('База демо заполнена: удалите лишние записи'); else toast('Не удалось сохранить, попробуйте ещё раз'); render(); throw e; }

/* ================= state & routing ================= */
const S = { tenants:[], tenantsLoaded:false, view:'admin', page:'overview', tid:null, d:{}, unsubs:[], date:today(), lang:'ru', q:'', period:'30', wiz:null, chat:[], bot:[], app:{}, stale:false, readonly:false, role:'owner' };
try{ S.lang = localStorage.getItem('aib-lang')||'ru'; }catch(e){}
TCOLL.forEach(c=>S.d[c]=[]);
const T = k=>(L[S.lang]||L.ru)[k]||L.ru[k];
const modName = m=>S.lang==='kk'?m.kk:S.lang==='en'?m.en:m.n;
const tenant = ()=>S.tenants.find(t=>t.id===S.tid);
const waNum = t=>{ let d=String((t&&t.phone)||'').replace(/\D/g,''); if(d.length===11&&d[0]==='8') d='7'+d.slice(1); if(d.length===10) d='7'+d; return d.length===11?d:''; };
function icsFile(ev, t){ const p=n=>String(n).padStart(2,'0'); const [h,m]=ev.time.split(':').map(Number); const st=new Date(ev.date+'T00:00:00'); st.setHours(h,m,0,0); const en=new Date(st.getTime()+(ev.dur||30)*60000);
  const f=d=>`${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`; const x=s=>String(s||'').replace(/[\\;,]/g,m=>'\\'+m).replace(/\n/g,' ');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//AiBastau//CRM//RU','BEGIN:VEVENT','UID:'+Date.now()+'@aibastau.kz','DTSTAMP:'+f(new Date()),'DTSTART:'+f(st),'DTEND:'+f(en),
    'SUMMARY:'+x(ev.title+(t?' · '+t.name:'')),'LOCATION:'+x([t&&t.city,t&&t.address].filter(Boolean).join(', ')),'DESCRIPTION:'+x(t&&t.phone?'Телефон: '+t.phone:''),
    'BEGIN:VALARM','TRIGGER:-PT2H','ACTION:DISPLAY','DESCRIPTION:'+x(ev.title),'END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n'); }
const has = k=>{ const t=tenant(); return !!(t&&t.modules&&t.modules[k]); };
const ROLEPAGES = {admin:['dash','calendar','clients','services','cash','stock','online','whatsapp','mailing','loyalty','certs','subs','reviews','deals','aibot','medcard','kaspi','shop','telegram'], master:['dash','calendar','clients','medcard','reviews','telegram']};
const allowed = k=>k==='more'||S.role==='owner'||(ROLEPAGES[S.role.startsWith('m:')?'master':S.role]||[]).includes(k);
const myStaff = ()=>S.role.startsWith('m:')?S.role.slice(2):null;
const ro = ()=>!!myStaff(); // мастер: смотрит и отмечает свои записи, но не создаёт клиентов, записи и отзывы
const niche = ()=>NICHES[(tenant()||{}).niche]||NICHES.beauty;

/* ---- аренда: правило неуплаты ---- */
function rentState(t){
  if(!t) return {k:'ok'}; if(t.status==='paused') return {k:'blocked',why:'pause'};
  if(t.status==='trial'||!t.paidUntil) return {k:'ok'};
  const late=Math.round((new Date(today()+'T12:00')-new Date(t.paidUntil+'T12:00'))/864e5);
  if(late>=4) return {k:'blocked',late}; if(late>=1) return {k:'readonly',late,left:4-late};
  if(late>=-4) return {k:'soon',left:-late}; return {k:'ok'};
}
const rentLocked = ()=>S.view==='biz'&&rentState(tenant()).k==='readonly';
const LOCKMSG='Аренда просрочена: панель только для просмотра. Владелец может оплатить счёт вверху страницы.';
const WRITE_ACT=new Set(['certPaid','certCancel','apStatus','delAppt','delClient','delDoc','delPay','redeemCert','useSub','dealMove','delDeal','delBranch','newAppt','payAppt','newCert','newSub','newReview','newDeal','newBranch','cashOp','stockMove','logoDel']);
function rentPill(t){ const r=rentState(t); return r.k==='blocked'?`<span class="pill bad">${r.why==='pause'?'на паузе':'доступ закрыт'}</span>`:r.k==='readonly'?`<span class="pill bad">просрочено ${r.late} дн., только просмотр</span>`:r.k==='soon'?`<span class="pill warn">оплата через ${r.left} дн.</span>`:''; }
function rentBanner(){ const t=tenant(); const r=rentState(t); const own=S.role==='owner'; const btn=own?`<button class="acc" data-act="rentPay">Оплатить через Kaspi</button>`:'';
  if(r.k==='readonly') return `<div class="rentBar bad"><span class="grow"><b>Аренда просрочена на ${r.late} дн.</b> Панель работает только для просмотра. Через ${r.left} дн. доступ и онлайн-запись закроются.</span>${btn}</div>`;
  if(r.k==='soon'&&own) return `<div class="rentBar"><span class="grow">Аренда оплачена до <b>${dt(t.paidUntil)}</b>${r.left?`, осталось ${r.left} дн`:', сегодня последний день'}. Счёт Kaspi уже выставлен.</span>${btn}</div>`;
  return ''; }
function lockScreen(){ const t=tenant(); const r=rentState(t); const pr=tenantPrice(t);
  return `<div class="lockWrap"><div class="card lock"><div class="lockIc" aria-hidden="true"></div><h1>Доступ к панели приостановлен</h1>
  <p>${r.why==='pause'?`Бизнес «${esc(t.name)}» поставлен на паузу. Чтобы вернуть доступ, напишите в AiBastau.`:`Аренда «${esc(t.name)}» была оплачена до ${dt(t.paidUntil)}. Все данные сохранены: клиенты, записи, касса. Оплатите счёт, и панель откроется сразу.`}</p>
  ${r.why==='pause'?'':`<div class="kpi hi" style="text-align:left"><span>К оплате за месяц</span><b>${money(pr.total)}</b></div><button class="pri" data-act="rentPay">Оплатить через Kaspi</button>`}
  ${supportWa()?`<div class="row" style="justify-content:center">${waSupport(r.why==='pause'?`Здравствуйте! Хочу вернуть доступ к CRM AiBastau для «${t.name}».`:`Здравствуйте! Вопрос по оплате аренды CRM AiBastau для «${t.name}».`)}</div>`:''}
  <p class="mut sm">Онлайн-запись для клиентов на это время тоже приостановлена.</p></div></div>`; }
async function extendPaid(id,amount,note,months=1,date){ const t=S.tenants.find(x=>x.id===id); const base=t.paidUntil&&t.paidUntil>today()?t.paidUntil:today(); const [y,m,d]=base.split('-').map(Number); const nx=ymd(new Date(y,m-1+Math.max(1,num(months)),d));
  await Store.add('billing',{tid:id,amount:num(amount),date:date||today(),note}); await Store.update('tenants/'+id,{paidUntil:nx,status:t.status==='paused'?'active':(t.status||'active')==='trial'?'active':t.status}); return nx; }
const brandOk = u=>typeof u==='string'&&/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(u);
function brandMark(t,cls='bm'){ return brandOk(t.logo)?`<img class="${cls}" src="${esc(t.logo)}" alt="">`:`<i class="${cls}" style="background:${esc(safeColor(t.color,'#3B4196'))}">${esc(String(t.name||'?').replace(/[^A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі0-9]/g,'').slice(0,1).toUpperCase())}</i>`; }
/* короткий адрес страницы записи: aibastau.kz/<slug> */
const TRANSLIT={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya',ә:'a',ғ:'g',қ:'q',ң:'n',ө:'o',ұ:'u',ү:'u',һ:'h',і:'i'};
const SLUG_RESERVED=['app','privacy','offer','consent','r','k','c','admin','api','www','index','assets','static','login','help','support','blog','demo'];
function slugify(name){ let s=String(name||''); const q=[...s.matchAll(/[«"„“]([^«»"„“”]+)[»"”“]/g)]; if(q.length) s=q[q.length-1][1];
  return s.toLowerCase().split('').map(ch=>ch in TRANSLIT?TRANSLIT[ch]:ch).join('').replace(/[^a-z0-9]+/g,'-').replace(/^-+/,'').slice(0,40).replace(/-+$/,''); }
function slugErr(s,id){ if(!s) return '';
  if(!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(s)) return 'Адрес страницы: только латинские буквы, цифры и дефис, от 3 до 40 знаков';
  if(SLUG_RESERVED.includes(s)) return 'Этот адрес занят системой, выберите другой';
  if((S.tenants||[]).some(t=>t.id!==id&&(t.slug===s||t.id===s))) return 'Такой адрес уже у другого бизнеса';
  return ''; }
function slugFree(base,id){ if(!base) return ''; if(!slugErr(base,id)) return base;
  for(let i=2;i<100;i++){ const s=base.slice(0,37).replace(/-+$/,'')+'-'+i; if(!slugErr(s,id)) return s; } return ''; }
const bookLink = id=>{ const t=(S.tenants||[]).find(x=>x.id===id), sl=(t&&t.slug)||'';
  if(!window.AIB_CFG) return 'https://aibastau.kz/'+(sl||'app/#c-'+id);
  return sl&&S.shortOk?location.origin+'/'+sl:location.origin+location.pathname+'#c-'+(sl||id); };
const anketaHash = c=>!c?'':window.AIB_CFG?(c.anketaToken?'f-'+c.anketaToken:''):'a-'+S.tid+'-'+c.id;
const poweredBy = ()=>`<div class="poweredBy">работает на <b>AiBastau</b></div>`;
let installHtml = ()=>'';

function go(hash){ if(location.hash==='#'+hash) route(); else location.hash=hash; }
function route(){ closeModal(); S.menu=false; S.gq='';
  const h=location.hash.slice(1); let m;
  if((m=h.match(/^b-([a-z0-9]+)-([a-z0-9]+)$/))){ S.view='biz'; openTenant(m[1]); S.page=m[2]; }
  else if((m=h.match(/^c-([a-z0-9]+)$/))){ S.view='client'; openTenant(m[1]); S.app={step:'home'}; }
  else if((m=h.match(/^a-([a-z0-9]+)-([a-z0-9]+)$/))){ S.view='client'; openTenant(m[1]); S.app={step:'anketa',cid:m[2]}; }
  else if(h==='k'){ S.view='catalog'; }
  else if(h==='login'){ S.view='login'; S.login={step:'phone'}; }
  else { S.view='admin'; S.page=(h.match(/^p-([a-z0-9]+)$/)||[])[1]||'overview'; if(S.page.startsWith('edit')){} }
  if(S.view!=='admin' && S.view!=='catalog' && S.view!=='login' && S.tenantsLoaded && !tenant()){ S.view='admin'; S.page='businesses'; }
  window.scrollTo(0,0); render();
}
function openTenant(id){
  if(S.tid===id) return; S.unsubs.forEach(u=>u()); S.unsubs=[]; S.tid=id; S.chat=[]; S.bot=[]; S.role=S.pendingRole||'owner'; S.pendingRole=null; TCOLL.forEach(c=>S.d[c]=[]);
  for(const c of TCOLL){ S.unsubs.push(Store.sub(`t/${id}/${c}`, rows=>{ S.d[c]=rows; schedule(); })); }
}
let rq; function schedule(){ if(rq) return; if(S.view==='client'&&S.app&&S.app.step==='anketa'&&document.getElementById('sig')){ S.dirty=true; return; } rq=requestAnimationFrame(()=>{ rq=null; render(); }); }

/* ================= derived data ================= */
function periodRange(p){ const t=today(); if(p==='today') return [t,t]; if(p==='7') return [addDays(t,-6),t]; if(p==='month') return [t.slice(0,8)+'01',t]; if(p==='all') return ['2000-01-01','2999-12-31']; return [addDays(t,-29),t]; }
function inR(d,[a,b]){ return d>=a&&d<=b; }
function clientStats(){
  const m={}; for(const a of S.d.appts){ if(a.status==='cancel') continue; const x=m[a.clientId]||(m[a.clientId]={visits:0,last:'',spent:0}); if(a.status==='paid'||a.status==='came'){ x.visits++; if(a.date>x.last) x.last=a.date; } }
  for(const p of S.d.payments){ if(p.type==='income'&&p.clientId){ const x=m[p.clientId]||(m[p.clientId]={visits:0,last:'',spent:0}); x.spent+=num(p.amount); if(!S.d.appts.length){ x.visits++; if(p.date>x.last)x.last=p.date; } } }
  return m;
}
function tenantPrice(t){
  const plan=PLANS.find(p=>p.k===t.plan)||PLANS[0];
  const paid=MODULES.filter(m=>m.p>0&&t.modules&&t.modules[m.k]).map(m=>m.p).sort((a,b)=>b-a);
  const extra=sum(paid.slice(plan.incl)); const setup=num(t.setupCustom)||(SETUP.find(s=>s.k===t.setup)||{p:0}).p;
  const list=plan.p+extra; const disc=num(t.discount); const total=num(t.customPrice)||Math.round(list*(1-disc/100)/500)*500;
  return {plan:plan.p, planName:plan.n, extra, list, disc, total, setup, custom:!!num(t.customPrice), inclUsed:Math.min(plan.incl,paid.length)};
}

/* ================= shell ================= */
function render(){
  const ae=document.activeElement; const fid=ae&&ae.id; const sel=fid&&ae.selectionStart!=null?[ae.selectionStart,ae.selectionEnd]:null;
  const app=$('#app');
  if(Store.mode==='loading'){ app.innerHTML=`<div class="loading"><div>${LOGO()}<p>Подключаю базу данных…</p></div></div>`; return; }
  let body='', bare=false;
  try{
    if(S.view==='admin'){ bare=true; body=shellHtml(adminSide(),adminBar(),adminTabs(),adminPage()); }
    else if(S.view==='catalog') body=`<main style="max-width:1100px;margin:0 auto">${catalogView()}</main>`;
    else if(S.view==='login'){ bare=true; body=`<main class="loginWrap">${loginSky()}<div class="loginSide">${loginView()}</div></main>`; }
    else if(!tenant()) body=`<div class="loading"><p>Загружаю бизнес…</p></div>`;
    else if(S.view==='biz'){ if(rentState(tenant()).k==='blocked') body=`<main class="solo">${lockScreen()}</main>`; else { bare=true; body=shellHtml(bizSide(),bizBar(),bizTabs(),rentBanner()+bizPage(),bnav()+(canBook()?`<button class="fab" data-act="newAppt" aria-label="Новая запись">${ic('plus')}</button>`:'')); } }
    else body=`<main style="max-width:1100px;margin:0 auto">${clientView()}</main>`;
  }catch(e){ console.error(e); body=`<main><div class="card"><h2>Ошибка отображения</h2><p class="mut">${esc(e.message)}</p></div></main>`; }
  app.innerHTML = (bare?'':topBar())+body;
  if(fid){ const el=document.getElementById(fid); if(el){ el.focus(); if(sel&&el.setSelectionRange) try{el.setSelectionRange(...sel);}catch(e){} } }
  afterRender();
}
function topBar(){
  const ts=S.tenants.slice().sort((a,b)=>String(a.name).localeCompare(b.name));
  const cur=S.tid||(ts[0]&&ts[0].id)||'';
  const st = Store.mode==='db' ? (S.readonly?`<span class="badge warn">Только просмотр</span>`:S.stale?`<span class="badge warn">Нет связи с базой</span>`:`<span class="dotOk" title="База подключена" role="img" aria-label="База подключена"></span>`) : `<span class="badge warn">Демо без сохранения</span>`;
  return `<div class="top"><a class="logo" href="#p-overview" style="color:inherit;text-decoration:none">${LOGO()}</a>
  <div class="seg" role="tablist">
    <button class="${S.view==='admin'?'on':''}" data-act="nav" data-h="p-overview">${T('platform')}</button>
    <button class="${S.view==='biz'?'on':''}" ${cur?`data-act="nav" data-h="b-${esc(cur)}-dash"`:'data-act="needBiz"'}>${T('biz')}</button>
    <button class="${S.view==='client'?'on':''}" ${cur?`data-act="nav" data-h="c-${esc(cur)}"`:'data-act="needBiz"'}>${T('app')}</button>
    <button class="${S.view==='catalog'?'on':''}" data-act="nav" data-h="k">${T('cat')}</button>
  </div>
  ${S.view!=='admin'&&S.view!=='catalog'&&S.view!=='login'&&ts.length?`<select id="tsel" aria-label="Бизнес">${ts.map(t=>`<option value="${esc(t.id)}" ${t.id===S.tid?'selected':''}>${esc(t.name)}</option>`).join('')}</select>`:''}
  ${S.view==='biz'&&tenant()?`<select id="role" aria-label="Кто вошёл"><option value="owner" ${S.role==='owner'?'selected':''}>Вход: владелец</option><option value="admin" ${S.role==='admin'?'selected':''}>Вход: администратор</option>${S.d.staff.filter(x=>x.active!==false).map(x=>`<option value="m:${esc(x.id)}" ${S.role==='m:'+x.id?'selected':''}>Вход: ${esc(x.name)}</option>`).join('')}</select>`:''}
  <span class="grow"></span><button class="topBtn ${S.view==='login'?'on':''}" data-act="nav" data-h="login">Вход</button>${st}
  <select id="lang" aria-label="Язык"><option value="ru" ${S.lang==='ru'?'selected':''}>RU</option><option value="kk" ${S.lang==='kk'?'selected':''}>KZ</option><option value="en" ${S.lang==='en'?'selected':''}>EN</option></select></div>`;
}
function navLink(h,label,on,extra=''){ return `<a href="#${h}" class="${on?'on':''}">${label}${extra}</a>`; }

/* ================= каркас: меню из 5 разделов ================= */
const ICO={
  today:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  journal:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  clients:'<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 19.5c.8-3.3 3.4-5.2 6.5-5.2s5.7 1.9 6.5 5.2"/><path d="M15.5 5.3a3.5 3.5 0 0 1 0 6.4M17.6 14.6c2 .7 3.3 2.4 3.9 4.9"/>',
  money:'<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  more:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  bell:'<path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  chat:'<path d="M4 18.5V6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H8z"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  sell:'<path d="M4 17l5-5 4 4 7-7"/><path d="M14 9h6v6"/>',
  store:'<path d="M4 9h16l-1-4H5z"/><path d="M5 9v10h14V9M9 19v-5h6v5"/>',
  puzzle:'<path d="M9 4h3a2 2 0 1 1 4 0h3v5a2 2 0 1 0 0 4v6h-6a2 2 0 1 0-4 0H4v-6a2 2 0 1 1 0-4V4z"/>',
  tag:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  present:'<path d="M3.5 9.5h17v4h-17zM5 13.5h14V20H5zM12 9.5V20"/><path d="M12 9.5C10 9.5 7.5 9 7.5 7a2 2 0 0 1 4-.5l.5 3 .5-3a2 2 0 0 1 4 .5c0 2-2.5 2.5-4.5 2.5"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4 5.3 5.3"/>',
  team:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.9-3.6 3.7-5.6 7-5.6s6.1 2 7 5.6"/>',
  send:'<path d="m21 3-7.5 18-3-7.5L3 10.5z"/><path d="M10.5 13.5 21 3"/>',
  spark:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  branch:'<circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="8" r="2.2"/><path d="M6 8.2v7.6M8.2 6h3.3a4.3 4.3 0 0 1 4.3 4.3"/>',
  box:'<path d="m3.5 7.5 8.5-4 8.5 4v9l-8.5 4-8.5-4z"/><path d="m3.5 7.5 8.5 4 8.5-4M12 11.5v9"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  star:'<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>',
  heart:'<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.5 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  card:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>',
  med:'<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  bot:'<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16.5h5"/>',
  ticket:'<path d="M3.5 8.5V6h17v2.5a2.5 2.5 0 0 0 0 5V16h-17v-2.5a2.5 2.5 0 0 0 0-5z"/><path d="M14 6v10"/>',
  receipt:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  logout:'<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>',
  help:'<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.8h.01"/>',
  eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  back:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
  download:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
};
const ic=(k,cls='')=>`<svg class="ic${cls?' '+cls:''}" viewBox="0 0 24 24" aria-hidden="true">${ICO[k]||''}</svg>`;
const MODICO={dash:'today',calendar:'journal',clients:'clients',staff:'team',services:'tag',cash:'money',stock:'box',medcard:'med',analytics:'chart',online:'link',whatsapp:'chat',mailing:'send',loyalty:'heart',certs:'present',subs:'ticket',reviews:'star',deals:'sell',aibot:'bot',ai:'spark',payroll:'receipt',kaspi:'card',branches:'branch',fiscal:'receipt',telegram:'send',shop:'store',settings:'gear',more:'more'};
// кольцо прогресса цели месяца; логотип пока просто надпись (бренд ещё выбирается)
const ring=(p,txt,label)=>{ const r=42, c=2*Math.PI*r, v=Math.max(0,Math.min(1,p)); return `<svg class="ring" viewBox="0 0 100 100" role="img" aria-label="${esc(label)}"><circle cx="50" cy="50" r="${r}" class="r-bg"/>${v>.004?`<circle cx="50" cy="50" r="${r}" class="r-fg" stroke-dasharray="${(c*v).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/>`:''}<text x="50" y="50" class="r-t" text-anchor="middle" dominant-baseline="central">${esc(txt)}</text></svg>`; };
const LOGO=()=>`<span class="wm">AiBastau</span>`;
const inits=s=>String(s||'').trim().split(/\s+/).filter(w=>/^[\p{L}\d]/u.test(w)).map(w=>w[0]).join('').slice(0,2).toUpperCase()||'•';
const first=s=>String(s||'').trim().split(/\s+/)[0]||'';
const plural=(n,a,b,c)=>{ n=Math.abs(n)%100; const m=n%10; return n>10&&n<20?c:m>1&&m<5?b:m===1?a:c; };
const WDL=['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
const MONG=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const wdLong=s=>{ const [y,m,d]=s.split('-').map(Number); return WDL[new Date(y,m-1,d).getDay()]; };
const dtLong=s=>{ if(!s) return ''; const [y,m,d]=s.split('-').map(Number); return d+' '+MONG[m-1]+(y!==new Date().getFullYear()?' '+y:''); };
const SECTIONS=[
  {k:'today',n:'Сегодня',nm:'Мой день',ico:'today',pages:['dash']},
  {k:'journal',n:'Журнал',ico:'journal',pages:['calendar','online','aibot']},
  {k:'clients',n:'Клиенты',ico:'clients',pages:['clients','medcard','loyalty','certs','subs','reviews','mailing','whatsapp','deals']},
  {k:'money',n:'Деньги',ico:'money',pages:['cash','analytics','payroll','kaspi','fiscal','stock','shop']},
  {k:'more',n:'Ещё',ico:'more',pages:['more','staff','services','telegram','ai','branches','settings']},
];
const SEC_L={kk:{today:'Бүгін',myday:'Менің күнім',journal:'Журнал',clients:'Клиенттер',money:'Қаржы',more:'Тағы'},en:{today:'Today',myday:'My day',journal:'Bookings',clients:'Clients',money:'Money',more:'More'}};
const TABN={dash:'Сводка',calendar:'Журнал',online:'Онлайн-запись',aibot:'ИИ-администратор',clients:'Все клиенты',medcard:'Медкарты',loyalty:'Бонусы',certs:'Сертификаты',subs:'Абонементы',reviews:'Отзывы',mailing:'Рассылки',whatsapp:'WhatsApp',deals:'Воронка',cash:'Касса',analytics:'Аналитика',payroll:'Зарплаты',kaspi:'Kaspi',fiscal:'Онлайн-касса',stock:'Склад',shop:'Витрина',more:'Все разделы',staff:'Сотрудники',services:'Услуги',telegram:'Telegram',ai:'ИИ-ассистент',branches:'Филиалы',settings:'Настройки'};
const tabName=k=>k==='settings'?T('settings'):S.lang==='ru'||!MODMAP[k]?TABN[k]||k:modName(MODMAP[k]);
const secName=s=>{ const k=s.k==='today'&&myStaff()?'myday':s.k; const L=SEC_L[S.lang]; return L?L[k]:k==='myday'?s.nm:s.n; };
const pageOk=k=>k==='more'||(k==='settings'||k==='dash'?allowed(k):has(k)&&allowed(k)); // «Сегодня» есть у всех: это домашний экран
const secOf=p=>(SECTIONS.find(s=>s.pages.includes(p))||SECTIONS[0]).k;
function secs(){ return SECTIONS.map(s=>({...s,list:s.pages.filter(pageOk)})).filter(s=>s.k==='more'?s.list.length>1:s.list.length).map(s=>({...s,first:s.list[0]})); }
const canBook=()=>has('calendar')&&!ro()&&S.view==='biz';
function navCounts(){ const t0=today(), me=myStaff();
  return {journal:S.d.appts.filter(a=>a.date===t0&&a.status!=='cancel'&&(!me||a.staffId===me)).length||'',
    clients:pageOk('certs')?S.d.certs.filter(c=>c.status==='pending').length||'':'',
    money:pageOk('stock')?S.d.stock.filter(i=>num(i.qty)<=num(i.min)).length||'':''}; }
function roleLabel(){ if(S.view==='admin') return 'Кабинет AiBastau'; const me=myStaff(); return me?(sName(me)+', '+String(niche().staffT).toLowerCase()):S.role==='admin'?'Администратор':'Владелец'; }
function meInitials(){ if(S.view==='admin') return 'AB'; const me=myStaff(); return inits(me?sName(me):S.role==='admin'?'Администратор':(tenant()||{}).owner||'Владелец'); }
function barStatus(){ return Store.mode==='memory'?`<span class="badge warn" title="Данные хранятся только в этой вкладке">Демо</span>`:S.stale?`<span class="badge warn">Нет связи</span>`:''; }
function barTools(){ return ''; }
const langSeg=()=>`<div class="segm" role="group" aria-label="Язык">${[['ru','RU'],['kk','ҚАЗ'],['en','EN']].map(([l,x])=>`<button class="${S.lang===l?'on':''}" data-act="setLang" data-l="${l}">${x}</button>`).join('')}</div>`;
const themeSeg=()=>{ const th=S.theme||'auto'; return `<div class="segm" role="group" aria-label="Тема">${[['auto','Авто'],['light','Светлая'],['dark','Тёмная']].map(([k,x])=>`<button class="${th===k?'on':''}" data-act="setTheme" data-t="${k}">${x}</button>`).join('')}</div>`; };
function applyTheme(){ const r=document.documentElement; if(S.theme==='light'||S.theme==='dark') r.dataset.theme=S.theme; else delete r.dataset.theme; }
try{ S.theme=localStorage.getItem('aib-theme')||'auto'; }catch(e){ S.theme='auto'; } applyTheme();
function tenantSelect(ts){ return ts.length>1?`<div class="ml">Бизнес</div><select id="tsel" aria-label="Бизнес">${ts.map(x=>`<option value="${esc(x.id)}" ${x.id===S.tid?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`:''; }
function menuHtml(){ const t=tenant(); const ts=S.tenants.slice().sort((a,b)=>String(a.name).localeCompare(b.name)); const cur=t||ts[0];
  return `<div class="menu" role="menu"><div class="mh"><b>${esc(roleLabel())}</b><span>${esc(t&&S.view==='biz'?t.name:'Платформа AiBastau')}</span></div>
  ${S.view==='biz'?tenantSelect(ts):''}
  ${S.view==='biz'&&t?`<div class="ml">Вход как (демо)</div><select id="role" aria-label="Кто вошёл"><option value="owner" ${S.role==='owner'?'selected':''}>Владелец</option><option value="admin" ${S.role==='admin'?'selected':''}>Администратор</option>${S.d.staff.filter(x=>x.active!==false).map(x=>`<option value="m:${esc(x.id)}" ${S.role==='m:'+x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`:''}
  <div class="ml">Открыть</div><a href="#p-overview" class="${S.view==='admin'?'on':''}">${ic('layers')}Кабинет AiBastau</a>
  ${cur?`<a href="#b-${esc(cur.id)}-dash" class="${S.view==='biz'?'on':''}">${ic('today')}Панель бизнеса</a><a href="#c-${esc(cur.id)}">${ic('eye')}Страница записи клиента</a>`:''}
  <a href="#k">${ic('store')}Каталог бизнесов</a><a href="#login">${ic('logout')}Экран входа</a>
  <hr><div class="ml">Язык</div>${langSeg()}<div class="ml">Тема</div>${themeSeg()}</div>`; }
const avatarBtn=()=>`<button class="avatar" data-act="menu" aria-haspopup="true" aria-expanded="${S.menu?'true':'false'}" aria-label="Профиль и настройки">${esc(meInitials())}</button>`;
function bizSide(){ const t=tenant(), n=niche(), cnt=navCounts(), cur=secOf(S.page);
  return `<aside class="side"><a class="sb-logo" href="#b-${esc(t.id)}-dash" aria-label="AiBastau: на главный экран">${LOGO()}</a>
  <button class="tcard" data-act="menu" aria-label="Бизнес и профиль">${brandMark(t)}<span><b>${esc(t.name)}</b><small>${esc(n.n)}</small></span></button>
  <nav class="snav" aria-label="Разделы">${secs().map(s=>`<a href="#b-${esc(t.id)}-${s.first}" class="${cur===s.k?'on':''}"${cur===s.k?' aria-current="page"':''}>${ic(s.ico)}<span>${esc(secName(s))}</span>${cnt[s.k]?`<small>${cnt[s.k]}</small>`:''}</a>`).join('')}</nav>
  <div class="sfoot"><span>${esc(roleLabel())}</span></div></aside>`; }
function bizTabs(){ const s=SECTIONS.find(x=>x.k===secOf(S.page)); const pages=s.pages.filter(pageOk); if(pages.length<2) return '';
  return `<nav class="tabs" aria-label="${esc(secName(s))}">${pages.map(k=>`<a href="#b-${esc(S.tid)}-${k}" class="${S.page===k?'on':''}"${S.page===k?' aria-current="page"':''}>${esc(tabName(k))}</a>`).join('')}</nav>`; }
function bizBar(){ const t=tenant();
  return `<header class="bar"><a class="bar-t" href="#b-${esc(t.id)}-dash">${brandMark(t)}<b>${esc(t.name)}</b></a>
  ${!myStaff()&&has('clients')?`<div class="bsearch" role="search">${ic('search')}<input id="gq" type="search" placeholder="Найти клиента: имя или телефон" value="${esc(S.gq||'')}" autocomplete="off" aria-label="Найти клиента"><kbd aria-hidden="true">/</kbd><div class="gqr" id="gqr" hidden></div></div>`:''}
  <span class="grow"></span>${barStatus()}
  ${canBook()?`<button class="acc bookBtn" data-act="newAppt">${ic('plus')}<span>${esc(niche().apptT)}</span></button>`:''}${barTools()}${avatarBtn()}${S.menu?menuHtml():''}</header>`; }
function bnav(){ const cur=secOf(S.page); return `<nav class="bnav" aria-label="Разделы">${secs().map(s=>`<a href="#b-${esc(S.tid)}-${s.first}" class="${cur===s.k?'on':''}"${cur===s.k?' aria-current="page"':''}>${ic(s.ico)}<span>${esc(secName(s))}</span></a>`).join('')}</nav>`; }
const ADMIN_P=[['overview','Обзор платформы','layers'],['leads','Продажи AiBastau','sell'],['businesses','Бизнесы','store'],['new','Подключить бизнес','plus'],['niches','Шаблоны ниш','puzzle'],['modules','Модули и тарифы','tag'],['pitch','Как показывать клиенту','eye']];
const admOn=k=>S.page===k||(k==='businesses'&&S.page.startsWith('edit'));
function adminSide(){ return `<aside class="side"><a class="sb-logo" href="#p-overview">${LOGO()}</a><div class="tcard" style="cursor:default"><span><b>Кабинет AiBastau</b><small>Бизнесы, модули и продажи</small></span></div>
  <nav class="snav" aria-label="Кабинет">${ADMIN_P.map(([k,n,i])=>`<a href="#p-${k}" class="${admOn(k)?'on':''}">${ic(i)}<span>${n}</span></a>`).join('')}</nav><div class="sfoot"><span>Команда AiBastau</span></div></aside>`; }
function adminTabs(){ return `<nav class="tabs adm" aria-label="Кабинет">${ADMIN_P.map(([k,n])=>`<a href="#p-${k}" class="${admOn(k)?'on':''}">${n}</a>`).join('')}</nav>`; }
function adminBar(){ return `<header class="bar"><a class="bar-t" href="#p-overview">${LOGO()}</a><span class="ttl">Кабинет AiBastau</span><span class="grow"></span>${barStatus()}${barTools()}${avatarBtn()}${S.menu?menuHtml():''}</header>`; }
const shellHtml=(side,bar,tabs,main,extra='')=>`<div class="shell">${side}<div class="col">${bar}${tabs}<main id="main">${main}</main></div></div>${extra}`;
function loginSky(){ return `<section class="loginSky"><div class="row sb"><a href="${PROD?'#login':'#p-overview'}" style="color:inherit;text-decoration:none">${LOGO()}</a><div class="lsw" role="group" aria-label="Язык">${[['ru','RU'],['kk','ҚАЗ'],['en','EN']].map(([l,x])=>`<button class="${S.lang===l?'on':''}" data-act="setLang" data-l="${l}" style="--tc:#0F1226">${x}</button>`).join('')}</div></div><div class="lsPrev" aria-hidden="true"><div class="lsCard"><div class="lsH"><b>Сегодня</b><span>4 записи · 38 000 ₸</span></div>${[['10:00','Ольга П.','Стрижка · Айгерим','Оплачен','ok'],['11:30','Светлана С.','Массаж спины · Дана','Пришла',''],['14:00','Алия К.','Маникюр · Мадина','Онлайн','new']].map(([t,n,d,st,k])=>`<div class="lsR"><i>${t}</i><span><b>${n}</b><small>${d}</small></span><em class="${k}">${st}</em></div>`).join('')}</div><div class="lsNote">${ic('bell')}<span><b>Новая онлайн-запись</b><small>ночью в 02:14 · Маникюр на 14:00</small></span></div></div><div><h2>Запись, клиенты и касса в одном месте.</h2><ul class="lsList"><li>${ic('link')}<span>Клиенты записываются сами по ссылке, даже ночью</span></li><li>${ic('journal')}<span>Журнал записей, касса и история каждого клиента</span></li><li>${ic('heart')}<span>Подскажем, кого из клиентов пора пригласить снова</span></li></ul></div></section>`; }
/* поиск клиента в верхней панели */
function gqHtml(q){ const ql=q.toLowerCase(), dg=phoneDigits(q); const L=S.d.clients.filter(c=>String(c.name||'').toLowerCase().includes(ql)||(dg.length>=3&&phoneDigits(c.phone).includes(dg))).slice(0,7);
  return L.length?L.map(c=>`<button data-act="gqOpen" data-id="${esc(c.id)}"><span class="av">${esc(inits(c.name))}</span><span><b>${esc(c.name)}</b><div class="mut sm">${esc(c.phone||'')}</div></span></button>`).join(''):`<div class="mut sm">Никого не нашли</div>`; }

/* ================= ADMIN ================= */
function adminPage(){
  if(!S.tenantsLoaded) return `<div class="loading"><p>Загружаю бизнесы…</p></div>`;
  const p=S.page;
  if(p==='businesses') return pBusinesses();
  if(p==='leads') return pLeads();
  if(p==='pitch') return pPitch();
  if(p==='new') return pWizard();
  if(p==='niches') return pNiches();
  if(p==='modules') return pModules();
  if(p.startsWith('edit')) return pEditTenant(p.slice(4));
  return pOverview();
}
function pOverview(){
  const ts=S.tenants; const act=ts.filter(t=>t.status!=='paused'&&!t.demo);
  const mrr=sum(act,t=>tenantPrice(t).total); const setup=sum(ts.filter(t=>!t.demo),t=>tenantPrice(t).setup);
  const nc={}; ts.forEach(t=>nc[t.niche]=(nc[t.niche]||0)+1);
  const mc={}; ts.forEach(t=>MODULES.filter(m=>m.p>0&&t.modules&&t.modules[m.k]).forEach(m=>mc[m.k]=(mc[m.k]||0)+1));
  const mx=Math.max(1,...Object.values(mc));
  return `<div class="ph"><div class="grow"><h1>Платформа AiBastau</h1><p>Все подключённые бизнесы, их модули и ежемесячный доход платформы.</p></div><button class="pri" data-act="nav" data-h="p-new">+ Подключить бизнес</button></div>
  <div class="grid g4" style="margin-bottom:14px">
    <div class="kpi hi"><span>Доход в месяц (MRR)</span><b>${money(mrr)}</b><em>по активным и пробным</em></div>
    <div class="kpi"><span>Бизнесов</span><b>${ts.length}</b><em>${act.length} активных</em></div>
    <div class="kpi"><span>Разовые подключения</span><b>${money(setup)}</b></div>
    <div class="kpi"><span>Средний чек аренды</span><b>${money(act.length?mrr/act.length:0)}</b></div>
  </div>
  <div class="grid g2">
    <div class="card"><h2>Популярные модули</h2>${Object.keys(mc).length?`<div class="bars">${Object.entries(mc).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="bar"><span>${esc(MODMAP[k].n)}</span><i style="width:${v/mx*100}%"></i><b>${v}</b></div>`).join('')}</div>`:'<p class="mut">Пока нет подключённых модулей</p>'}</div>
    <div class="card"><h2>Бизнесы по нишам</h2>${ts.length?`<div class="bars">${Object.entries(nc).map(([k,v])=>`<div class="bar"><span>${esc((NICHES[k]||{}).n||k)}</span><i style="width:${v/ts.length*100}%;background:${(NICHES[k]||{}).color}"></i><b>${v}</b></div>`).join('')}</div>`:'<p class="mut">Подключите первый бизнес</p>'}</div>
  </div>
  ${(()=>{ const od=ts.filter(t=>t.status!=='paused'&&t.status!=='trial'&&(!t.paidUntil||t.paidUntil<today())); const col=sum((S.billing||[]).filter(b=>b.date.slice(0,7)===today().slice(0,7)),b=>b.amount);
    return `<div class="grid g2" style="margin-top:14px"><div class="card"><h2>Собрано в этом месяце</h2><b style="font-size:26px">${money(col)}</b><p class="mut sm">Подключения и аренда, отмеченные в карточках бизнесов</p></div><div class="card"><h2>Нужно напомнить об оплате · ${od.length}</h2>${od.map(t=>`<div class="row sb" style="padding:6px 0;border-bottom:1px solid var(--line)"><a href="#p-edit${esc(t.id)}">${esc(t.name)}</a><span>${t.paidUntil?'до '+dt(t.paidUntil):'не оплачен'} · ${money(tenantPrice(t).total)}</span></div>`).join('')||'<p class="mut">Все оплатили</p>'}</div></div>`; })()}
  <div class="card" style="margin-top:14px"><h2>Последние подключения</h2>${tenantTable(ts.slice().sort((a,b)=>String(b.createdAt).localeCompare(a.createdAt)).slice(0,6))}</div>`;
}
function tenantTable(ts){
  if(!ts.length) return `<div class="empty">Бизнесов пока нет. <a href="#p-new">Подключить первый</a></div>`;
  return `<div class="scroll"><table class="stack"><thead><tr><th>Бизнес</th><th>Ниша</th><th>Тариф</th><th>Модули</th><th>В месяц</th><th>Статус</th><th></th></tr></thead><tbody>${ts.map(t=>{ const pr=tenantPrice(t); const n=NICHES[t.niche]||{}; const cnt=MODULES.filter(m=>t.modules&&t.modules[m.k]).length;
    return `<tr><td><b>${esc(t.name)}</b>${t.demo?' <span class="pill">демо</span>':''}<div class="mut sm">${esc(t.city||'')}</div></td><td>${esc(n.n||t.niche)}</td><td>${esc(pr.planName)}</td><td>${cnt} из ${MODULES.length}</td><td class="nowrap">${money(pr.total)}</td><td>${statusPill(t.status)}</td>
    <td class="nowrap"><button class="sm" data-act="nav" data-h="p-edit${esc(t.id)}">Настроить</button> <button class="sm pri" data-act="nav" data-h="b-${esc(t.id)}-dash">Панель</button></td></tr>`; }).join('')}</tbody></table></div>`;
}
function statusPill(s){ return s==='active'?'<span class="pill ok">Активен</span>':s==='paused'?'<span class="pill bad">Пауза</span>':'<span class="pill warn">Пилот</span>'; }
const LSTAGES=[['new','Новый лид'],['demo','Показали демо'],['kp','Отправили КП'],['won','Подключён'],['lost','Отказ']];
function pPitch(){
  const T=(S.tenants.find(t=>t.id==='demo2')||S.tenants.find(t=>t.niche==='massage')||S.tenants[0]||{}).id||'';
  const steps=[
   ['Начните с боли','Спросите: «Сколько клиентов в месяц не приходят? Кто отвечает в WhatsApp ночью? Сколько вы теряете на неявках?» Запишите цифры, они понадобятся для цены.',''],
   ['Журнал записи',`Покажите день по мастерам. Перетащите запись на другое время, нажмите на пустую ячейку и запишите клиента. Скажите: «Это заменяет тетрадь и WhatsApp администратора».`,`b-${T}-calendar`],
   ['Клиент записывается сам',`Откройте приложение клиента и запишитесь с телефона владельца. Покажите предоплату через Kaspi: «Неявки падают, потому что клиент уже заплатил».`,`c-${T}`],
   ['ИИ-администратор 24/7',`Напишите боту «хочу на массаж завтра вечером». Он сам найдёт время и запишет. «Пока вы спите, бот записывает».`,`b-${T}-aibot`],
   ['Деньги владельца',`Сводка, касса, зарплаты мастеров по проценту, отчёт дня в WhatsApp. «Видите выручку с телефона, не приезжая в салон».`,`b-${T}-dash`],
   ['Возврат клиентов',`«Пора пригласить снова» и автоматизации: напоминания, отзывы, дни рождения. «Это дополнительные записи без рекламы».`,`b-${T}-whatsapp`],
   ['Сертификаты и абонементы',`Продажа подарочных сертификатов и абонементов, проверка остатка клиентом. «Деньги вперёд, особенно перед праздниками».`,`b-${T}-certs`],
   ['Цена и подключение',`Соберите модули под бизнес в конструкторе, покажите цену и отправьте КП в WhatsApp прямо с телефона. Гарантия возврата 14 дней.`,`p-edit${T}`]];
  const obj=[['«Дорого»','Посчитайте вместе: одна неявка в день по 10 000 ₸ это 300 000 ₸ в месяц. Предоплата и напоминания закрывают большую часть, аренда окупается в первую неделю.'],
   ['«У нас уже YCLIENTS или Altegio»','Мы настраиваем под нишу, переносим базу сами, даём ИИ-администратора на русском и казахском и Kaspi. Плюс живая поддержка в Казахстане.'],
   ['«Мы ведём в тетради, нам нормально»','Покажите отчёт дня и «Кого вернуть»: в тетради этого не видно. Предложите 14 дней с гарантией возврата.'],
   ['«Мастера не будут пользоваться»','Мастер видит только свой график с телефона, вход по SMS. Ничего лишнего, обучение 15 минут.'],
   ['«А если перестанем платить?»','Данные остаются, 3 дня панель только для просмотра, потом пауза. Оплатили, и всё сразу открылось.']];
  return `<div class="ph"><div class="grow"><h1>Как показывать клиенту</h1><p>Сценарий демо на 10 минут на примере массажного салона «Релакс». Каждая кнопка открывает нужный экран.</p>${T?'':`<div class="note" style="margin-top:8px">Кнопки «Открыть» заработают, когда появится хотя бы один бизнес. Подключите массажный салон с галочкой «Заполнить демо-клиентами и записями». <button class="pri sm" data-act="nav" data-h="p-new">Подключить демо-бизнес</button></div>`}</div></div>
  <div class="grid" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);align-items:start"><div class="card"><ol class="pitch">${steps.map(([h,t,l],i)=>`<li><div class="grow"><b>${esc(h)}</b><p>${esc(t)}</p></div>${l&&(T||l==='p-leads')?`<button data-act="nav" data-h="${esc(l)}">Открыть</button>`:''}</li>`).join('')}</ol></div>
  <div class="card"><h2>Возражения</h2>${obj.map(([q,a])=>`<details class="obj"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
  <h2 style="margin-top:18px">После встречи</h2><ol class="sm"><li>Заведите лид в «Продажи AiBastau» со следующим шагом и датой.</li><li>Отправьте КП из кабинета бизнеса.</li><li>После оплаты нажмите «Подключить» в карточке лида.</li></ol>
  <div class="row"><button data-act="nav" data-h="p-leads">Открыть продажи</button></div></div></div>`;
}
function pLeads(){
  const L=S.leads||[]; const avg=S.tenants.length?Math.round(sum(S.tenants,t=>tenantPrice(t).total)/S.tenants.length/1000)*1000:49000;
  const act=L.filter(l=>!['won','lost'].includes(l.stage||'new')); const won=L.filter(l=>l.stage==='won').length; const closed=won+L.filter(l=>l.stage==='lost').length;
  const today0=today(); const overdue=act.filter(l=>l.nextDate&&l.nextDate<=today0);
  return `<div class="ph"><div class="grow"><h1>Продажи AiBastau</h1><p>Бизнесы, которым мы продаём CRM: от первого контакта до подключения. Нажмите «Подключить», и мастер подключения заполнится сам.</p></div><button class="pri" data-act="newLead">+ Лид</button></div>
  <div class="grid g4" style="margin-bottom:14px"><div class="kpi hi"><span>В работе</span><b>${act.length}</b></div><div class="kpi"><span>Подключено из лидов</span><b>${won}</b><em>${closed?Math.round(won/closed*100)+'% конверсия':'пока нет закрытых'}</em></div>
   <div class="kpi"><span>Потенциал в месяц</span><b>${money(act.length*avg)}</b><em>по среднему чеку ${money(avg)}</em></div><div class="kpi"><span>Сегодня связаться</span><b>${overdue.length}</b></div></div>
  ${overdue.length?`<div class="note" style="margin-bottom:14px">Пора связаться: ${overdue.map(l=>`<b>${esc(l.name)}</b> (${esc(l.next||'следующий шаг')})`).join(', ')}</div>`:''}
  <div class="kan" style="grid-template-columns:repeat(5,minmax(200px,1fr))">${LSTAGES.map(([k,n],i)=>{ const it=L.filter(l=>(l.stage||'new')===k).sort((a,b)=>String(a.nextDate||'9').localeCompare(String(b.nextDate||'9'))); return `<div class="lane"><div class="row sb"><b>${n}</b><span class="mut sm">${it.length}</span></div>${it.map(l=>`<div class="it">
    <div class="row sb"><b class="click" data-act="editLead" data-id="${esc(l.id)}" style="cursor:pointer">${esc(l.name)}</b>${l.nextDate&&l.nextDate<=today0&&!['won','lost'].includes(k)?'<span class="pill warn">сегодня</span>':''}</div>
    <div class="mut sm">${esc((NICHES[l.niche]||{}).n||'')}${l.city?' · '+esc(l.city):''}</div>${l.contact||l.phone?`<div class="sm">${esc(l.contact||'')} ${l.phone?`<a href="${esc(wa(l.phone,'Здравствуйте! Это AiBastau, по поводу CRM для «'+l.name+'».'))}" target="_blank" rel="noopener">WhatsApp</a>`:''}</div>`:''}
    ${l.next&&!['won','lost'].includes(k)?`<div class="sm" style="margin-top:4px">→ ${esc(l.next)}${l.nextDate?' · '+dt(l.nextDate):''}</div>`:''}
    <div class="row sb" style="margin-top:6px"><span>${i>0?`<button class="sm" data-act="leadMove" data-id="${esc(l.id)}" data-to="${LSTAGES[i-1][0]}" aria-label="Назад">←</button>`:''} ${i<3?`<button class="sm" data-act="leadMove" data-id="${esc(l.id)}" data-to="${LSTAGES[i+1][0]}" aria-label="Дальше">→</button>`:''}</span>
    ${k==='won'&&l.tid?`<a class="sm" href="#p-edit${esc(l.tid)}">Кабинет</a>`:k!=='lost'&&k!=='won'?`<button class="sm acc" data-act="leadConvert" data-id="${esc(l.id)}">Подключить</button>`:''}</div></div>`).join('')}</div>`; }).join('')}</div>
  <p class="mut sm">Лиды видит вся команда AiBastau. «Отказ»: перенесите карточку туда кнопкой в форме лида, чтобы вернуться к нему позже.</p>`;
}
function leadModal(l){ const isNew=!l.id; modal(mh(isNew?'Новый лид':esc(l.name))+`<form class="fm" data-form="lead" data-id="${esc(l.id||'')}">
  <div class="two"><label>Бизнес<input name="name" value="${esc(l.name||'')}" required></label><label>Ниша<select name="niche">${Object.entries(NICHES).map(([k,x])=>`<option value="${k}" ${k===(l.niche||'massage')?'selected':''}>${esc(x.n)}</option>`).join('')}</select></label></div>
  <div class="two"><label>Контакт (имя)<input name="contact" value="${esc(l.contact||'')}"></label><label>Телефон<input name="phone" value="${esc(l.phone||'')}" inputmode="tel"></label></div>
  <div class="two"><label>Город<input name="city" value="${esc(l.city||'Атырау')}"></label><label>Откуда<select name="source">${['Instagram','Знакомые','Холодный звонок','2GIS','Рекомендация','Сайт'].map(x=>`<option ${x===l.source?'selected':''}>${x}</option>`).join('')}</select></label></div>
  <div class="two"><label>Следующий шаг<input name="next" value="${esc(l.next||'')}" placeholder="Показать демо, отправить КП"></label><label>Когда<input type="date" name="nextDate" value="${esc(l.nextDate||today())}"></label></div>
  <label>Заметка<textarea name="note">${esc(l.note||'')}</textarea></label>
  <div class="row"><button class="pri">${isNew?'Добавить':'Сохранить'}</button>${!isNew&&l.stage!=='lost'?`<button type="button" data-act="leadMove" data-id="${esc(l.id)}" data-to="lost">В отказ</button>`:''}<span class="grow"></span>${!isNew?`<button type="button" class="ghost danger" data-act="delLead" data-id="${esc(l.id)}">Удалить</button>`:''}</div></form>`); }
function pBusinesses(){
  return `<div class="ph"><div class="grow"><h1>Бизнесы</h1><p>Каждый бизнес видит только свои данные и только включённые для него модули.</p></div><button class="pri" data-act="nav" data-h="p-new">+ Подключить бизнес</button></div><div class="card">${tenantTable(S.tenants)}</div>`;
}
function nicheCards(sel,act){ return `<div class="niches">${Object.entries(NICHES).map(([k,n])=>`<button class="niche ${sel===k?'on':''}" data-act="${act}" data-k="${k}"><i style="background:${n.color}">${n.icon}</i>${esc(n.n)}<div class="mut sm" style="font-weight:500">${n.mods.length} модулей</div></button>`).join('')}</div>`; }
function modToggles(mods, act){
  return Object.entries(GROUPS).map(([g,gn])=>`<h3 style="margin-top:16px">${gn}</h3><div class="mods">${MODULES.filter(m=>m.g===g).map(m=>`<label class="mod ${mods[m.k]?'on':''}"><input type="checkbox" data-act="${act}" data-k="${m.k}" ${mods[m.k]?'checked':''}><div><b>${esc(modName(m))}</b><span>${esc(m.d)}${STAGE2[m.k]?' Интеграция подключается на этапе 2.':''}</span></div><em>${m.p?money(m.p):'в тарифе'}</em></label>`).join('')}</div>`).join('');
}
function priceBox(t){
  const pr=tenantPrice(t); const plan=PLANS.find(p=>p.k===t.plan)||PLANS[0];
  return `<div class="card" style="position:sticky;top:76px"><h2>Стоимость для клиента</h2>
  <div class="bars" style="gap:10px">
  <div class="row sb"><span>Тариф «${esc(plan.n)}»</span><b>${money(pr.plan)}</b></div>
  <div class="row sb"><span>Модули сверх тарифа</span><b>${money(pr.extra)}</b></div>
  ${plan.incl&&plan.incl<99?`<div class="mut sm">В тариф входят ${plan.incl} модуля, использовано ${pr.inclUsed}</div>`:''}
  ${pr.disc&&!pr.custom?`<div class="row sb"><span>Скидка ${pr.disc}%</span><b>−${money(pr.list-pr.total)}</b></div>`:''}${pr.custom?`<div class="row sb"><span>Индивидуальная цена</span><b>вместо ${money(pr.list)}</b></div>`:''}
  <div class="kpi hi"><span>Итого в месяц</span><b>${money(pr.total)}</b></div>
  <div class="row sb"><span>Разовое подключение</span><b>${money(pr.setup)}</b></div>
  <div class="row sb"><span>Первый платёж</span><b>${money(pr.setup+pr.total)}</b></div></div>
  ${t.id?`<button style="width:100%;margin-top:12px" data-act="kp" data-id="${esc(t.id)}">Коммерческое предложение</button>`:''}</div>`;
}
function pWizard(){
  const w=S.wiz||(S.wiz={step:1,niche:'',name:'',city:'Атырау',phone:'',owner:'',plan:'biz',setup:'basic',modules:{},demo:true});
  const steps=['Ниша','Данные','Модули и тариф'];
  const head=`<div class="ph"><div class="grow"><h1>Подключить бизнес</h1><p>Шаг ${w.step} из 3: ${steps[w.step-1]}</p></div>${w.step>1?'<button data-act="wizBack">← Назад</button>':''}</div>`;
  if(w.step===1) return head+`<div class="card"><h2>Выберите нишу: шаблон сам включит нужные модули, услуги и роли</h2>${nicheCards(w.niche,'wizNiche')}</div>`;
  if(w.step===2) return head+`<form class="card fm" data-form="wiz2" style="max-width:640px"><div class="two"><label>Название бизнеса<input name="name" required value="${esc(w.name)}" placeholder="Салон «Аружан»"></label><label>Город<input name="city" value="${esc(w.city)}"></label></div>
    <div class="two"><label>Владелец<input name="owner" value="${esc(w.owner)}"></label><label>Телефон / WhatsApp<input name="phone" value="${esc(w.phone)}" placeholder="+7 7__ ___ __ __"></label></div>
    <label>Адрес страницы записи<div class="slugIn"><span>aibastau.kz/</span><input name="slug" value="${esc(w.slug||'')}" placeholder="подберу из названия" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="40"></div></label>
    <label class="row" style="color:var(--ink)"><input type="checkbox" name="demo" ${w.demo?'checked':''} style="width:20px;height:20px"> Заполнить демо-клиентами и записями (для показа клиенту)</label>
    <div class="row"><button class="pri">Дальше: модули →</button></div></form>`;
  const fake={plan:w.plan,setup:w.setup,modules:w.modules,discount:w.discount||0};
  return head+`${w.slug?`<p class="mut sm" id="wizSlug" style="margin:-6px 0 12px">Страница записи: <b style="color:var(--ink)">aibastau.kz/${esc(w.slug)}</b></p>`:''}<div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,300px);align-items:start">
  <div><div class="card"><h2>Тариф</h2><div class="mods">${PLANS.map(p=>`<label class="mod ${w.plan===p.k?'on':''}"><input type="radio" name="plan" data-act="wizPlan" data-k="${p.k}" ${w.plan===p.k?'checked':''}><div><b>${p.n}</b><span>${p.d}</span></div><em>${money(p.p)}</em></label>`).join('')}</div>
  <h3 style="margin-top:14px">Подключение</h3><div class="mods">${SETUP.map(p=>`<label class="mod ${w.setup===p.k?'on':''}"><input type="radio" name="setup" data-act="wizSetup" data-k="${p.k}" ${w.setup===p.k?'checked':''}><div><b>${p.n}</b><span>${p.d}</span></div><em>${money(p.p)}</em></label>`).join('')}</div></div>
  <div class="card" style="margin-top:14px"><div class="row sb"><h2 style="margin:0">Модули для «${esc(NICHES[w.niche].n)}»</h2><button class="sm" data-act="wizAll">Отметить шаблон ниши</button></div>${modToggles(w.modules,'wizMod')}</div></div>
  <div>${priceBox(fake)}<label class="card fm" style="margin-top:12px;display:grid;gap:4px;font-size:13px;color:var(--mut);font-weight:600">Скидка, %<input type="number" id="wizDisc" min="0" max="90" value="${esc(w.discount||0)}"></label><button class="pri" style="width:100%;margin-top:12px;min-height:48px" data-act="wizCreate" ${S.busy?'disabled':''}>${S.busy?esc(S.busy):'Создать кабинет бизнеса'}</button></div></div>`;
}
function pEditTenant(id){
  const t=S.tenants.find(x=>x.id===id); if(!t) return `<div class="empty">Бизнес не найден. <a href="#p-businesses">К списку</a></div>`;
  const n=NICHES[t.niche]||NICHES.beauty;
  return `<div class="ph"><div class="grow"><h1>${esc(t.name)}</h1><p>${esc(n.n)} · ${esc(t.city||'')} · подключён ${dt(t.createdAt)}</p></div><button data-act="nav" data-h="c-${esc(t.id)}">Приложение клиента</button><button class="pri" data-act="nav" data-h="b-${esc(t.id)}-dash">Войти в панель →</button></div>
  <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,300px);align-items:start"><div>
  <form class="card fm" data-form="tenantInfo" data-id="${esc(t.id)}"><h2>Данные бизнеса</h2>
   <div class="two"><label>Название<input name="name" value="${esc(t.name)}"></label><label>Город<input name="city" value="${esc(t.city||'')}"></label></div>
   <div class="two"><label>Владелец<input name="owner" value="${esc(t.owner||'')}"></label><label>Телефон<input name="phone" value="${esc(t.phone||'')}"></label></div>
   <label>Адрес страницы записи<div class="slugIn"><span>aibastau.kz/</span><input name="slug" value="${esc(t.slug||'')}" placeholder="${esc(slugFree(slugify(t.name),t.id)||'например, relax')}" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="40"></div><span class="mut sm" style="font-weight:400">Латиницей, его клиенты увидят в ссылке на запись. Пусто = ссылка по коду.</span></label>
   <div class="two"><label>Ниша<select name="niche">${Object.entries(NICHES).map(([k,x])=>`<option value="${k}" ${k===t.niche?'selected':''}>${esc(x.n)}</option>`).join('')}</select></label><label>Статус<select name="status">${[['trial','Пилот / показ'],['active','Активен'],['paused','Пауза (не оплачен)']].map(([k,x])=>`<option value="${k}" ${k===t.status?'selected':''}>${x}</option>`).join('')}</select></label></div>
   <div class="two"><label>Тариф<select name="plan">${PLANS.map(p=>`<option value="${p.k}" ${p.k===t.plan?'selected':''}>${p.n} · ${money(p.p)}</option>`).join('')}</select></label><label>Подключение<select name="setup">${SETUP.map(p=>`<option value="${p.k}" ${p.k===t.setup?'selected':''}>${p.n} · ${money(p.p)}</option>`).join('')}</select></label></div>
   <div class="two"><label>Скидка, %<input type="number" name="discount" min="0" max="90" value="${esc(t.discount||0)}"></label><label>Индивидуальная цена в месяц, ₸ (пусто = по прайсу)<input type="number" name="customPrice" value="${esc(t.customPrice||'')}"></label></div>
   <div class="two"><label>Цена подключения, ₸ (пусто = по прайсу)<input type="number" name="setupCustom" value="${esc(t.setupCustom||'')}"></label><label>Оплачено до<input type="date" name="paidUntil" value="${esc(t.paidUntil||'')}"></label></div>
   <div class="two"><label>Цвет бренда<input type="color" name="color" value="${esc(t.color||n.color)}" style="height:44px"></label><label>Часы работы<div class="row"><input name="from" type="number" min="0" max="23" value="${hFrom(t)}" style="width:80px"> – <input name="to" type="number" min="1" max="24" value="${hTo(t)}" style="width:80px"></div></label></div>
   ${logoField(t)}
   <div class="row"><button class="pri">Сохранить</button></div></form>
  <div class="card" style="margin-top:14px"><div class="row sb"><h2 style="margin:0">Конструктор модулей</h2><button class="sm" data-act="applyNiche" data-id="${esc(t.id)}">Сбросить к шаблону ниши</button></div><p class="mut sm">Включение и выключение срабатывает сразу: модуль появляется или исчезает в панели бизнеса. Данные модуля при выключении сохраняются.</p>${modToggles(t.modules||{},'tMod')}</div>
  <div class="card" style="margin-top:14px"><div class="row sb"><h2 style="margin:0">Оплаты аренды</h2><button class="sm acc" data-act="billPay" data-id="${esc(t.id)}">+ Оплата за месяц</button></div>
   <p class="mut sm">Оплачено до: <b>${t.paidUntil?dt(t.paidUntil):'нет оплат'}</b> ${rentPill(t)}</p><p class="mut sm" style="margin-top:-4px">Правило: 3 дня после даты оплаты панель работает только для просмотра, на 4-й день доступ и онлайн-запись закрываются. После оплаты всё открывается сразу.</p>
   ${(S.billing||[]).filter(b=>b.tid===t.id).sort((a,b)=>b.date.localeCompare(a.date)).map(b=>`<div class="row sb" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${dt(b.date)} · ${esc(b.note||'')}</span><b>${money(b.amount)}</b></div>`).join('')||'<p class="mut">Оплат ещё не было</p>'}</div>
  <div class="card" style="margin-top:14px"><h2>Данные</h2><div class="row"><button data-act="seedT" data-id="${esc(t.id)}" data-demo="0" ${S.busy?'disabled':''}>Загрузить услуги и сотрудников ниши</button><button data-act="seedT" data-id="${esc(t.id)}" data-demo="1" ${S.busy?'disabled':''}>Добавить демо-клиентов и записи</button><button class="danger" data-act="delTenant" data-id="${esc(t.id)}" ${S.busy?'disabled':''}>Удалить бизнес</button></div>${S.busy?`<p class="mut">${esc(S.busy)}</p>`:''}</div>
  </div><div>${priceBox(t)}</div></div>`;
}
function logoField(t){ return `<div class="logoField">${brandMark(t,'bm lg')}<div class="grow"><b class="sm">Логотип</b><div class="mut sm">Виден в панели, приложении клиента и каталоге. Квадратный PNG или JPG.</div></div><label class="btnLike">Загрузить<input type="file" accept="image/png,image/jpeg,image/webp" data-logo="${esc(t.id)}" hidden></label>${brandOk(t.logo)?`<button type="button" class="ghost sm" data-act="logoDel" data-id="${esc(t.id)}">Убрать</button>`:''}</div>`; }
function tsv(rows){ return rows.map(r=>r.map(x=>String(x??'').replace(/[\t\n\r]+/g,' ')).join('\t')).join('\n'); }
function exportModal(title,rows){ S.lastExport={title:title.replace(/ в Excel$/,''),rows}; modal(mh(esc(title))+`<p class="mut sm" style="margin-top:0">${rows.length-1} строк. Нажмите «Скопировать» и вставьте в Excel или Google Таблицы: колонки разложатся сами.</p><textarea id="expText" readonly style="height:240px;font-family:ui-monospace,monospace;font-size:12px;white-space:pre">${esc(tsv(rows))}</textarea><div class="row">${PROD?'<button class="pri" data-act="xlsxLast">Скачать .xlsx</button>':''}<button class="${PROD?'':'pri'}" data-act="copyField" data-f="expText">Скопировать</button></div>`,true); }
function parseImport(text){ const out=[]; for(const line of String(text).split(/\r?\n/)){ if(!line.trim()) continue; const c=line.split(/\t|;/).map(x=>x.trim()); const ph=c.find(x=>phoneDigits(x).length>=10&&phoneDigits(x).length<=12); const name=c.find(x=>x&&x!==ph&&/[A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]/.test(x)); if(!ph||!name) continue;
  const bd=c.find(x=>/^\d{1,2}[.\/-]\d{1,2}[.\/-]\d{4}$|^\d{4}-\d{2}-\d{2}$/.test(x)); let birthday=''; if(bd){ if(/^\d{4}-/.test(bd)) birthday=bd; else { const [d,m,y]=bd.split(/[.\/-]/); birthday=`${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`; } }
  const rest=c.filter(x=>x&&x!==ph&&x!==name&&x!==bd).join(', '); let p=phoneDigits(ph); if(p.length===11&&p[0]==='8') p='7'+p.slice(1); if(p.length===10) p='7'+p;
  out.push({name,phone:'+'+p.slice(0,1)+' '+p.slice(1,4)+' '+p.slice(4,7)+' '+p.slice(7,9)+' '+p.slice(9,11),birthday,note:rest}); } return out; }
function pNiches(){
  return `<div class="ph"><div class="grow"><h1>Шаблоны ниш</h1><p>Шаблон задаёт термины («мастер», «врач», «тренер»), стартовый прайс, роли и набор модулей. Новую нишу добавляем за вечер. «Открыть демо» создаёт пример бизнеса этой ниши с клиентами и записями, чтобы показать владельцу.</p></div></div>${S.busy?`<div class="note" style="margin-bottom:12px"><b>${esc(S.busy)}</b> Не закрывайте страницу, это займёт до минуты.</div>`:''}
  <div class="grid g2">${Object.entries(NICHES).map(([k,n])=>`<div class="card"><div class="row"><span class="niche" style="padding:0;border:0;min-height:0;background:none"><i style="background:${n.color};margin:0">${n.icon}</i></span><div><h2 style="margin:0">${esc(n.n)}</h2><span class="mut sm">${esc(n.staffTs)} · ${esc(n.apptT)} · ${esc(n.clientT)}</span></div></div>
  <p class="sm" style="margin:10px 0 6px"><b>Модули:</b> ${n.mods.map(m=>esc(MODMAP[m].n)).join(', ')}</p>
  <p class="sm mut" style="margin:0"><b>Стартовые услуги:</b> ${n.services.map(s=>esc(s[1])).join(', ')}</p>
  ${(()=>{ const ex=S.tenants.find(t=>t.id==='demo'+k)||S.tenants.find(t=>t.niche===k&&/^demo/.test(t.id))||S.tenants.find(t=>t.niche===k&&t.demo); return `<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">${ex?`<button class="pri sm" data-act="nav" data-h="b-${esc(ex.id)}-dash">Панель бизнеса</button><button class="sm" data-act="nav" data-h="c-${esc(ex.id)}">Приложение клиента</button>`:`<button class="pri sm" data-act="nicheDemo" data-k="${k}" ${S.busy?'disabled':''}>Открыть демо</button>`}<button class="ghost sm" data-act="nicheNew" data-k="${k}">Подключить с этим шаблоном</button></div>`; })()}</div>`).join('')}</div>`;
}
function pModules(){
  return `<div class="ph"><div class="grow"><h1>Модули и тарифы</h1><p>Прайс аренды. Цены предварительные, правим после первых продаж.</p></div></div>
  <div class="grid g3" style="margin-bottom:14px">${PLANS.map(p=>`<div class="kpi ${p.k==='biz'?'hi':''}"><span>Тариф «${p.n}»</span><b>${money(p.p)}<small style="font-size:14px"> / мес</small></b><em style="color:inherit">${p.d}</em></div>`).join('')}</div>
  <div class="grid g2" style="margin-bottom:14px">${SETUP.map(p=>`<div class="card"><div class="row sb"><h3 style="margin:0">${p.n}</h3><b>${money(p.p)}</b></div><p class="mut sm" style="margin:6px 0 0">${p.d}</p></div>`).join('')}</div>
  <div class="card"><div class="scroll"><table class="stack"><thead><tr><th>Модуль</th><th>Что делает</th><th>Цена в месяц</th></tr></thead><tbody>${MODULES.map(m=>`<tr><td><b>${esc(m.n)}</b><div class="mut sm">${esc(GROUPS[m.g])}</div></td><td>${esc(m.d)}${STAGE2[m.k]?' <span class="pill warn">этап 2</span>':''}</td><td class="nowrap">${m.p?money(m.p):'в тарифе'}</td></tr>`).join('')}</tbody></table></div></div>`;
}

/* ================= BUSINESS ================= */
function bizPage(){
  const p=S.page;
  if(!allowed(p)) return `<div class="card empty"><h2>Нет доступа</h2><p>Этот раздел видит только владелец. Права настраиваются для каждой роли.</p><button data-act="nav" data-h="b-${esc(S.tid)}-dash">На сводку</button></div>`;
  if(p!=='settings' && p!=='more' && p!=='dash' && !has(p)) return `<div class="card empty"><h2>Модуль не подключён</h2><p>Этот раздел выключен для бизнеса. Его включает AiBastau в конструкторе.</p><button data-act="nav" data-h="b-${esc(S.tid)}-dash">На сводку</button></div>`;
  const F={dash:bDash,calendar:bCalendar,clients:bClients,staff:bStaff,services:bServices,cash:bCash,stock:bStock,analytics:bAnalytics,online:bOnline,whatsapp:bWhatsapp,mailing:bMailing,loyalty:bLoyalty,certs:bCerts,subs:bSubs,reviews:bReviews,deals:bDeals,ai:bAi,payroll:bPayroll,medcard:bMedcard,kaspi:bKaspi,branches:bBranches,fiscal:bStage2,telegram:bTelegram,shop:bShop,settings:bSettings,aibot:bAibot,more:bMore};
  return (F[p]||bDash)();
}
function head(title,sub,btns=''){ return `<div class="ph"><div class="grow"><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</div>${btns}</div>`; }
const cName = id=>{ const c=byId(S.d.clients,id); return c?c.name:'Без имени'; };
const sName = id=>{ const s=byId(S.d.staff,id); return s?s.name:'—'; };
const vName = id=>{ const s=byId(S.d.services,id); return s?s.name:'—'; };

function dayReportText(){
  const T0=today(), t=tenant(), n=niche(); const inc=S.d.payments.filter(p=>p.type==='income'&&p.date===T0); const exp=S.d.payments.filter(p=>p.type==='expense'&&p.date===T0);
  const ap=S.d.appts.filter(a=>a.date===T0); const tm=addDays(T0,1); const apT=S.d.appts.filter(a=>a.date===tm&&a.status!=='cancel').sort((a,b)=>a.time.localeCompare(b.time));
  const by={}; inc.forEach(p=>by[p.method]=(by[p.method]||0)+num(p.amount)); const ML={kaspi:'Kaspi',cash:'наличные',card:'карта',cert:'сертификат'};
  const st={}; inc.forEach(p=>{ if(p.staffId) st[p.staffId]=(st[p.staffId]||0)+num(p.amount); }); const top=Object.entries(st).sort((a,b)=>b[1]-a[1])[0];
  const newC=S.d.clients.filter(c=>c.createdAt===T0).length; const onl=ap.filter(a=>a.source==='online'||a.source==='ai').length;
  const low=S.d.stock.filter(i=>num(i.qty)<=num(i.min)); const due=has('calendar')?dueClients().length:0;
  const L=[`Отчёт за ${dt(T0)}, ${t.name}`,'',`Выручка: ${money(sum(inc,p=>p.amount))}`+(Object.keys(by).length?' ('+Object.entries(by).map(([k,v])=>(ML[k]||k)+' '+money(v)).join(', ')+')':'')];
  if(exp.length) L.push(`Расходы: ${money(sum(exp,p=>p.amount))}`);
  if(has('calendar')) L.push(`${n.apptT}: ${ap.filter(a=>a.status==='paid'||a.status==='came').length} прошло, ${ap.filter(a=>a.status==='noshow').length} не пришли, ${ap.filter(a=>a.status==='cancel').length} отмен`);
  if(onl) L.push(`Записались сами онлайн или через ИИ: ${onl}`);
  L.push(`Новых клиентов: ${newC}`); if(top) L.push(`Лучший сотрудник дня: ${sName(top[0])}, ${money(top[1])}`);
  if(has('calendar')) L.push('',`Завтра записей: ${apT.length}${apT.length?', первая в '+apT[0].time:''}`);
  if(due) L.push(`Пора пригласить снова: ${due} клиентов`); if(low.length&&has('stock')) L.push(`Заканчивается: ${low.map(i=>i.name).join(', ')}`);
  return L.join('\n'); }
function onboarding(){ const t=tenant(); if(S.role!=='owner'||t.onbHide) return '';
  const st=[['Добавьте услуги и цены',S.d.services.length>0,'services'],['Добавьте сотрудников',S.d.staff.length>0,'staff'],['Загрузите логотип',brandOk(t.logo),'settings'],['Перенесите клиентов из Excel',S.d.clients.length>=5,'clients']];
  if(has('online')) st.push(['Поставьте ссылку на запись в Instagram',!!(t.onb&&t.onb.link),'online']); if(has('calendar')) st.push(['Сделайте первую запись',S.d.appts.length>0,'calendar']);
  const done=st.filter(x=>x[1]).length; if(done===st.length) return '';
  return `<div class="card onb2"><b>Первые шаги · ${done} из ${st.length}</b><div class="prog" aria-hidden="true"><i style="width:${done/st.length*100}%"></i></div><div class="chips">${st.filter(x=>!x[1]).map(([n,,pg])=>`<a class="chip" href="#b-${esc(t.id)}-${pg}">${esc(n)}</a>`).join('')}</div><button class="ghost sm" data-act="onbHide">Скрыть</button></div>`; }
function pill(s){ const x=STAT[s]||[s,'']; return `<span class="pill ${x[1]}">${x[0]}</span>`; }
/* ---- «Сегодня»: цель месяца, что требует внимания, записи дня ---- */
function monthStats(){ const t0=today(); const inc=S.d.payments.filter(p=>p.type==='income'); const ym=t0.slice(0,7), day=Number(t0.slice(8)); const [y,m]=t0.split('-').map(Number);
  const pm=ymd(new Date(y,m-2,1)).slice(0,7), dim=new Date(y,m,0).getDate(), pdim=new Date(y,m-1,0).getDate();
  const mtd=sum(inc.filter(p=>String(p.date).slice(0,7)===ym),p=>p.amount);
  const prevSame=sum(inc.filter(p=>String(p.date).slice(0,7)===pm&&Number(String(p.date).slice(8))<=Math.min(day,pdim)),p=>p.amount);
  const prevFull=sum(inc.filter(p=>String(p.date).slice(0,7)===pm),p=>p.amount);
  return {mtd,prevSame,prevFull,left:dim-day+1,day,dim}; }
function goalOf(ms){ const g=Math.round(num((tenant()||{}).goal)); if(g>0) return {g,auto:false};
  if(ms.prevFull>0) return {g:Math.ceil(ms.prevFull*1.1/50000)*50000,auto:'prev'};
  if(ms.mtd>0&&ms.day>=5) return {g:Math.ceil(ms.mtd/ms.day*ms.dim*1.1/50000)*50000,auto:'pace'};
  return {g:0,auto:'none'}; }
function heroGoal(){ const ms=monthStats(), {g,auto}=goalOf(ms); const pct=g?Math.round(ms.mtd/g*100):0, full=g>0&&ms.mtd>=g;
  const need=Math.max(0,g-ms.mtd), perDay=ms.left>0?Math.ceil(need/ms.left/500)*500:0; const diff=ms.prevSame?Math.round((ms.mtd-ms.prevSame)/ms.prevSame*100):null;
  return `<section class="hero${full?' full':''}">${ring(g?ms.mtd/g:0,g?pct+'%':'—',g?`Цель месяца выполнена на ${pct}%`:'Цель месяца не задана')}<div>
  <div class="lbl"><span>Цель месяца</span><i>·</i><span>выручка за месяц</span></div><div class="big">${money(ms.mtd)}</div>
  <div class="sub">${g?`из ${money(g)}${auto?' · цель предложена по '+(auto==='pace'?'темпу этого месяца':'прошлому месяцу'):''}`:'Задайте цель на месяц, и круг будет заполняться с каждой оплатой'}</div>
  <div class="hrow">${full?'<b>Цель месяца выполнена</b>':g?`<span>Осталось <b>${money(need)}</b> за ${ms.left} ${plural(ms.left,'день','дня','дней')}</span><span>Нужно <b>${money(perDay)}</b> в день</span>`:''}
  ${diff!==null?`<span class="${diff>=0?'up':''}">${diff>=0?'↑':'↓'} ${Math.abs(diff)}% к тому же дню прошлого месяца</span>`:''}
  ${S.role==='owner'?`<button class="sm" data-act="goalEdit">${!g?'Задать цель':auto?'Задать свою цель':'Изменить цель'}</button>`:''}</div></div></section>`; }
function staleAppts(){ const t0=today(); return S.d.appts.filter(a=>a.date<t0&&a.date>=addDays(t0,-14)&&(a.status==='booked'||a.status==='came')&&(!myStaff()||a.staffId===myStaff())); }
function attention(){ const t0=today(), out=[];
  const nowM=new Date().getHours()*60+new Date().getMinutes(), dur=a=>num(a.dur)||num((byId(S.d.services,a.serviceId)||{}).dur)||30;
  const came=S.d.appts.filter(a=>a.date===t0&&a.status==='came'&&toMin(a.time)+dur(a)<=nowM);
  if(came.length&&pageOk('cash')) out.push({red:1,t:'Визит закончился, ждёт оплаты',n:came.length,a:came.length===1?`data-act="payAppt" data-id="${esc(came[0].id)}"`:'data-act="qsList" data-k="came"'});
  const st=staleAppts(); if(st.length) out.push({red:1,t:'Прошлые визиты без отметки',n:st.length,a:'data-act="qsList" data-k="stale"'});
  const pend=pageOk('certs')?S.d.certs.filter(c=>c.status==='pending').length:0; if(pend) out.push({t:'Заявки на сертификаты ждут оплаты',n:pend,h:`#b-${S.tid}-certs`});
  const low=pageOk('stock')?S.d.stock.filter(i=>num(i.qty)<=num(i.min)).length:0; if(low) out.push({t:'Заканчивается на складе',n:low,h:`#b-${S.tid}-stock`});
  S.d.clients.filter(c=>c.birthday&&String(c.birthday).slice(5)===t0.slice(5)).slice(0,3).forEach(c=>out.push({t:'День рождения: '+c.name,n:'',a:`data-act="openClient" data-id="${esc(c.id)}"`}));
  const due=has('calendar')?dueClients().length:0; if(due) out.push({t:'Пора пригласить снова',n:due,a:'data-act="dueList"'});
  return out; }
function attHtml(L){ return L.length?`<div class="att">${L.map(x=>x.h?`<a href="${esc(x.h)}" class="${x.red?'red':''}"><span class="dot"></span><span>${esc(x.t)}</span><span class="n">${x.n}</span></a>`:`<button ${x.a} class="${x.red?'red':''}"><span class="dot"></span><span>${esc(x.t)}</span><span class="n">${x.n}</span></button>`).join('')}</div>`:`<div class="att"><div class="calm">${ic('check')}Всё спокойно: ничего не горит</div></div>`; }
function apptRow(a,o={}){ const s=byId(S.d.staff,a.staffId)||{}; const own=!ro()||a.staffId===myStaff();
  const btn=!own?'':a.status==='booked'&&a.date<=today()?`<button class="sm" data-act="apStatus" data-id="${esc(a.id)}" data-s="came">Пришёл</button>`:a.status==='came'&&pageOk('cash')?`<button class="sm pri" data-act="payAppt" data-id="${esc(a.id)}">Оплатить</button>`:'';
  return `<div class="it ${o.cls||''}" data-act="openAppt" data-id="${esc(a.id)}"><span class="tm">${esc(a.time)}</span><span class="who"><b>${esc(cName(a.clientId))}</b><span class="meta"><span class="sd" style="--c:${esc(safeColor(s.color,'#8a8fb8'))}"></span>${esc(vName(a.serviceId))}${o.noStaff?'':' · '+esc(s.name||'—')}</span></span><span class="acts">${pill(a.status)}${btn}</span></div>`; }
function dayList(L,o={}){ if(!L.length) return `<p class="mut" style="margin:6px 0">${o.empty||'Записей нет'}</p>`; const nowM=new Date().getHours()*60+new Date().getMinutes(); let nx=false;
  return `<div class="tl">${L.map(a=>{ let cls=''; const end=toMin(a.time)+(num(a.dur)||30); if(o.today&&end<nowM&&a.status!=='booked'&&a.status!=='came') cls='past'; if(o.today&&!nx&&a.status==='booked'&&end>=nowM){ cls='next'; nx=true; } return apptRow(a,{cls,noStaff:o.noStaff}); }).join('')}</div>`; }
function bDash(){
  if(myStaff()) return bMasterDash();
  const t=today(), tn=tenant(), n=niche(), inc=S.d.payments.filter(p=>p.type==='income'); const hr=new Date().getHours(); const hi=hr<5?'Доброй ночи':hr<12?'Доброе утро':hr<18?'Добрый день':'Добрый вечер';
  const todayA=S.d.appts.filter(a=>a.date===t&&a.status!=='cancel').sort((a,b)=>a.time.localeCompare(b.time)); const rT=sum(inc.filter(p=>p.date===t),p=>p.amount);
  const days=[...Array(14)].map((_,i)=>addDays(t,i-13)); const vals=days.map(d=>sum(inc.filter(p=>p.date===d),p=>p.amount)); const mx=Math.max(1,...vals);
  const left=todayA.filter(a=>a.status==='booked').length;
  return head(`${hi}${first(tn.owner)?', '+esc(first(tn.owner)):''}`,`${esc(tn.name)} · ${wdLong(t)}, ${dtLong(t)}`,`<button data-act="dayReport">Отчёт дня</button>`)+onboarding()+heroGoal()+
  `<div class="dash">${has('calendar')?`<div class="card"><div class="secH"><h2>Сегодня · ${esc(apptN(todayA.length,n.apptT))}</h2><span class="mut sm">${left?`ещё ${left} впереди · `:''}получено ${money(rT)}</span></div>${dayList(todayA,{today:1,empty:'На сегодня записей нет. Нажмите «'+esc(n.apptT)+'», чтобы записать клиента.'})}</div>`
    :`<div class="card"><h2>Последние продажи</h2>${payTable(inc.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,7))}</div>`}
  <div class="grid" style="gap:14px"><div class="card"><div class="secH"><h2>Требует внимания</h2></div>${attHtml(attention())}</div>
  <div class="card"><div class="secH"><h2>Выручка за 14 дней</h2><span class="mut sm">${money(sum(vals))}</span></div><div class="cols">${days.map((d,i)=>`<div title="${dt(d)}: ${money(vals[i])}"><i class="${d===t?'today':''}" style="height:${vals[i]/mx*100}%"></i><small>${Number(d.slice(8))}</small></div>`).join('')}</div></div></div></div>`;
}
function qsModal(k){ const t0=today(); const L=(k==='came'?S.d.appts.filter(a=>a.date===t0&&a.status==='came'):staleAppts()).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  modal(mh(k==='came'?'Ждут оплаты':'Отметьте прошлые визиты')+(k==='came'?'':'<p class="mut sm" style="margin-top:-6px">Визиты за последние 2 недели, которые остались без отметки. Так касса и аналитика будут точными.</p>')+(L.length?`<div class="tl">${L.map(a=>`<div class="it" style="cursor:default"><span class="tm">${esc(a.time)}</span><span class="who"><b>${esc(cName(a.clientId))}</b><span class="meta">${dt(a.date)} · ${esc(vName(a.serviceId))} · ${esc(sName(a.staffId))}</span></span><span class="acts">${pageOk('cash')?`<button class="sm pri" data-act="payAppt" data-id="${esc(a.id)}">Оплатить</button>`:''}${k==='came'?'':`<button class="sm" data-act="qs" data-k="${k}" data-id="${esc(a.id)}" data-s="noshow">Не пришёл</button><button class="sm ghost" data-act="qs" data-k="${k}" data-id="${esc(a.id)}" data-s="cancel">Отмена</button>`}</span></div>`).join('')}</div>`:'<p class="mut">Всё отмечено. Спасибо!</p>'),true); }
function dueModal(){ const L=dueClients();
  modal(mh('Пора пригласить снова · '+L.length)+`<p class="mut sm" style="margin-top:-6px">По циклу услуги: маникюр раз в 3 недели, стрижка раз в 5 недель. Клиенты без будущей записи.</p><div class="tl">${L.map(x=>`<div class="it" style="cursor:default"><span class="tm">${dt(x.due)}</span><span class="who"><b>${esc(x.c.name)}</b><span class="meta">${esc(x.sv.name)} · был(а) ${dt(x.last)}</span></span><span class="acts">${x.c.phone&&has('whatsapp')?`<a class="btn" href="${esc(wa(x.c.phone,'Здравствуйте, '+first(x.c.name)+'! Пора обновить «'+x.sv.name+'». Записать вас на этой неделе?'))}" target="_blank" rel="noopener">Пригласить</a>`:''}${has('calendar')&&!ro()?`<button class="sm" data-act="newAppt" data-client="${esc(x.c.id)}">Записать</button>`:''}</span></div>`).join('')||'<p class="mut">Сейчас некого</p>'}</div>`,true); }
/* ---- «Мой день» мастера: телефон в руке, большие кнопки ---- */
function bMasterDash(){
  const sid=myStaff(), s=byId(S.d.staff,sid)||{}, t=today(), now=new Date(), nowM=now.getHours()*60+now.getMinutes();
  const mine=S.d.appts.filter(a=>a.staffId===sid&&a.date===t&&a.status!=='cancel').sort((a,b)=>a.time.localeCompare(b.time));
  const here=mine.find(a=>a.status==='came'); const next=mine.find(a=>a.status==='booked'&&toMin(a.time)+(num(a.dur)||30)>nowM-30);
  const pc=num(s.percent), earnT=sum(S.d.payments.filter(p=>p.type==='income'&&p.staffId===sid&&p.date===t),p=>p.amount)*pc/100, earnM=sum(S.d.payments.filter(p=>p.type==='income'&&p.staffId===sid&&String(p.date).slice(0,7)===t.slice(0,7)),p=>p.amount)*pc/100;
  const tm=addDays(t,1), tmr=S.d.appts.filter(a=>a.staffId===sid&&a.date===tm&&a.status!=='cancel').sort((a,b)=>a.time.localeCompare(b.time));
  let card='';
  if(next){ const c=byId(S.d.clients,next.clientId)||{}; const med=c.med||{}; const warn=has('medcard')&&((med.contra&&med.contra!=='Нет')||(med.allergy&&med.allergy!=='Нет')); const st=toMin(next.time)-nowM;
    const lbl=st>0?'Следующий клиент · через '+(st<60?st+' мин':Math.floor(st/60)+' ч'+(st%60?' '+st%60+' мин':'')):'Сейчас';
    card=`<section class="nextc"><span class="tag">${lbl}</span><div class="row" style="align-items:baseline;gap:14px"><span class="tm">${esc(next.time)}</span><span class="meta">${esc(num(next.dur)||30)} мин</span></div><h2>${esc(c.name||'Клиент')}</h2>
    <div class="meta">${esc(vName(next.serviceId))}${c.note?' · '+esc(c.note):''}${next.note?' · '+esc(next.note):''}${c.phone?` · <a href="tel:${esc(phoneDigits(c.phone))}">${esc(c.phone)}</a>`:''}</div>
    ${warn?`<div class="note bad" style="color:var(--ink)"><b>Медкарта.</b> Аллергия: ${esc(med.allergy)}. Противопоказания: ${esc(med.contra)}</div>`:''}
    <div class="bigbtns"><button class="acc" data-act="apStatus" data-id="${esc(next.id)}" data-s="came">${ic('check')}Клиент пришёл</button>${st<=15?`<button class="soft" data-act="apStatus" data-id="${esc(next.id)}" data-s="noshow">Не пришёл</button>`:`<button class="soft" data-act="openAppt" data-id="${esc(next.id)}">Подробнее</button>`}</div></section>`; }
  else card=`<div class="card empty"><span class="okm calm">${ic(mine.length?'check':'today')}</span><h2 style="margin:10px 0 4px">${mine.length?'На сегодня всё':'Сегодня записей нет'}</h2><p class="mut" style="margin:0">${tmr.length?`Завтра ${tmr.length} ${plural(tmr.length,'запись','записи','записей')}, первая в ${esc(tmr[0].time)}`:'Новые записи появятся здесь сами'}</p></div>`;
  return head('Мой день',`${esc(s.name||'')} · ${wdLong(t)}, ${dtLong(t)}`)+
  (here?`<div class="note" style="margin-bottom:12px">Сейчас у вас: <b>${esc(cName(here.clientId))}</b>, ${esc(vName(here.serviceId))}. Оплату примет администратор.</div>`:'')+card+
  `<div class="mstats" style="margin:14px 0"><div><span>Записей сегодня</span><b>${mine.length}</b></div><div><span>Заработано сегодня</span><b>${money(earnT)}</b></div><div><span>За месяц (${esc(pc)}%)</span><b>${money(earnM)}</b></div></div>
  <div class="card"><div class="secH"><h2>Мои клиенты сегодня</h2></div>${dayList(mine,{today:1,noStaff:1})}</div>
  ${tmr.length?`<div class="card" style="margin-top:14px"><div class="secH"><h2>Завтра · ${tmr.length}</h2><span class="mut sm">${wdLong(tm)}</span></div>${dayList(tmr,{noStaff:1})}</div>`:''}`;
}
/* ---- «Ещё»: все разделы плитками ---- */
function bMore(){ const t=tenant(); const own=SECTIONS.find(s=>s.k==='more').pages.filter(k=>k!=='more'&&pageOk(k));
  const tile=(k,off)=>{ const m=MODMAP[k]; const d=k==='settings'?'Часы работы, логотип, доступы сотрудников, ваши данные':m?m.d:''; return off?`<button class="tile off" data-act="modOff" data-k="${esc(k)}">${ic(MODICO[k]||'more')}<b>${esc(tabName(k))}</b><span>${esc(d)}</span></button>`:`<a class="tile" href="#b-${esc(t.id)}-${k}">${ic(MODICO[k]||'more')}<b>${esc(tabName(k))}</b><span>${esc(d)}</span></a>`; };
  const groups=SECTIONS.filter(s=>s.k!=='more'&&s.k!=='today').map(s=>({s,list:s.pages.filter(k=>pageOk(k))})).filter(g=>g.list.length);
  const off=S.role==='owner'?MODULES.filter(m=>m.g!=='core'&&!has(m.k)).map(m=>m.k):[];
  return head(esc(tabName('more')),'Настройки бизнеса и все подключённые разделы')+(own.length?`<div class="tiles">${own.map(k=>tile(k)).join('')}</div>`:'')+
  groups.map(g=>`<h2 style="margin:24px 0 10px">${esc(secName(g.s))}</h2><div class="tiles">${g.list.map(k=>tile(k)).join('')}</div>`).join('')+
  (off.length?`<h2 style="margin:24px 0 4px">Можно подключить</h2><p class="mut sm" style="margin:0 0 10px">Модули включает AiBastau. Напишите нам, и мы подключим нужный.</p><div class="tiles">${off.map(k=>tile(k,true)).join('')}</div>`:''); }
/* ---- новая запись в 3 шага: клиент → услуга → свободное окно ---- */
function nwStart(o={}){ if(ro()) return; const t0=today();
  if(o.staff&&o.time&&S.date<t0){ const sv=S.d.services.find(s=>num(s.dur)>0)||{}; apptModal({date:S.date,time:o.time,staffId:o.staff,serviceId:sv.id,dur:sv.dur||60,price:sv.price||0,clientId:'',status:'booked'}); return; }
  S.nw={step:o.client?2:1,q:'',clientId:o.client||'',cname:'',cphone:'',serviceId:'',date:S.date>=t0?S.date:t0,staffId:o.staff||'',time:o.time||'',fixed:!!(o.staff&&o.time),note:'',more:{}}; nwRender(); }
function nwRender(keep){ const W=S.nw; if(!W) return; const sc=keep&&$('#nwBody')?$('#nwBody').scrollTop:0; let body='', foot='';
  const head=`<div class="wz-h"><div class="row sb"><h2>${W.done?'Готово':'Новая запись'}</h2><button class="ghost" data-act="close" aria-label="Закрыть">✕</button></div>${W.done?'':`<div class="steps3">${['Клиент','Услуга','Время'].map((x,i)=>`<span class="${i<W.step?'on':''}">${i+1}. ${x}</span>`).join('')}</div>`}</div>`;
  if(W.done){ const a=byId(S.d.appts,W.done.id)||{}, c=byId(S.d.clients,W.done.cid)||{name:W.cname,phone:W.cphone}, t=tenant();
    const txt=`Здравствуйте, ${first(c.name)}! Вы записаны в «${t.name}» на ${dtLong(a.date)} в ${a.time}: ${vName(a.serviceId)}, ${String(niche().staffT).toLowerCase()} ${sName(a.staffId)}.${t.address?' Адрес: '+t.address+'.':''} Ждём вас!`;
    body=`<div class="okBig"><span class="okm">${ic('check')}</span><h2 style="margin:0">${esc(c.name)} записан(а)</h2><p class="mut" style="margin:0">${esc(wdLong(a.date))}, ${esc(dtLong(a.date))} в ${esc(a.time)} · ${esc(sName(a.staffId))} · ${esc(vName(a.serviceId))}</p></div>`;
    const w=c.phone&&has('whatsapp');
    foot=`<button data-act="nwAgain">Ещё запись</button><span class="grow"></span><button class="${w?'':'pri'}" data-act="nwJournal">Открыть журнал</button>${w?`<a class="btn pri" href="${esc(wa(c.phone,txt))}" target="_blank" rel="noopener">${ic('chat')}Подтвердить в WhatsApp</a>`:''}`; }
  else if(W.step===1){ body=`<input id="nwq" type="search" placeholder="Телефон или имя клиента" value="${esc(W.q)}" autocomplete="off" aria-label="Телефон или имя клиента"><div id="nwList">${nwList()}</div>`; foot=`<button class="ghost sm" data-act="nwManual">Заполнить форму вручную</button>`; }
  else if(W.step===2){ body=nwChosen()+nwStep2(); foot=`<button class="ghost" data-act="nwGo" data-s="1">${ic('back')}Назад</button>`; }
  else { body=nwChosen(true)+nwStep3(); foot=nwFoot(); }
  modal(head+`<div class="wz-b" id="nwBody">${body}</div><div class="wz-f">${foot}</div>`,true,{cls:'wiz',focus:W.step===1&&!W.done});
  if(sc){ const b=$('#nwBody'); if(b) b.scrollTop=sc; } }
function nwList(){ const W=S.nw, q=W.q.trim(), dg=phoneDigits(q); let L;
  if(!q){ const last={}; S.d.appts.forEach(a=>{ if(a.clientId&&(!last[a.clientId]||a.date>last[a.clientId])) last[a.clientId]=a.date; }); L=S.d.clients.filter(c=>last[c.id]).sort((a,b)=>last[b.id].localeCompare(last[a.id])).slice(0,6); }
  else { const ql=q.toLowerCase(); L=S.d.clients.filter(c=>String(c.name||'').toLowerCase().includes(ql)||(dg.length>=3&&phoneDigits(c.phone).includes(dg))).slice(0,8); }
  const exact=dg.length>=10&&S.d.clients.some(c=>phoneDigits(c.phone).slice(-10)===dg.slice(-10)); const isPh=dg.length>=3&&!/\p{L}/u.test(q);
  return `${!q&&L.length?'<div class="tag" style="margin-bottom:8px">Недавние клиенты</div>':''}<div class="pick">${L.map(c=>`<button data-act="nwClient" data-id="${esc(c.id)}"><span class="av">${esc(inits(c.name))}</span><span class="grow"><b>${esc(c.name)}</b><span class="mut sm">${esc(c.phone||'')}</span></span>${ic('arrow')}</button>`).join('')}</div>
  ${q&&!exact?`<div class="card" style="box-shadow:none;background:var(--soft);border-color:transparent;margin-top:12px"><div class="tag" style="margin-bottom:10px">${L.length?'Или новый клиент':'Новый клиент'}</div><div class="fm"><div class="two"><label>Имя<input id="nwName" value="${esc(isPh?'':q)}" autocomplete="off"></label><label>Телефон<input id="nwPhone" inputmode="tel" value="${esc(isPh?q:'')}" placeholder="+7 7__ ___ __ __" autocomplete="off"></label></div><button class="pri" type="button" data-act="nwNew">Дальше ${ic('arrow')}</button></div></div>`:''}
  ${!q&&!L.length?'<p class="mut">Начните вводить телефон или имя. Если клиента нет в базе, создадим его здесь же.</p>':''}`; }
function nwChosen(withSvc){ const W=S.nw, c=W.clientId?byId(S.d.clients,W.clientId):null, nm=c?c.name:W.cname, ph=c?c.phone:W.cphone, sv=withSvc&&byId(S.d.services,W.serviceId); const med=c&&c.med||{};
  const warn=c&&has('medcard')&&((med.contra&&med.contra!=='Нет')||(med.allergy&&med.allergy!=='Нет'));
  return `<div class="chosen"><span class="av">${esc(inits(nm))}</span><span class="grow"><b>${esc(nm)}${c?'':' <span class="pill blue">новый</span>'}</b><span class="mut sm">${esc(ph||'без телефона')}${sv?' · '+esc(sv.name)+' · '+esc(num(sv.dur))+' мин · '+money(sv.price):''}</span></span><button class="sm ghost" data-act="nwGo" data-s="${sv?2:1}">Изменить</button></div>${warn?`<div class="note bad"><b>Медкарта.</b> Аллергия: ${esc(med.allergy)}. Противопоказания: ${esc(med.contra)}</div>`:''}`; }
function nwStep2(){ const W=S.nw, svs=S.d.services.filter(s=>num(s.dur)>0), cats=[...new Set(svs.map(s=>s.cat||'Другое'))];
  const last=W.clientId&&S.d.appts.filter(a=>a.clientId===W.clientId&&a.status==='paid'&&byId(S.d.services,a.serviceId)).sort((a,b)=>b.date.localeCompare(a.date))[0];
  return `${last?`<button class="opt" data-act="nwSvc" data-id="${esc(last.serviceId)}" data-staff="${esc(last.staffId||'')}" style="font-weight:500"><span><span class="tag">Как в прошлый раз · ${dt(last.date)}</span><br><b>${esc(vName(last.serviceId))}</b>${last.staffId?` <span class="mut">· ${esc(sName(last.staffId))}</span>`:''}</span>${ic('arrow')}</button>`:''}
  ${cats.map(cat=>`<div><div class="tag" style="margin:2px 0 8px">${esc(cat)}</div><div class="svc">${svs.filter(s=>(s.cat||'Другое')===cat).map(s=>`<button data-act="nwSvc" data-id="${esc(s.id)}"><b>${esc(s.name)}</b><span class="mut">${esc(num(s.dur))} мин · ${money(s.price)}</span></button>`).join('')}</div></div>`).join('')||'<p class="mut">Сначала добавьте услуги в разделе «Ещё» → «Услуги».</p>'}`; }
function nwStep3(){ const W=S.nw, sv=byId(S.d.services,W.serviceId), dur=num(sv&&sv.dur)||30, t0=today(), d=W.date;
  const staff=svcStaff(W.serviceId), pref=W.prefStaff; const rows=staff.map(s=>({s,sl:freeSlots(s.id,d,dur)})).sort((a,b)=>(b.s.id===pref)-(a.s.id===pref));
  const all=[]; rows.forEach(r=>r.sl.forEach(m=>all.push({m,s:r.s}))); all.sort((a,b)=>a.m-b.m); const near=[], seen=new Set(); for(const x of all){ if(seen.has(x.m)) continue; seen.add(x.m); near.push(x); if(near.length>=6) break; }
  const on=(sid,m)=>W.staffId===sid&&W.time===fromMin(m);
  const days=[...Array(14)].map((_,i)=>addDays(t0,i)).map(x=>`<button class="${x===d?'on':''}${staff.some(s=>freeSlots(s.id,x,dur).length)?'':' off'}" data-act="nwDay" data-d="${x}" aria-label="${esc(wdLong(x)+', '+dtLong(x))}"><small>${x===t0?'сегодня':wd(x)}</small><b>${Number(x.slice(8))}</b></button>`).join('');
  const bad=W.fixed&&W.time&&W.staffId&&!freeSlots(W.staffId,d,dur).includes(toMin(W.time));
  return `<div class="dstrip" role="group" aria-label="День">${days}</div>
  ${bad?`<div class="note bad">В ${esc(W.time)} у ${esc(sName(W.staffId))} не помещается ${dur} мин. Выберите другое время.</div>`:''}
  ${staff.length?near.length?`<div><div class="tag" style="margin-bottom:8px">Ближайшее свободное · ${esc(wdLong(d))}, ${esc(dtLong(d))}</div><div class="tslots">${near.map(x=>`<button class="${on(x.s.id,x.m)?'on':''}" data-act="nwSlot" data-s="${esc(x.s.id)}" data-t="${fromMin(x.m)}">${fromMin(x.m)} <small>${esc(first(x.s.name))}</small></button>`).join('')}</div></div>`:`<p class="mut" style="margin:0">На этот день свободных окон нет. Выберите другой день.</p>`:`<p class="mut">Эту услугу пока никто не делает. Отметьте её у сотрудника в разделе «Сотрудники».</p>`}
  <div>${rows.map(r=>{ const open=W.more[r.s.id], show=open?r.sl:r.sl.slice(0,12); return `<div class="srow"><div class="who"><span class="av c" style="--c:${esc(safeColor(r.s.color,'#8a8fb8'))}">${esc(inits(r.s.name))}</span><span>${esc(r.s.name)}${r.s.id===pref?'<div class="mut sm" style="font-weight:500">был в прошлый раз</div>':''}</span></div><div class="tslots">${r.sl.length?show.map(m=>`<button class="${on(r.s.id,m)?'on':''}" data-act="nwSlot" data-s="${esc(r.s.id)}" data-t="${fromMin(m)}">${fromMin(m)}</button>`).join('')+(r.sl.length>12&&!open?`<button class="ghost" data-act="nwMore" data-s="${esc(r.s.id)}">ещё ${r.sl.length-12}</button>`:''):`<span class="mut sm">${!staffHours(r.s,d)?'выходной':d===today()?'на сегодня окон больше нет':'всё занято'}</span>`}</div></div>`; }).join('')}</div>`; }
function nwFoot(){ const W=S.nw, sv=byId(S.d.services,W.serviceId); const ok=W.staffId&&W.time&&freeSlots(W.staffId,W.date,num(sv&&sv.dur)||30).includes(toMin(W.time));
  return ok?`<div class="sumL grow"><b>${esc(wd(W.date))}, ${esc(dt(W.date))} в ${esc(W.time)}</b><span>${esc(sName(W.staffId))}</span><span>${money(sv?sv.price:0)}</span></div><input id="nwNote" placeholder="Комментарий, если нужен" value="${esc(W.note)}" style="flex:1 1 200px;width:auto"><button class="pri" data-act="nwSave">${ic('check')}Записать</button>`
    :`<button class="ghost" data-act="nwGo" data-s="2">${ic('back')}Назад</button><span class="mut sm grow">Выберите время: нажмите на свободное окно</span>`; }
async function nwSave(){ const W=S.nw; if(!W||W.busy) return; const sv=byId(S.d.services,W.serviceId), dur=num(sv&&sv.dur)||30;
  if(!freeSlots(W.staffId,W.date,dur).includes(toMin(W.time))){ toast('Это время уже занято, выберите другое'); W.time=''; nwRender(true); return; }
  W.busy=true; const b=$('[data-act=nwSave]'); if(b) b.disabled=true;
  try{ let cid=W.clientId;
    if(!cid){ const dg=phoneDigits(W.cphone).slice(-10); const ex=dg.length===10&&S.d.clients.find(c=>phoneDigits(c.phone).slice(-10)===dg); cid=ex?ex.id:await Store.add(P('clients'),{name:W.cname,phone:W.cphone,source:'Другое',createdAt:today(),tags:['Новый'],bonus:0}); if(!byId(S.d.clients,cid)){ W.busy=false; if(b) b.disabled=false; return; } }
    const id=await Store.add(P('appts'),{clientId:cid,serviceId:W.serviceId,staffId:W.staffId,date:W.date,time:W.time,dur,price:num(sv&&sv.price),note:W.note||'',status:'booked',source:'admin'});
    W.busy=false; if(!byId(S.d.appts,id)){ if(b) b.disabled=false; return; } S.date=W.date; W.clientId=cid; W.done={cid,id}; nwRender(); }
  catch(e){ console.warn(e); W.busy=false; if(b) b.disabled=false; } }
/* ---- карточка клиента: сначала история, правка по кнопке ---- */
function clientCard(c){ const st=clientStats()[c.id]||{}, t0=today(); const hist=S.d.appts.filter(a=>a.clientId===c.id).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
  const fut=hist.filter(a=>a.date>=t0&&a.status==='booked').reverse(), past=hist.filter(a=>!(a.date>=t0&&a.status==='booked')); const pays=S.d.payments.filter(p=>p.clientId===c.id&&!p.apptId);
  const avg=st.visits?Math.round((st.spent||0)/st.visits):0; const lp=past.find(a=>a.status==='paid'); const rep=lp?repeatDays(byId(S.d.services,lp.serviceId)):0; const due=lp&&rep&&!fut.length?addDays(lp.date,rep):'';
  const med=c.med||{}, warn=has('medcard')&&((med.contra&&med.contra!=='Нет')||(med.allergy&&med.allergy!=='Нет')); const subs=S.d.subs.filter(s=>s.clientId===c.id);
  const row=(a,f)=>`<div class="it${f?' fut':''}" data-act="openAppt" data-id="${esc(a.id)}" style="cursor:pointer"><span class="d">${dt(a.date)}<br>${esc(a.time)}</span><span><b style="font-weight:550">${esc(vName(a.serviceId))}</b><div class="mut sm">${esc(sName(a.staffId))}${f?' · впереди':''}</div></span><span class="r">${pill(a.status)}<div class="sm num">${money(a.price)}</div></span></div>`;
  modal(`<div class="row sb" style="align-items:flex-start;margin-bottom:14px;flex-wrap:nowrap"><div class="cc-h"><span class="av">${esc(inits(c.name))}</span><div><h2>${esc(c.name)}</h2><div class="mut sm">${c.phone?`<a href="tel:${esc(phoneDigits(c.phone))}">${esc(c.phone)}</a>`:'без телефона'}${c.birthday?' · ДР '+dt(c.birthday):''} ${(c.tags||[]).map(x=>`<span class="pill">${esc(x)}</span>`).join(' ')}</div></div></div><button class="ghost" data-act="close" aria-label="Закрыть">✕</button></div>
  ${warn?`<div class="note bad" style="margin-bottom:12px"><b>Медкарта.</b> Аллергия: ${esc(med.allergy)}. Противопоказания: ${esc(med.contra)}</div>`:''}
  <div class="cc-stats"><div><span>Визитов</span><b>${st.visits||0}</b></div><div><span>Потратил(а)</span><b>${money(st.spent||0)}</b></div><div><span>Средний чек</span><b>${money(avg)}</b></div><div><span>${due?'Пригласить с':'Последний визит'}</span><b>${due?dt(due):st.last?dt(st.last):'—'}</b></div></div>
  ${has('loyalty')||subs.length?`<div class="row" style="margin-top:10px;gap:8px">${has('loyalty')?`<span class="pill">Бонусы: ${money(c.bonus||0)}</span>`:''}${subs.map(s=>`<span class="pill">Абонемент «${esc(s.name)}»: ${esc(s.left)} из ${esc(s.visits)}</span>`).join('')}</div>`:''}
  <div class="row" style="margin:16px 0 4px">${has('calendar')&&!ro()?`<button class="pri" data-act="newAppt" data-client="${esc(c.id)}">${ic('plus')}Записать</button>`:''}${c.phone&&has('whatsapp')?`<a class="btnLike" href="${esc(wa(c.phone,'Здравствуйте, '+first(c.name)+'!'))}" target="_blank" rel="noopener">${ic('chat')}WhatsApp</a>`:''}${c.phone?`<a class="btnLike" href="tel:${esc(phoneDigits(c.phone))}">${ic('phone')}Позвонить</a>`:''}<span class="grow"></span>${ro()?'':`<button data-act="editClientForm" data-id="${esc(c.id)}">Изменить</button>`}</div>
  ${c.note?`<div class="note" style="margin-top:10px">${esc(c.note)}</div>`:''}
  <h3 style="margin:18px 0 4px">История</h3><div class="hist">${fut.map(a=>row(a,1)).join('')}${past.map(a=>row(a)).join('')}${pays.map(p=>`<div class="it"><span class="d">${dt(p.date)}</span><span>${esc(p.note||'Оплата')}</span><b class="num">${money(p.amount)}</b></div>`).join('')}${hist.length||pays.length?'':'<p class="mut">Визитов ещё не было</p>'}</div>`,false,{cls:'mid',focus:false}); }

const APPT_PL={'Бронь':'Броней','Заказ':'Заказов','Заказ-наряд':'Заказ-нарядов','Занятие':'Занятий','Запись':'Записей','Приём':'Приёмов','Процедура':'Процедур','Сеанс':'Сеансов','Урок':'Уроков'};
const APPT_P2={'Бронь':'Брони','Заказ':'Заказа','Заказ-наряд':'Заказ-наряда','Занятие':'Занятия','Запись':'Записи','Приём':'Приёма','Процедура':'Процедуры','Сеанс':'Сеанса','Урок':'Урока'};
const apptN=(k,t)=>{ t=t||'Запись'; return k+' '+plural(k,t,APPT_P2[t]||t,APPT_PL[t]||t).toLowerCase(); };
function bCalendar(){
  const t=tenant(), n=niche(), d=S.date, h={from:hFrom(t),to:hTo(t)};
  const staff=S.d.staff.filter(s=>s.active!==false&&(!myStaff()||s.id===myStaff())).sort((a,b)=>a.id.localeCompare(b.id));
  const ap=S.d.appts.filter(a=>a.date===d); const rows=[]; for(let m=h.from*60;m<h.to*60;m+=30) rows.push(m);
  const H=28, now=new Date(), nowM=now.getHours()*60+now.getMinutes(), nowY=d===today()&&nowM>=h.from*60&&nowM<h.to*60?(nowM-h.from*60)/30*H:-1;
  const cols = staff.length ? `<div class="cal" style="grid-template-columns:56px repeat(${staff.length},minmax(150px,1fr))">
    <div class="hd"></div>${staff.map(s=>`<div class="hd"><span class="av c" style="--c:${esc(safeColor(s.color,'#8a8fb8'))}">${esc(inits(s.name))}</span>${esc(s.name)}${staffHours(s,d)?'':' <span class="pill">выходной</span>'}</div>`).join('')}
    <div>${rows.map(m=>`<div class="tm" style="height:${H}px">${m%60===0?fromMin(m):''}</div>`).join('')}</div>
    ${staff.map(s=>{ const sh=staffHours(s,d), col=esc(safeColor(s.color,'#8a8fb8')); return `<div class="col">${rows.map(m=>`<div class="slot${!sh||m<sh.from*60||m>=sh.to*60?' off':''}" ${ro()?'':`data-act="newAppt" data-staff="${esc(s.id)}" data-time="${fromMin(m)}" title="Записать на ${fromMin(m)}"`}></div>`).join('')}
      ${nowY>=0?`<div class="now" style="top:${nowY}px"></div>`:''}
      ${ap.filter(a=>a.staffId===s.id).map(a=>{ const top=(toMin(a.time)-h.from*60)/30*H; const ht=Math.max(H-2,(num(a.dur)||30)/30*H-2);
        const dr=!ro()&&(a.status==='booked'||a.status==='came'); const tip=a.time+' '+cName(a.clientId)+' · '+vName(a.serviceId)+' · '+(STAT[a.status]||[a.status])[0], short=ht<40;
        return `<div class="ap ${esc(a.status)}${short?' sh':''}" title="${esc(tip)}" style="top:${top}px;height:${ht}px;--c:${col}" data-act="openAppt" data-id="${esc(a.id)}" ${dr?`draggable="true" data-drag="${esc(a.id)}"`:''}><b>${esc(cName(a.clientId))}</b>${short?' ':''}<span class="t">${esc(a.time)}</span> ${esc(vName(a.serviceId))}${a.source==='online'?' · онлайн':a.source==='ai'?' · ИИ':''}</div>`; }).join('')}</div>`; }).join('')}</div>`
    : `<div class="card empty">Добавьте ${esc(n.staffTs.toLowerCase())} в разделе «Ещё» → «Сотрудники», чтобы вести журнал.</div>`;
  const cnt=ap.filter(a=>a.status!=='cancel').length;
  return head('Журнал',`${esc(wdLong(d))}, ${esc(dtLong(d))} · ${cnt} ${plural(cnt,'запись','записи','записей')} · выручка дня ${money(sum(ap.filter(a=>a.status==='paid'),a=>a.price))}`,
    `<div class="calbar"><button data-act="day" data-n="-1" aria-label="Предыдущий день">←</button><input type="date" id="caldate" value="${esc(d)}" aria-label="Дата"><button data-act="day" data-n="1" aria-label="Следующий день">→</button><button data-act="day" data-n="0" ${d===today()?'disabled':''}>Сегодня</button></div>`)+cols+
  `<p class="mut sm" style="margin-top:10px">${ro()?'Здесь ваши записи. Нажмите на запись, чтобы отметить, что клиент пришёл.':'Нажмите на пустую ячейку, чтобы записать клиента, или на запись, чтобы отметить приход и оплату. Запись можно перетащить на другое время или к другому сотруднику.'}</p>`;
}

function bClients(){
  const st=clientStats(); const q=S.q.toLowerCase(); const n=niche();
  const list=S.d.clients.filter(c=>!q||String(c.name).toLowerCase().includes(q)||phoneDigits(c.phone).includes(phoneDigits(q)||'~')).sort((a,b)=>String(a.name).localeCompare(b.name));
  return head('Клиенты',`${S.d.clients.length} в базе`,`<div class="row">${S.role!=='owner'?'':`<button data-act="importCl">Импорт из Excel</button><button data-act="exportCl">В Excel</button>`}${ro()?'':`<button class="pri" data-act="editClient">+ ${esc(n.clientT)}</button>`}</div>`)+
  `<div class="card"><input id="cq" placeholder="Поиск по имени или телефону" value="${esc(S.q)}" style="margin-bottom:10px">
  <div class="scroll"><table class="stack"><thead><tr><th>Имя</th><th>Телефон</th><th>Визитов</th><th>Потратил</th><th>Последний визит</th>${has('loyalty')?'<th>Бонусы</th>':''}</tr></thead><tbody>
  ${list.map(c=>{ const s=st[c.id]||{}; return `<tr class="click" data-act="openClient" data-id="${esc(c.id)}"><td><b>${esc(c.name)}</b> ${(c.tags||[]).map(x=>`<span class="pill">${esc(x)}</span>`).join(' ')}${c.car?`<div class="mut sm">${esc(c.car)}</div>`:''}</td><td class="nowrap">${esc(c.phone)}</td><td>${s.visits||0}</td><td class="nowrap">${money(s.spent||0)}</td><td>${s.last?dt(s.last):'—'}</td>${has('loyalty')?`<td>${money(c.bonus||0)}</td>`:''}</tr>`; }).join('')||'<tr><td colspan="6" class="empty">Никого не нашли</td></tr>'}
  </tbody></table></div></div>`;
}
function bStaff(){
  const n=niche(); const pay=S.d.payments.filter(p=>p.type==='income'&&inR(p.date,periodRange('month')));
  return head(esc(n.staffTs),'Сотрудники, их процент и выручка за текущий месяц',`<button class="pri" data-act="editStaff">+ Добавить</button>`)+
  `<div class="grid g3">${S.d.staff.slice().sort((a,b)=>a.id.localeCompare(b.id)).map(s=>{ const r=sum(pay.filter(p=>p.staffId===s.id),p=>p.amount); return `<div class="card click" data-act="editStaff" data-id="${esc(s.id)}" style="cursor:pointer;border-top:5px solid ${esc(s.color)}"><h3>${esc(s.name)} ${s.active===false?'<span class="pill bad">не работает</span>':''}</h3><div class="mut sm">${esc(s.role||'')}</div><div class="mut sm">${esc(s.phone||'')}</div><div class="sm" style="margin-top:6px">${Array.isArray(s.days)&&s.days.length<7?WD7.filter(x=>s.days.includes(x[1])).map(x=>x[0]).join(', '):'Без выходных'}${s.from||s.to?` · ${num(s.from)||hFrom(tenant())}:00–${num(s.to)||hTo(tenant())}:00`:''}${Array.isArray(s.svcs)&&s.svcs.length?` · ${s.svcs.length} услуг`:''}</div><div class="row sb" style="margin-top:10px"><span>Выручка за месяц</span><b>${money(r)}</b></div><div class="row sb"><span>Процент</span><b>${esc(s.percent||0)}%</b></div></div>`; }).join('')||'<div class="card empty">Пока никого</div>'}</div>`;
}
function bServices(){
  const cats=[...new Set(S.d.services.map(s=>s.cat||'Без категории'))];
  return head('Услуги и товары','Прайс-лист, который видят администратор и клиенты в онлайн-записи',`<button class="pri" data-act="editService">+ Услуга</button>`)+
  cats.map(c=>`<div class="card" style="margin-bottom:12px"><h2>${esc(c)}</h2><div class="scroll"><table class="stack"><thead><tr><th>Название</th><th>Длительность</th><th>Цена</th>${has('stock')?'<th>Расход материалов</th>':''}</tr></thead><tbody>${S.d.services.filter(s=>(s.cat||'Без категории')===c).map(s=>`<tr class="click" data-act="editService" data-id="${esc(s.id)}"><td><b>${esc(s.name)}</b></td><td>${s.dur?esc(s.dur)+' мин':'—'}</td><td class="nowrap">${money(s.price)}</td>${has('stock')?`<td class="sm">${(s.materials||[]).map(m=>{ const i=byId(S.d.stock,m.itemId); return i?esc(i.name)+' × '+esc(m.qty):''; }).join(', ')||'—'}</td>`:''}</tr>`).join('')}</tbody></table></div></div>`).join('')+(S.d.services.length?'':'<div class="card empty">Прайс пуст</div>');
}
function payTable(list,del){
  if(!list.length) return '<p class="mut">Операций нет</p>';
  return `<div class="scroll"><table class="stack"><thead><tr><th>Дата</th><th>Описание</th><th>Способ</th><th class="r">Сумма</th>${del?'<th></th>':''}</tr></thead><tbody>${list.map(p=>`<tr><td class="nowrap">${dt(p.date)}</td><td>${esc(p.note||'')}${p.clientId?`<div class="mut sm">${esc(cName(p.clientId))}${p.staffId?' · '+esc(sName(p.staffId)):''}</div>`:''}</td><td>${esc(METH[p.method]||p.method||'')}${p.bonusUsed?`<div class="mut sm">бонусы −${money(p.bonusUsed)}</div>`:''}</td><td class="r nowrap" style="color:${p.type==='expense'?'var(--bad)':'inherit'}"><b>${p.type==='expense'?'−':''}${money(p.amount)}</b></td>${del?`<td><button class="sm ghost danger" data-act="delPay" data-id="${esc(p.id)}" aria-label="Удалить">✕</button></td>`:''}</tr>`).join('')}</tbody></table></div>`;
}
function periodSel(){ return `<select id="period" style="width:auto">${[['today','Сегодня'],['7','7 дней'],['30','30 дней'],['month','Этот месяц'],['all','Всё время']].map(([k,n])=>`<option value="${k}" ${S.period===k?'selected':''}>${n}</option>`).join('')}</select>`; }
function bCash(){
  const R=periodRange(S.period); const ps=S.d.payments.filter(p=>inR(p.date,R)).sort((a,b)=>b.date.localeCompare(a.date));
  const inc=ps.filter(p=>p.type==='income'), exp=ps.filter(p=>p.type==='expense');
  const bym={}; inc.forEach(p=>bym[p.method]=(bym[p.method]||0)+num(p.amount));
  return head('Касса','Приход и расход за период',`<div class="row">${periodSel()}<button data-act="exportCash">В Excel</button><button data-act="cashOp" data-type="income">+ Приход</button><button data-act="cashOp" data-type="expense">− Расход</button></div>`)+
  `<div class="grid g4" style="margin-bottom:14px"><div class="kpi hi"><span>Приход</span><b>${money(sum(inc,p=>p.amount))}</b></div><div class="kpi"><span>Расход</span><b>${money(sum(exp,p=>p.amount))}</b></div><div class="kpi"><span>Остаток</span><b>${money(sum(inc,p=>p.amount)-sum(exp,p=>p.amount))}</b></div>
  <div class="kpi"><span>По способам</span>${Object.entries(bym).map(([k,v])=>`<div class="row sb sm"><span>${esc(METH[k]||k)}</span><b>${money(v)}</b></div>`).join('')||'<b>—</b>'}</div></div>
  <div class="card">${payTable(ps,true)}</div>${has('fiscal')?'<p class="mut sm">Фискальные чеки (ККМ) будут отправляться автоматически после подключения Webkassa на этапе 2.</p>':''}`;
}
function bStock(){
  return head('Склад','Остатки списываются автоматически при оплате услуги, если у неё указан расход',`<button class="pri" data-act="editItem">+ Позиция</button>`)+
  `<div class="card"><div class="scroll"><table class="stack"><thead><tr><th>Позиция</th><th>Остаток</th><th>Минимум</th><th>Себестоимость</th><th>Сумма</th><th></th></tr></thead><tbody>${S.d.stock.slice().sort((a,b)=>String(a.name).localeCompare(b.name)).map(i=>{ const low=num(i.qty)<=num(i.min); return `<tr><td><b>${esc(i.name)}</b>${low?' <span class="pill bad">заканчивается</span>':''}</td><td>${esc(i.qty)} ${esc(i.unit)}</td><td>${esc(i.min)}</td><td class="nowrap">${money(i.cost)}</td><td class="nowrap">${money(num(i.qty)*num(i.cost))}</td><td class="nowrap"><button class="sm" data-act="stockMove" data-id="${esc(i.id)}" data-dir="1">Приход</button> <button class="sm" data-act="stockMove" data-id="${esc(i.id)}" data-dir="-1">Списать</button> <button class="sm ghost" data-act="editItem" data-id="${esc(i.id)}">Изм.</button></td></tr>`; }).join('')||'<tr><td colspan="6" class="empty">Склад пуст</td></tr>'}</tbody></table></div>
  <p class="row sb"><span class="mut">Стоимость остатков</span><b>${money(sum(S.d.stock,i=>num(i.qty)*num(i.cost)))}</b></p></div>`;
}
function barsOf(obj,label){ const e=Object.entries(obj).sort((a,b)=>b[1]-a[1]).slice(0,8); const mx=Math.max(1,...e.map(x=>x[1])); return e.length?`<div class="bars">${e.map(([k,v])=>`<div class="bar"><span>${esc(label(k))}</span><i style="width:${v/mx*100}%"></i><b class="nowrap">${money(v)}</b></div>`).join('')}</div>`:'<p class="mut">Нет данных</p>'; }
function bAnalytics(){
  const R=periodRange(S.period); const inc=S.d.payments.filter(p=>p.type==='income'&&inR(p.date,R));
  const ap=S.d.appts.filter(a=>inR(a.date,R)&&a.date<=today());
  const byS={},byV={},bySrc={}; inc.forEach(p=>{ if(p.staffId) byS[p.staffId]=(byS[p.staffId]||0)+num(p.amount); if(p.serviceId) byV[p.serviceId]=(byV[p.serviceId]||0)+num(p.amount); });
  S.d.clients.forEach(c=>bySrc[c.source||'Не указан']=(bySrc[c.source||'Не указан']||0)+1);
  const cl={}; S.d.appts.filter(a=>a.status==='paid').forEach(a=>cl[a.clientId]=(cl[a.clientId]||0)+1);
  const ret=Object.values(cl); const retPct=ret.length?Math.round(ret.filter(x=>x>1).length/ret.length*100):0;
  const noshow=ap.length?Math.round(ap.filter(a=>a.status==='noshow').length/ap.length*100):0;
  const online=ap.length?Math.round(ap.filter(a=>a.source==='online').length/ap.length*100):0;
  const total=sum(inc,p=>p.amount);
  const srcMx=Math.max(1,...Object.values(bySrc));
  return head('Аналитика','Цифры по оплатам и визитам',periodSel())+
  `<div class="grid g4" style="margin-bottom:14px"><div class="kpi hi"><span>Выручка</span><b>${money(total)}</b></div><div class="kpi"><span>Средний чек</span><b>${money(inc.length?total/inc.length:0)}</b></div><div class="kpi"><span>Возвращаются повторно</span><b>${retPct}%</b><em>клиентов с 2+ визитами</em></div><div class="kpi"><span>Не пришли / онлайн-записи</span><b>${noshow}% / ${online}%</b></div></div>
  <div class="grid g2"><div class="card"><h2>Выручка по сотрудникам</h2>${barsOf(byS,sName)}</div><div class="card"><h2>Выручка по услугам</h2>${barsOf(byV,vName)}</div>
  ${has('calendar')?(()=>{ const t0=tenant(); const h=t0.hours||{from:9,to:21}; const first=S.d.appts.map(a=>a.date).sort()[0]||today(); const a0=first>R[0]?first:R[0]; let days=0; for(let d=a0;d<=today()&&days<400;d=addDays(d,1)) days++;
     const cap=Math.max(1,days*(h.to-h.from)*60); const occ={}; S.d.staff.filter(x=>x.active!==false).forEach(x=>occ[x.id]=0);
     ap.filter(a=>a.status!=='cancel'&&a.status!=='noshow'&&occ[a.staffId]!=null).forEach(a=>occ[a.staffId]+=num(a.dur)||30);
     const e=Object.entries(occ).map(([k,v])=>[k,Math.min(100,Math.round(v/cap*100))]).sort((a,b)=>b[1]-a[1]);
     const wdv=[0,0,0,0,0,0,0]; inc.forEach(p=>{ const [y,m,d]=p.date.split('-').map(Number); wdv[(new Date(y,m-1,d).getDay()+6)%7]+=num(p.amount); }); const wmx=Math.max(1,...wdv); const WDL=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
     return `<div class="card"><h2>Загрузка сотрудников</h2><p class="mut sm" style="margin-top:-6px">Доля рабочего времени, занятая записями, за ${days} дн.</p><div class="bars">${e.map(([k,v])=>`<div class="bar"><span>${esc(sName(k))}</span><i style="width:${v}%;${v<40?'background:#e5534b':''}"></i><b>${v}%</b></div>`).join('')||'<p class="mut">Нет сотрудников</p>'}</div><p class="mut sm">Ниже 40% отмечено красным: есть свободные окна, их можно закрыть акцией или рассылкой.</p></div>
     <div class="card"><h2>Выручка по дням недели</h2><div class="cols" style="height:150px">${wdv.map((v,i)=>`<div title="${WDL[i]}: ${money(v)}"><i style="height:${v/wmx*100}%"></i><small>${WDL[i]}</small></div>`).join('')}</div></div>`; })():''}
  <div class="card"><h2>Откуда клиенты</h2><div class="bars">${Object.entries(bySrc).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="bar"><span>${esc(k)}</span><i style="width:${v/srcMx*100}%"></i><b>${v}</b></div>`).join('')}</div></div>
  <div class="card"><h2>Кого вернуть</h2>${sleeping(45).slice(0,8).map(c=>`<div class="row sb" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(c.name)}<div class="mut sm">не был(а) с ${dt(c.last)}</div></span>${has('whatsapp')?`<a href="${esc(wa(c.phone,'Здравствуйте, '+c.name.split(' ')[0]+'! Давно не виделись, для вас скидка 10% на следующий визит в '+tenant().name+'.'))}" target="_blank" rel="noopener">Написать</a>`:''}</div>`).join('')||'<p class="mut">Все клиенты активны</p>'}</div></div>`;
}
function sleeping(days){ const st=clientStats(); const lim=addDays(today(),-days); return S.d.clients.map(c=>({...c,last:(st[c.id]||{}).last||''})).filter(c=>c.last&&c.last<lim).sort((a,b)=>a.last.localeCompare(b.last)); }

/* --- modules --- */
function siteCodeCard(){
  const link=bookLink(S.tid), col=safeColor(tenant().color)||safeColor(niche().color)||'#101418';
  const btn=`<a href="${link}" target="_blank" rel="noopener" style="display:inline-block;padding:14px 26px;border-radius:12px;background:${col};color:#fff;font:600 16px/1.2 system-ui,-apple-system,sans-serif;text-decoration:none">Записаться онлайн</a>`;
  const frame=`<iframe src="${link}" title="Онлайн-запись" loading="lazy" style="width:100%;max-width:480px;height:780px;border:0;border-radius:16px;box-shadow:0 2px 16px rgba(0,0,0,.12)"></iframe>`;
  return `<div class="card" style="margin-bottom:14px"><h2>На сайт бизнеса</h2><p class="mut sm" style="margin-top:0">Скопируйте код и вставьте на сайт: в Tilda это блок «HTML-код» (T123), в WordPress блок «Произвольный HTML». Услуги, цены и свободное время подтянутся сами.</p>
  <div class="two"><div><b>Кнопка «Записаться»</b><p class="mut sm" style="margin:4px 0 8px">Открывает запись в новой вкладке.</p><div style="margin-bottom:8px">${btn}</div><textarea id="siteBtn" readonly rows="4">${esc(btn)}</textarea><button data-act="copyField" data-f="siteBtn" style="margin-top:6px">Копировать код кнопки</button></div>
  <div><b>Запись прямо на странице</b><p class="mut sm" style="margin:4px 0 8px">Окно записи встраивается в сайт, клиент никуда не уходит.</p><textarea id="siteFrame" readonly rows="4">${esc(frame)}</textarea><button data-act="copyField" data-f="siteFrame" style="margin-top:6px">Копировать код окна</button></div></div></div>`;
}
function bOnline(){
  const on=S.d.appts.filter(a=>a.source==='online');
  return head('Онлайн-запись и приложение клиента','Клиент записывается сам: из Instagram, 2GIS, WhatsApp или приложения',`<button class="pri" data-act="nav" data-h="c-${esc(S.tid)}">Открыть приложение клиента</button>`)+
  `<div class="grid g3" style="margin-bottom:14px"><div class="kpi hi"><span>Онлайн-записей всего</span><b>${on.length}</b></div><div class="kpi"><span>За 30 дней</span><b>${on.filter(a=>a.date>=addDays(today(),-29)).length}</b></div><div class="kpi"><span>Часы для записи</span><b>${hFrom(tenant())}:00–${hTo(tenant())}:00</b></div></div>
  <div class="card" style="margin-bottom:14px"><h2>Ссылка для Instagram, 2GIS и WhatsApp</h2><div class="row" style="align-items:flex-start;gap:18px;flex-wrap:wrap"><div id="olqr" class="qrBox" style="margin:0"></div><div class="grow" style="min-width:240px">
   <p style="margin-top:0">Поставьте ссылку в шапку профиля Instagram и в карточку 2GIS, а QR распечатайте на ресепшн и на зеркала.</p>
   <div class="row"><input id="olLink" readonly value="${esc(bookLink(S.tid))}" style="flex:1;width:auto"><button data-act="copyField" data-f="olLink">Копировать</button></div>
   <p class="mut sm">${PROD?'Ссылка уже работает: откройте её на телефоне и проверьте запись сами.':'Ссылка и QR заработают с боевой версией на домене aibastau.kz. В прототипе запись открывается во вкладке «Приложение клиента».'}</p></div></div></div>
  ${siteCodeCard()}
  <form class="card fm" data-form="deposit" style="margin-bottom:14px"><h2>Предоплата от неявок</h2><p class="mut sm" style="margin:0">Клиент при онлайн-записи вносит часть суммы через Kaspi. Если не пришёл, предоплата остаётся у бизнеса. Так делают Fresha и Booksy.</p>
  <div class="two"><label>Предоплата, % от услуги (0 = выключено)<input type="number" name="pct" min="0" max="100" value="${esc((tenant().deposit||{}).pct||0)}"></label><label>Только для услуг дороже, ₸<input type="number" name="min" value="${esc((tenant().deposit||{}).min||0)}"></label></div>
  <label>Клиент может сам отменить или перенести запись не позже чем за, часов<input type="number" name="ch" min="0" max="72" value="${esc(tenant().cancelHours??3)}"></label>${(tenant().deposit||{}).pct&&!tenant().kaspiLink&&!tenant().kaspiPhone&&has('kaspi')?'<p class="mut sm" style="margin:0">Чтобы клиент сразу видел кнопку оплаты, добавьте ссылку Kaspi в разделе «Kaspi-оплата».</p>':''}<button class="pri">Сохранить</button></form>
  <div class="card"><h2>Как это работает у клиента</h2><ol><li>Клиент открывает ссылку из шапки Instagram или приложение.</li><li>Выбирает услугу, ${esc(niche().staffT.toLowerCase())}а, день и свободное время. Занятые слоты скрыты.</li><li>Оставляет имя и телефон. Запись сразу появляется в журнале с пометкой «онлайн».</li>${has('whatsapp')?'<li>Приходит подтверждение и напоминание в WhatsApp.</li>':''}</ol><p class="mut sm">${PROD?'Клиент может установить страницу записи на телефон как приложение: иконка бизнеса на экране, записи и бонусы в одном месте.':'В демо приложение открывается во вкладке «Приложение клиента». На этапе 2: своя ссылка вида aibastau.kz/'+esc(S.tid)+' и мобильное приложение.'}</p></div>`;
}
function waTpl(){ const t=tenant(); return Object.assign({remind:'Здравствуйте, {имя}! Напоминаем о записи в {бизнес} завтра в {время}: {услуга}. Ответьте 1, чтобы подтвердить, или 2, чтобы перенести.', after:'{имя}, спасибо, что выбрали {бизнес}! Оцените визит от 1 до 5, нам важно ваше мнение.', bday:'{имя}, с днём рождения! Дарим скидку 15% на любую услугу в {бизнес} в течение недели.'}, t.wa||{}); }
function fillTpl(tpl,a){ const c=byId(S.d.clients,a.clientId)||{name:''}; return tpl.replace(/\{имя\}/g,String(c.name).split(' ')[0]).replace(/\{бизнес\}/g,tenant().name).replace(/\{время\}/g,a.time||'').replace(/\{услуга\}/g,vName(a.serviceId)); }
function bWhatsapp(){
  const tm=addDays(today(),1); const list=S.d.appts.filter(a=>a.date===tm&&a.status==='booked').sort((a,b)=>a.time.localeCompare(b.time)); const tp=waTpl();
  return head('WhatsApp: напоминания и бот','Шаблоны сообщений и напоминания на завтра')+
  `<div class="note" style="margin-bottom:14px">${PROD?'Кнопка «Отправить» открывает WhatsApp с готовым текстом: одно нажатие на клиента. Полностью автоматическая отправка и бот записи включаются после подключения номера бизнеса к WhatsApp Business API (Wazzup или 360dialog, оплачивается отдельно).':'В демо кнопка «Отправить» открывает WhatsApp с готовым текстом. Автоматическая отправка и бот записи подключаются через WhatsApp Business API (Wazzup или 360dialog) на этапе 2.'}</div>
  ${autoCard(list.length)}
  <div class="grid g2"><div class="card"><h2>Напомнить на завтра (${list.length})</h2>${list.map(a=>{ const c=byId(S.d.clients,a.clientId)||{}; return `<div class="row sb" style="padding:8px 0;border-bottom:1px solid var(--line)"><span><b>${esc(a.time)}</b> ${esc(c.name||'')}<div class="mut sm">${esc(vName(a.serviceId))}</div></span><a href="${esc(wa(c.phone,fillTpl(tp.remind,a)))}" target="_blank" rel="noopener">Отправить</a></div>`; }).join('')||'<p class="mut">На завтра записей нет</p>'}</div>
  <form class="card fm" data-form="waTpl"><h2>Шаблоны</h2><label>Напоминание за сутки<textarea name="remind">${esc(tp.remind)}</textarea></label><label>После визита<textarea name="after">${esc(tp.after)}</textarea></label><label>День рождения<textarea name="bday">${esc(tp.bday)}</textarea></label><p class="mut sm" style="margin:0">Подстановки: {имя}, {бизнес}, {время}, {услуга}</p><button class="pri">Сохранить шаблоны</button></form>
  <div class="card"><h2>Пример диалога бота</h2><div class="chat"><div class="msg u">Здравствуйте, хочу записаться</div><div class="msg a">Здравствуйте! Выберите услугу:\n1. ${esc((S.d.services[0]||{}).name||'Услуга')}\n2. ${esc((S.d.services[1]||{}).name||'Услуга')}\n3. Другое</div><div class="msg u">1</div><div class="msg a">Свободно завтра: 11:00, 14:30, 17:00. Какое время удобно?</div><div class="msg u">14:30</div><div class="msg a">Готово! Вы записаны завтра в 14:30. Напомним за день.</div></div></div></div>`;
}
function autoCfg(){ return Object.assign({remind24:true,remind2:false,review:true,bday:true,comeback:true,noshow:false},tenant().auto||{}); }
function autoCard(nTomorrow){ const a=autoCfg(), t=today(); const paidToday=S.d.appts.filter(x=>x.date===t&&x.status==='paid').length; const bd=S.d.clients.filter(c=>(c.birthday||'').slice(5)===t.slice(5)).length;
  const due=has('calendar')?dueClients().length:0; const ns=S.d.appts.filter(x=>x.date===t&&x.status==='noshow').length;
  const R=[['remind24','Напоминание за сутки','Клиент отвечает 1 или 2: подтверждает или переносит запись',`завтра: ${nTomorrow}`],['remind2','Напоминание за 2 часа','Короткое сообщение с адресом и временем',`завтра: ${nTomorrow}`],
   ['review','Отзыв после визита','Через 2 часа после оплаты просим оценку. Оценки 4–5 ведём в 2GIS и Google, 1–3 сразу владельцу',`сегодня: ${paidToday}`],['bday','Поздравление с днём рождения','Утром в день рождения со скидкой из шаблона',`сегодня: ${bd}`],
   ['comeback','Пора прийти снова','По циклу услуги, если клиент не записался сам',`сейчас: ${due}`],['noshow','После неявки','Предлагаем выбрать новое время',`сегодня: ${ns}`]];
  return `<div class="card" style="margin-bottom:14px"><h2>Автоматизации</h2><p class="mut sm" style="margin-top:-6px">Сообщения уходят сами, без администратора. ${PROD?'Счётчики показывают, кому сегодня нужно написать. Пока сообщения отправляются одним нажатием из списков ниже, сами начнут уходить после подключения WhatsApp Business API.':'В прототипе показываем, кому и сколько уйдёт; реальная отправка заработает с WhatsApp Business API.'}</p>
  <div class="autoList">${R.map(([k,n,d,c])=>`<label class="auto"><input type="checkbox" data-act="autoT" data-k="${k}" ${a[k]?'checked':''}><span class="grow"><b>${n}</b><span class="mut sm">${d}</span></span><span class="pill ${a[k]?'ok':''}">${c}</span></label>`).join('')}</div></div>`; }
function segment(k){ const t=today(); const st=clientStats();
  if(k==='sleep') return sleeping(45); if(k==='bday') return S.d.clients.filter(c=>(c.birthday||'').slice(5,7)===t.slice(5,7));
  if(k==='vip') return S.d.clients.filter(c=>(c.tags||[]).includes('VIP')||((st[c.id]||{}).spent||0)>=100000);
  if(k==='new') return S.d.clients.filter(c=>(c.createdAt||'')>=addDays(t,-30)); return S.d.clients; }
const SEG={all:'Все клиенты',sleep:'Не приходили 45+ дней',bday:'Именинники этого месяца',vip:'VIP и потратившие 100 000 ₸+',new:'Новые за 30 дней'};
function bMailing(){
  const k=S.app.seg||'sleep'; const r=segment(k);
  return head('Рассылки','Выберите сегмент, напишите текст и отправьте')+
  `<div class="grid g2"><form class="card fm" data-form="campaign"><label>Сегмент<select name="seg" id="segsel">${Object.entries(SEG).map(([x,n])=>`<option value="${x}" ${x===k?'selected':''}>${n} · ${segment(x).length}</option>`).join('')}</select></label>
  <label>Название<input name="name" value="Акция ${MON[new Date().getMonth()]}" required></label><label>Текст<textarea name="text" required>{имя}, для вас скидка 10% до конца месяца в ${esc(tenant().name)}! Запись: ${esc(tenant().phone||'')}</textarea></label>
  <button class="pri">Сохранить рассылку на ${r.length} получателей</button></form>
  <div class="card"><h2>Получатели · ${r.length}</h2><div style="max-height:360px;overflow:auto">${r.map(c=>`<div class="row sb" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(c.name)} <span class="mut sm">${esc(c.phone)}</span></span><a href="${esc(wa(c.phone,'Здравствуйте, '+String(c.name).split(' ')[0]+'!'))}" target="_blank" rel="noopener">WhatsApp</a></div>`).join('')||'<p class="mut">В сегменте пусто</p>'}</div></div></div>
  <div class="card" style="margin-top:14px"><h2>История рассылок</h2>${S.d.campaigns.slice().sort((a,b)=>String(b.date).localeCompare(a.date)).map(c=>`<div class="row sb" style="padding:6px 0;border-bottom:1px solid var(--line)"><span><b>${esc(c.name)}</b> <span class="mut sm">${esc(SEG[c.seg]||'')}</span><div class="sm">${esc(c.text)}</div></span><span class="nowrap">${dt(c.date)} · ${esc(c.count)} чел.</span></div>`).join('')||'<p class="mut">Рассылок ещё не было</p>'}</div>`;
}
function bLoyalty(){
  const t=tenant(); const top=S.d.clients.filter(c=>num(c.bonus)>0).sort((a,b)=>num(b.bonus)-num(a.bonus));
  return head('Бонусы и кэшбэк','Клиент получает процент от оплаты на бонусный счёт и тратит его при следующем визите')+
  `<div class="grid g2"><form class="card fm" data-form="loyalty"><h2>Правила</h2><label>Кэшбэк, % от оплаты<input name="pct" type="number" min="0" max="50" value="${esc(t.loyaltyPct??5)}"></label><label>Бонусами можно оплатить до, % чека<input name="maxPct" type="number" min="0" max="100" value="${esc(t.loyaltyMax??30)}"></label><button class="pri">Сохранить</button></form>
  <div class="card"><h2>Бонусы на счетах</h2><div class="kpi hi" style="margin-bottom:10px"><span>Всего бонусов у клиентов</span><b>${money(sum(top,c=>c.bonus))}</b></div>${top.slice(0,10).map(c=>`<div class="row sb" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(c.name)}</span><b>${money(c.bonus)}</b></div>`).join('')||'<p class="mut">Пока ни у кого нет бонусов</p>'}</div></div>`;
}
/* ---- подарочные сертификаты: продажа в салоне и онлайн-заявки со страницы записи ---- */
const certSold = c=>c.status!=='pending'&&c.status!=='cancel';
const certLive = c=>certSold(c)&&c.status!=='used'&&num(c.balance)>0&&!(c.expires&&c.expires<today());
const certDays = ()=>Math.min(1095,Math.max(30,num(tenant()&&tenant().certDays)||180));
const certNoms = t=>(Array.isArray(t&&t.certNoms)&&t.certNoms.length?t.certNoms:[10000,20000,30000,50000]).map(Number).filter(x=>x>=1000).slice(0,6);
const giftUrl = c=>c&&c.token?(window.AIB_CFG?location.origin+location.pathname:'https://aibastau.kz/app/')+'#g-'+c.token:'';
// Номер сертификата: 8 случайных знаков без похожих (0/O, 1/I/L), криптостойкий генератор, как в базе (app.cert_code).
const CODE_ABC='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = ()=>{ let c; do{ const b=crypto.getRandomValues(new Uint8Array(8)); const x=Array.from(b,v=>CODE_ABC[v%32]).join(''); c='AB-'+x.slice(0,4)+'-'+x.slice(4); }while((S.d.certs||[]).some(y=>String(y.code).toLowerCase()===c.toLowerCase())); return c; };
const uuid4 = ()=>(window.crypto&&crypto.randomUUID)?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,ch=>{ const r=Math.random()*16|0; return (ch==='x'?r:(r&3|8)).toString(16); });
const GIFT_KEY='aib_gift';
const giftToks = tid=>{ try{ return (JSON.parse(localStorage.getItem(GIFT_KEY)||'{}')[tid])||[]; }catch(e){ return []; } };
const addGiftTok = (tid,tok)=>{ if(!tid||!tok) return; try{ const all=JSON.parse(localStorage.getItem(GIFT_KEY)||'{}'); all[tid]=[tok,...(all[tid]||[]).filter(x=>x!==tok)].slice(0,10); localStorage.setItem(GIFT_KEY,JSON.stringify(all)); }catch(e){} };
function certPayText(c){ const t=tenant(); return `Здравствуйте${c.buyer?', '+String(c.buyer).split(' ')[0]:''}! Получили вашу заявку на подарочный сертификат ${money(c.nominal)} в «${t.name}».`+(t.kaspiLink?`\nОплатить в Kaspi: ${t.kaspiLink}`:t.kaspiPhone?`\nОплатить можно переводом Kaspi на номер ${t.kaspiPhone}.`:'\nСейчас пришлём счёт Kaspi.'); }
function certReadyText(c){ const t=tenant(); const u=giftUrl(c); return `Ваш подарочный сертификат в «${t.name}» готов: ${money(c.nominal)}${c.recipient?' для '+c.recipient:''}.\nКод: ${c.code}${c.expires?', действует до '+dt(c.expires):''}.`+(u?`\nОткрыть сертификат и отправить получателю: ${u}`:''); }
function giftCardHtml(c,t){ const sold=certSold(c);
  return `<div class="cert gift" style="--tc:${esc(t.color||'#0b7a83')}"><div class="row sb" style="flex-wrap:nowrap;align-items:flex-start;gap:10px"><span>${esc(t.name)}</span>${brandMark(t,'bm')}</div><div><small>${esc(ct('giftCard'))}</small><b>${money(sold&&c.status!=='used'?c.balance:c.nominal)}</b>${c.recipient?`<div class="sm">${esc(ct('giftFor',c.recipient))}</div>`:''}</div><div><span class="code">${sold&&c.code?esc(c.code):'AB-••••-••••'}</span>${sold&&c.expires?`<div class="sm" style="opacity:.85">${esc(ct('validTo',cdt(c.expires)))}</div>`:''}</div></div>`; }
function giftPill(c){ const k=c.status==='pending'?['warn','giftWait']:c.status==='cancel'?['','giftCancel']:(c.status==='used'||num(c.balance)<=0)?['','giftUsed']:(c.expires&&c.expires<today())?['bad','giftExp']:['ok','giftActive'];
  return `<span class="pill ${k[0]}">${esc(ct(k[1]))}</span>`; }
function certStatus(c){ return c.status==='pending'?'<span class="pill warn">Ждёт оплаты</span>':c.status==='cancel'?'<span class="pill">Заявка отменена</span>':c.status==='used'||num(c.balance)<=0?'<span class="pill">Погашен</span>':c.expires&&c.expires<today()?'<span class="pill bad">Истёк</span>':'<span class="pill ok">Активен</span>'; }
function bCerts(){
  const t=tenant(); const q=S.app.cq||''; const found=q?S.d.certs.find(c=>String(c.code).toLowerCase()===q.toLowerCase().trim()):null;
  const sold=S.d.certs.filter(certSold), act=sold.filter(certLive);
  const pend=S.d.certs.filter(c=>c.status==='pending').sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const owner=S.role==='owner';
  return head('Подарочные сертификаты','Продажа в салоне и онлайн, проверка и погашение',ro()?'':`<button class="pri" data-act="newCert">+ Продать сертификат</button>`)+
  (pend.length?`<div class="card" style="margin-bottom:14px;border:2px solid var(--tc,#0b7a83)"><h2>Заявки с сайта ждут оплаты <span class="pill warn">${pend.length}</span></h2><p class="mut sm" style="margin-top:-4px">Клиент оформил сертификат на странице записи и платит через Kaspi. Проверьте поступление в Kaspi Business и нажмите «Оплата получена»: сертификат начнёт действовать, а покупатель увидит код у себя на странице.</p>
    ${pend.map(c=>`<div class="row sb" style="padding:10px 0;border-top:1px solid var(--line);align-items:flex-start;gap:10px"><span><b>${money(c.nominal)}</b> · ${esc(c.buyer||'')}${c.buyerPhone?', '+esc(c.buyerPhone):''}<div class="mut sm">${c.recipient?'Кому: '+esc(c.recipient):'Получатель не указан'}${c.msg?' · «'+esc(c.msg)+'»':''} · заявка ${dt(c.createdAt)}</div></span>
      <span class="row" style="gap:6px">${c.buyerPhone?`<a class="btn sm" href="${esc(wa(c.buyerPhone,certPayText(c)))}" target="_blank" rel="noopener">Написать в WhatsApp</a>`:''}${ro()?'':`<button class="sm pri" data-act="certPaid" data-id="${esc(c.id)}">Оплата получена</button><button class="sm ghost danger" data-act="certCancel" data-id="${esc(c.id)}">Отменить</button>`}</span></div>`).join('')}</div>`:'')+
  `<div class="grid g4" style="margin-bottom:14px"><div class="kpi hi"><span>Продано сертификатов</span><b>${sold.length}</b></div><div class="kpi"><span>На сумму</span><b>${money(sum(sold,c=>c.nominal))}</b></div><div class="kpi"><span>Остаток к погашению</span><b>${money(sum(act,c=>c.balance))}</b></div><div class="kpi"><span>Активных</span><b>${act.length}</b></div></div>
  <div class="grid g2"><div class="card"><h2>Проверить и погасить</h2><form class="row" data-form="certFind"><input name="code" placeholder="Номер, например AB-1234-5678" value="${esc(q)}" style="flex:1;width:auto"><button>Найти</button></form>
  ${q?(found?`<div class="cert" style="--tc:${esc(t.color)};margin-top:12px"><span>${esc(t.name)}</span><b>${money(found.balance)}</b><span>${esc(found.code)}${found.expires?' · до '+dt(found.expires):''}${found.recipient?' · '+esc(found.recipient):''}</span></div>
    <div class="row" style="margin-top:10px">${certStatus(found)}</div>
    ${found.status==='pending'?`<p class="mut sm">Сертификат ещё не оплачен: это заявка с сайта.</p>${ro()?'':`<div class="row"><button class="pri" data-act="certPaid" data-id="${esc(found.id)}">Оплата получена</button></div>`}`:found.status==='cancel'?'<p class="mut sm">Заявка отменена, сертификат не действует.</p>':ro()?'':`<div class="row" style="margin-top:10px"><button class="pri" data-act="redeemCert" data-id="${esc(found.id)}" ${num(found.balance)<=0?'disabled':''}>Погасить сумму</button></div>`}`:'<p class="mut">Сертификат не найден</p>'):''}</div>
  <div class="card"><h2>Онлайн-продажа</h2><div class="cert" style="--tc:${esc(t.color)}"><span>${esc(t.name)}</span><b>${money(certNoms(t)[1]||certNoms(t)[0]||20000)}</b><span>AB-0000-0000 · подарочный сертификат</span></div>
    <p class="mut sm">На странице записи есть кнопка «Подарить сертификат»: клиент выбирает сумму, пишет, кому подарок, и платит через Kaspi. Заявка появляется здесь${has('telegram')?' и в Telegram':''}. После подтверждения оплаты покупатель получает ссылку на сертификат и может переслать её получателю.</p>
    ${owner&&!ro()?`<form class="fm" data-form="certCfg"><label>Суммы на выбор, ₸<input name="noms" value="${esc(certNoms(t).join(', '))}" placeholder="10000, 20000, 30000, 50000"></label><label>Срок действия, дней<input type="number" name="days" min="30" max="1095" value="${certDays()}"></label>
      ${has('kaspi')?(!t.kaspiLink&&!t.kaspiPhone?'<div class="note">Укажите ссылку Kaspi в разделе «Kaspi», чтобы клиент мог оплатить сразу.</div>':''):`<label>Ссылка на оплату Kaspi<input name="kaspiLink" value="${esc(t.kaspiLink||'')}" placeholder="https://pay.kaspi.kz/pay/..." inputmode="url"></label><label>Номер для перевода Kaspi<input name="kaspiPhone" value="${esc(t.kaspiPhone||'')}" placeholder="+7 7__ ___ __ __" inputmode="tel"></label>`}
      <button>Сохранить</button></form>`:''}</div></div>
  <div class="card" style="margin-top:14px"><div class="scroll"><table class="stack"><thead><tr><th>Номер</th><th>Покупатель → кому</th><th>Номинал</th><th>Остаток</th><th>Действует до</th><th>Статус</th><th></th></tr></thead><tbody>${S.d.certs.slice().sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).map(c=>`<tr><td class="nowrap"><b>${esc(c.code)}</b>${c.online?'<div class="mut sm">с сайта</div>':''}</td><td>${esc(c.buyer||'')} → ${esc(c.recipient||'')}</td><td class="nowrap">${money(c.nominal)}</td><td class="nowrap">${money(c.balance)}</td><td>${c.expires?dt(c.expires):''}</td><td>${certStatus(c)}</td><td>${certLive(c)&&c.online&&c.buyerPhone?`<a class="btn sm" href="${esc(wa(c.buyerPhone,certReadyText(c)))}" target="_blank" rel="noopener">WhatsApp</a>`:''}</td></tr>`).join('')||'<tr><td colspan="7" class="empty">Сертификатов ещё нет</td></tr>'}</tbody></table></div></div>`;
}
function bSubs(){
  return head('Абонементы','Пакеты посещений и остаток визитов',`<button class="pri" data-act="newSub">+ Продать абонемент</button>`)+
  `<div class="card"><div class="scroll"><table class="stack"><thead><tr><th>Клиент</th><th>Абонемент</th><th>Осталось</th><th>Действует до</th><th>Цена</th><th></th></tr></thead><tbody>${S.d.subs.map(s=>`<tr><td><b>${esc(cName(s.clientId))}</b></td><td>${esc(s.name)}</td><td><b>${esc(s.left)}</b> из ${esc(s.visits)}</td><td>${dt(s.expires)}</td><td class="nowrap">${money(s.price)}</td><td><button class="sm" data-act="useSub" data-id="${esc(s.id)}" ${num(s.left)<=0?'disabled':''}>Отметить визит</button></td></tr>`).join('')||'<tr><td colspan="6" class="empty">Абонементов нет</td></tr>'}</tbody></table></div></div>`;
}
function bReviews(){
  const r=S.d.reviews; const avg=r.length?sum(r,x=>x.rating)/r.length:0; const by={};
  r.forEach(x=>{ (by[x.staffId]=by[x.staffId]||[]).push(num(x.rating)); });
  return head('Отзывы и рейтинг','Оценки после визита',ro()?'':`<button class="pri" data-act="newReview">+ Отзыв</button>`)+
  `<div class="grid g3" style="margin-bottom:14px"><div class="kpi hi"><span>Средняя оценка</span><b>${avg.toFixed(1)} из 5</b></div><div class="kpi"><span>Отзывов</span><b>${r.length}</b></div><div class="kpi"><span>Лучший сотрудник</span><b style="font-size:19px">${esc(sName((Object.entries(by).sort((a,b)=>sum(b[1])/b[1].length-sum(a[1])/a[1].length)[0]||[])[0]))}</b></div></div>
  <div class="card">${r.slice().sort((a,b)=>String(b.date).localeCompare(a.date)).map(x=>`<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="row sb"><b>${esc(x.clientName)}</b><span style="color:#d4a017">${'★'.repeat(num(x.rating))}${'☆'.repeat(5-num(x.rating))}</span></div><div>${esc(x.text)}</div><div class="mut sm">${dt(x.date)} · ${esc(sName(x.staffId))}</div></div>`).join('')||'<p class="mut">Отзывов нет</p>'}</div>`;
}
function bDeals(){
  return head('Воронка продаж','Заявки и сделки по этапам',`<button class="pri" data-act="newDeal">+ Заявка</button>`)+
  `<div class="kan">${STAGES.map(([k,n],i)=>{ const it=S.d.deals.filter(d=>(d.stage||'new')===k); return `<div class="lane"><div class="row sb"><b>${n}</b><span class="mut sm">${it.length} · ${money(sum(it,d=>d.amount))}</span></div>${it.map(d=>`<div class="it"><b>${esc(d.title)}</b><div>${esc(d.clientName)}</div><div class="mut sm">${esc(d.phone||'')}</div><div class="row sb" style="margin-top:6px"><b>${money(d.amount)}</b><span>${i>0?`<button class="sm" data-act="dealMove" data-id="${esc(d.id)}" data-to="${STAGES[i-1][0]}" aria-label="Назад">←</button>`:''} ${i<3?`<button class="sm" data-act="dealMove" data-id="${esc(d.id)}" data-to="${STAGES[i+1][0]}" aria-label="Дальше">→</button>`:''} <button class="sm ghost danger" data-act="delDeal" data-id="${esc(d.id)}" aria-label="Удалить">✕</button></span></div></div>`).join('')}</div>`; }).join('')}</div>`;
}
function bPayroll(){
  const R=periodRange(S.period); const inc=S.d.payments.filter(p=>p.type==='income'&&inR(p.date,R));
  return head('Зарплаты','Процент от оплаченных услуг за период',periodSel())+
  `<div class="card"><div class="scroll"><table class="stack"><thead><tr><th>Сотрудник</th><th>Услуг оплачено</th><th>Выручка</th><th>Процент</th><th class="r">К выплате</th></tr></thead><tbody>${S.d.staff.map(s=>{ const ps=inc.filter(p=>p.staffId===s.id); const r=sum(ps,p=>p.amount); return `<tr><td><b>${esc(s.name)}</b></td><td>${ps.length}</td><td class="nowrap">${money(r)}</td><td>${esc(s.percent||0)}%</td><td class="r nowrap"><b>${money(r*num(s.percent)/100)}</b></td></tr>`; }).join('')}</tbody></table></div>
  <p class="row sb"><span class="mut">Итого фонд оплаты</span><b>${money(sum(S.d.staff,s=>sum(inc.filter(p=>p.staffId===s.id),p=>p.amount)*num(s.percent)/100))}</b></p></div>`;
}
function bMedcard(){
  const list=S.d.clients.filter(c=>c.med&&((c.med.allergy&&c.med.allergy!=='Нет')||(c.med.contra&&c.med.contra!=='Нет')));
  return head('Медкарта и анкета','Противопоказания видны администратору при записи и в карточке клиента')+
  `<div class="grid g2"><div class="card"><h2>Клиенты с отметками · ${list.length}</h2>${list.map(c=>`<div class="row sb click" data-act="openClient" data-id="${esc(c.id)}" style="padding:8px 0;border-bottom:1px solid var(--line);cursor:pointer"><span><b>${esc(c.name)}</b><div class="sm">Аллергия: ${esc(c.med.allergy)} · Противопоказания: ${esc(c.med.contra)}</div></span><span class="pill bad">внимание</span></div>`).join('')||'<p class="mut">Нет клиентов с противопоказаниями</p>'}</div>
  <div class="card"><h2>Анкета перед первой процедурой</h2><ol class="sm"><li>Аллергические реакции, препараты</li><li>Противопоказания: беременность, онкология, кожные заболевания, эпилепсия</li><li>Фототип кожи (I–VI)</li><li>Принимаемые лекарства, загар за последние 2 недели</li><li>Согласие на процедуру и обработку персональных данных</li></ol><p class="mut sm">Клиент заполняет анкету сам по ссылке и подписывает пальцем на телефоне. Ссылка приходит после онлайн-записи или отправляется из WhatsApp.</p>
  <div class="row"><button data-act="nav" data-h="${esc(anketaHash(S.d.clients.find(c=>!(c.med&&c.med.signedAt))))}">Открыть анкету как клиент</button></div></div>
  <div class="card"><h2>Подписаны онлайн · ${S.d.clients.filter(c=>c.med&&c.med.signedAt).length}</h2>${S.d.clients.filter(c=>c.med&&c.med.signedAt).sort((a,b)=>String(b.med.signedAt).localeCompare(a.med.signedAt)).slice(0,8).map(c=>`<div class="row sb click" data-act="openClient" data-id="${esc(c.id)}" style="padding:8px 0;border-bottom:1px solid var(--line);cursor:pointer"><span><b>${esc(c.name)}</b><div class="sm">${dt(c.med.signedAt)} · ${esc(c.med.contra)}${c.med.wish?' · '+esc(c.med.wish):''}</div></span>${c.med.sig&&/^data:image\/png;base64,/.test(c.med.sig)?`<img src="${esc(c.med.sig)}" alt="Подпись" style="height:34px;background:#fff;border:1px solid var(--line);border-radius:6px">`:''}</div>`).join('')||'<p class="mut">Пока никто не подписал. Откройте анкету как клиент и попробуйте.</p>'}</div></div>`;
}
function kaspiOk(u){ return /^https:\/\/(pay\.)?kaspi\.kz\//i.test(String(u||'').trim()); }
function bKaspi(){
  const t=tenant(); const link=t.kaspiLink||'', ph=t.kaspiPhone||'';
  const unpaid=S.d.appts.filter(a=>(a.status==='booked'||a.status==='came')&&a.date<=addDays(today(),2)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).slice(0,12);
  const cfg=`<form class="card fm" data-form="kaspiCfg"><h2>Ваш Kaspi</h2><p class="mut sm" style="margin:0">Ссылка на оплату есть в приложении Kaspi Business: «Kaspi QR» → «Ссылка на оплату» (вид pay.kaspi.kz/pay/…). Клиент открывает её и платит в Kaspi.kz.</p>
    <label>Ссылка на оплату Kaspi<input name="kaspiLink" value="${esc(link)}" placeholder="https://pay.kaspi.kz/pay/..." inputmode="url"></label>
    <label>Номер для перевода Kaspi, если клиентам так удобнее<input name="kaspiPhone" value="${esc(ph)}" placeholder="+7 7__ ___ __ __" inputmode="tel"></label><button class="pri">Сохранить</button></form>`;
  const how=`<div class="card"><h2>Как это работает</h2><ol><li>Вставьте ссылку на оплату из Kaspi Business.</li><li>Выставляете счёт здесь: клиент получает в WhatsApp сумму и ссылку или QR.</li><li>Клиент платит в Kaspi.kz. Оплата приходит в ваш Kaspi Business.</li><li>Вы нажимаете «Оплата пришла», и запись закрывается, деньги попадают в кассу.</li>${has('online')?'<li>Если включена предоплата, клиент после онлайн-записи сразу видит кнопку «Оплатить в Kaspi».</li>':''}</ol><p class="mut sm">Деньги идут напрямую вам, AiBastau их не касается и комиссию не берёт.</p></div>`;
  if(!link&&!ph) return head('Kaspi-оплата','Счёт клиенту по ссылке и QR вашего Kaspi')+`<div class="grid g2" style="align-items:start">${cfg}${how}</div>`;
  const inv=S.kaspiInv&&S.kaspiInv.tid===t.id?S.kaspiInv:null;
  return head('Kaspi-оплата','Счёт клиенту по ссылке и QR вашего Kaspi')+
  `<div class="grid g2" style="align-items:start"><form class="card fm" data-form="kaspi"><h2>Выставить счёт</h2><label>За что<select name="ap"><option value="">Произвольная сумма</option>${unpaid.map(a=>`<option value="${esc(a.id)}">${dt(a.date)} ${esc(a.time)} · ${esc(cName(a.clientId))} · ${money(a.price)}</option>`).join('')}</select></label><label>Сумма, ₸ (для произвольной)<input name="amount" type="number" min="1" placeholder="10000"></label><button class="pri">Создать счёт</button></form>
  <div class="card" id="kaspiOut">${inv?kaspiInvHtml(inv):'<h2>Счёт для клиента</h2><p class="mut">Выберите запись или сумму слева</p>'}</div></div>
  <div class="grid g2" style="margin-top:14px;align-items:start">${cfg}${how}</div>`;
}
function kaspiText(inv){ const t=tenant(); const c=inv.clientId?byId(S.d.clients,inv.clientId):null;
  return `Здравствуйте${c?', '+String(c.name).split(' ')[0]:''}! ${inv.what?inv.what+' в ':'Оплата в '}${t.name}: ${money(inv.amount)}.`+(t.kaspiLink?`\nОплатить в Kaspi: ${t.kaspiLink}`:'')+(t.kaspiPhone?`\n${t.kaspiLink?'Или переводом':'Перевод'} Kaspi на номер ${t.kaspiPhone}`:''); }
function kaspiInvHtml(inv){ const c=inv.clientId?byId(S.d.clients,inv.clientId):null; const txt=kaspiText(inv);
  return `<h2>Счёт на ${esc(money(inv.amount))}</h2>${tenant().kaspiLink?'<div id="kqr" style="background:#fff;padding:12px;border-radius:12px;width:max-content"></div><p class="mut sm">Клиент наводит камеру или Kaspi.kz на QR и платит.</p>':''}
  <textarea id="kaspiTxt" readonly style="height:110px">${esc(txt)}</textarea>
  <div class="row" style="margin-top:8px">${c&&c.phone?`<a class="btn" href="${esc(wa(c.phone,txt))}" target="_blank" rel="noopener">Отправить в WhatsApp</a>`:''}<button data-act="copyField" data-f="kaspiTxt">Копировать</button><span class="grow"></span><button class="pri" data-act="kaspiPaid">Оплата пришла</button></div>`; }
function bBranches(){
  return head('Филиалы','Точки бизнеса',`<button class="pri" data-act="newBranch">+ Филиал</button>`)+
  `<div class="grid g3"><div class="card"><h3>${esc(tenant().name)} · основной</h3><div class="mut">${esc(tenant().city||'')}</div></div>${S.d.branches.map(b=>`<div class="card"><div class="row sb"><h3 style="margin:0">${esc(b.name)}</h3><button class="sm ghost danger" data-act="delBranch" data-id="${esc(b.id)}" aria-label="Удалить">✕</button></div><div class="mut">${esc(b.address)}</div></div>`).join('')}</div><p class="mut sm">Раздельный журнал и касса по филиалам включаются на этапе 2.</p>`;
}
function bStage2(){
  const m=MODMAP[S.page]; const need={fiscal:['Договор с Webkassa или ReKassa','Регистрация ККМ в КГД','API-ключ кассы'], telegram:['Бот через @BotFather','Токен бота','Текст приветствия']}[S.page]||[];
  return head(esc(m.n),esc(m.d))+`<div class="card"><h2>Подключается на этапе 2</h2><p>Модуль включён в тарифе, интеграция настраивается командой AiBastau. Что понадобится от бизнеса:</p><ul>${need.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`;
}
/* ---- Telegram-бот AiBastau: уведомления команде, итоги дня, напоминания клиентам ---- */
const TG_OPTS=[['new','Новые онлайн-записи','владельцу и администратору'],['cancel','Отмены клиентами','владельцу и администратору'],
  ['report','Итоги дня в 21:00','выручка, визиты, записи на завтра'],['staff','Мастерам: их новые записи','и расписание на завтра в 20:00'],
  ['remind','Клиентам: подтверждение и напоминание','за день до визита, бесплатно вместо SMS']];
const tgOn = k=>{ const f=(tenant()||{}).tg||{}; return f[k]!==false; };
const tgState = ()=>PROD?(S.tg&&S.tg.tid===S.tid?S.tg:null):{tid:S.tid,bot:'AiBastauBot',links:[],link:S.tgDemoLink||''};
function tgPreview(){ const sv=S.d.services[0]||{name:'Классический массаж',price:12000}, st=S.d.staff[0]||{name:'Айгуль'}; const tm=new Date(Date.now()+864e5).toISOString().slice(0,10);
  const b=(who,html,btn)=>`<div class="tgm ${who}">${html}${btn?`<div class="tgb">${btn}</div>`:''}</div>`;
  return `<div class="card"><h2>Как это выглядит в Telegram</h2><div class="tgchat">
    ${b('o',`<div class="tgw">Вам, когда клиент записался сам</div><b>🆕 Новая онлайн-запись</b><br>${esc(cdt(tm))}, 15:30 · ${esc(st.name)}<br>${esc(sv.name)} · ${money(sv.price||0)}<br>Гульнара, +7 705 123 45 67`)}
    ${b('o',`<div class="tgw">Вам каждый вечер</div><b>📊 Итоги дня</b><br>Выручка: <b>186 000 ₸</b> (Kaspi 120 000 ₸, наличные 66 000 ₸)<br>Визитов: 14 из 15 · Не пришли: 1<br>На завтра записано: <b>11</b>`,'Открыть CRM')}
    ${b('c',`<div class="tgw">Клиенту накануне визита</div><b>⏰ Напоминаем о записи завтра</b><br>${esc(cdt(tm))}, 15:30<br>${esc(sv.name)} · мастер ${esc(st.name)}<br><i>${esc(tenant().name)}</i>`,'Перенести или отменить')}
  </div></div>`; }
function bTelegram(){
  const t=tenant(); const boss=S.role==='owner'||S.role==='admin'; const G=tgState(); const bot=G&&G.bot;
  let me;
  if(!G||G.loading) me='<p class="mut">Загружаю…</p>';
  else if(!bot) me='<p>Бот AiBastau подключается. Как только он заработает, здесь появится кнопка «Подключить мой Telegram».</p>';
  else { const mine=(G.links||[]).filter(l=>l.kind==='team'&&S.me&&l.user_id===S.me.uid);
    me=(mine.length?'<p><span class="pill ok">Подключено</span> Уведомления приходят в ваш Telegram.</p>':'<p>Нажмите кнопку, откройте ссылку на телефоне и нажмите «Старт» в Telegram. Это займёт 10 секунд.</p>')+
      (G.link?`<div class="row" style="align-items:center;gap:18px;flex-wrap:wrap"><div id="tgqr" data-url="${esc(G.link)}" style="background:#fff;padding:10px;border-radius:12px;width:max-content"></div><div style="flex:1;min-width:200px"><a class="btn tg" href="${esc(G.link)}" target="_blank" rel="noopener">Открыть Telegram</a><p class="mut sm">Или наведите камеру телефона на код. Ссылка одноразовая и действует сутки.</p><button class="sm ghost" data-act="tgLinkHide">Готово</button></div></div>`
      :`<div class="row"><button class="pri" data-act="tgLink">${mine.length?'Подключить ещё одно устройство':'Подключить мой Telegram'}</button>${mine.length?'<button data-act="tgTest">Проверить связь</button>':''}</div>`); }
  const cfg = boss?`<div class="card"><h2>Что присылать</h2><form data-form="tgCfg">${TG_OPTS.map(([k,n,d])=>`<label class="row" style="gap:10px;align-items:flex-start;margin:0 0 10px;flex-wrap:nowrap"><input type="checkbox" name="${k}" ${tgOn(k)?'checked':''} style="width:auto;margin-top:3px"><span><b>${esc(n)}</b><div class="mut sm">${esc(d)}</div></span></label>`).join('')}<button class="pri">Сохранить</button></form></div>`:'';
  const team=(G&&G.links||[]).filter(l=>l.kind==='team'), ncl=(G&&G.links||[]).filter(l=>l.kind==='client').length;
  const who = boss&&bot?`<div class="card"><h2>Кто подключён</h2>${team.length?team.map(l=>`<div class="row sb" style="padding:7px 0;border-bottom:1px solid var(--line)"><span>✈️ <b>${esc(l.name||'Сотрудник')}</b></span><button class="sm ghost danger" data-act="tgUnlink" data-chat="${esc(l.chat_id)}">Отключить</button></div>`).join(''):'<p class="mut">Пока никто. Попросите администратора и мастеров открыть этот раздел у себя и нажать «Подключить мой Telegram».</p>'}<p class="mut sm" style="margin-bottom:0">Клиентов подключено: <b>${ncl}</b>. Они подключаются сами после онлайн-записи.</p></div>`:'';
  const cl = boss&&bot?`<div class="card"><h2>Ссылка для клиентов</h2><p class="mut sm">Поставьте в шапку Instagram, на стойку и в WhatsApp: клиент открывает бота и записывается в пару нажатий прямо в Telegram.</p><div class="row" style="align-items:center;gap:16px;flex-wrap:wrap"><div id="tgbq" data-url="https://t.me/${esc(bot)}?start=b_${esc(S.tid)}" style="background:#fff;padding:10px;border-radius:12px;width:max-content"></div><div style="flex:1;min-width:220px"><div class="row"><input id="tgBizLink" readonly value="https://t.me/${esc(bot)}?start=b_${esc(S.tid)}" style="flex:1;width:auto"><button data-act="copyField" data-f="tgBizLink">Копировать</button></div></div></div></div>`:'';
  return head('Telegram-бот','Новые записи и итоги дня приходят вам и мастерам в Telegram, клиентам приходят напоминания. Бесплатно, без SMS.')+
    `<div class="grid g2" style="align-items:start"><div style="display:grid;gap:14px"><div class="card"><h2>Ваш Telegram</h2>${me}</div>${cfg}${who}${cl}</div>${tgPreview()}</div>`;
}
function bShop(){
  return head('Интернет-витрина','Товары и услуги, которые можно заказать онлайн',`<button data-act="nav" data-h="c-${esc(S.tid)}">Открыть витрину как клиент</button>`)+
  `<div class="grid g4">${S.d.services.map(s=>`<div class="card"><div class="mut sm">${esc(s.cat||'')}</div><h3>${esc(s.name)}</h3><b>${money(s.price)}</b></div>`).join('')}</div>
  <div class="card" style="margin-top:14px"><h2>Заказы с витрины</h2>${S.d.deals.filter(d=>d.source==='shop').map(d=>`<div class="row sb" style="padding:6px 0;border-bottom:1px solid var(--line)"><span><b>${esc(d.title)}</b> · ${esc(d.clientName)} ${esc(d.phone)}</span><b>${money(d.amount)}</b></div>`).join('')||'<p class="mut">Заказов пока нет</p>'}</div>`;
}
function bSettings(){
  const t=tenant();
  return head(T('settings'),'Данные бизнеса')+`<form class="card fm" data-form="tenantInfo" data-id="${esc(t.id)}" style="max-width:640px"><div class="two"><label>Название<input name="name" value="${esc(t.name)}"></label><label>Телефон<input name="phone" value="${esc(t.phone||'')}"></label></div>
  <div class="two"><label>Город<input name="city" value="${esc(t.city||'')}"></label><label>Цвет бренда<input type="color" name="color" value="${esc(t.color||'#1f6feb')}" style="height:44px"></label></div>
  <label>Часы работы<div class="row"><input name="from" type="number" min="0" max="23" value="${hFrom(t)}" style="width:80px"> – <input name="to" type="number" min="1" max="24" value="${hTo(t)}" style="width:80px"></div></label>${logoField(t)}<button class="pri">Сохранить</button></form>
  <div class="card" style="margin-top:14px;max-width:640px"><h2>Подключённые модули</h2><p>${MODULES.filter(m=>has(m.k)).map(m=>esc(m.n)).join(', ')}</p><p class="mut sm">Чтобы добавить модуль, напишите в AiBastau. Тариф: ${esc(tenantPrice(t).planName)}, ${money(tenantPrice(t).total)} в месяц.</p></div>`;
}

/* --- AI --- */
function bAi(){
  const ex=['Какая выручка за последние 30 дней и кто лучший сотрудник?','Кого из клиентов стоит вернуть и что им написать?','Придумай акцию на выходные под наши услуги','Сколько записей сегодня и есть ли свободные окна?'];
  return head('ИИ-ассистент','Спросите словами: ассистент смотрит данные вашего бизнеса')+
  `<div class="card"><div class="chat" id="chat">${S.chat.length?S.chat.map(m=>`<div class="msg ${m.r==='user'?'u':'a'}">${esc(m.t)}</div>`).join(''):`<div class="mut">Например:</div>${ex.map(e=>`<button class="opt" data-act="aiAsk" data-q="${esc(e)}">${esc(e)}</button>`).join('')}`}</div>
  <form class="row" data-form="ai" style="margin-top:12px"><input name="q" id="aiq" placeholder="Ваш вопрос" style="flex:1;width:auto" ${S.aiBusy?'disabled':''}><button class="pri" ${S.aiBusy?'disabled':''}>${S.aiBusy?'Думаю…':'Спросить'}</button></form></div>`;
}
let AI_OFF_MSG='ИИ недоступен в этом просмотре. Откройте страницу на claude.ai, войдя в аккаунт.';
async function aiAsk(q){
  if(S.aiBusy||!q.trim()) return;
  let sample=null; try{ sample=await claude.use('sample'); }catch(e){}
  S.chat.push({r:'user',t:q}); S.aiBusy=true; render();
  if(!sample){ S.chat[S.chat.length-1].sys=1; S.chat.push({r:'assistant',t:AI_OFF_MSG,sys:1}); S.aiBusy=false; render(); return; }
  const t=tenant(), n=niche();
  const tools=[
    {name:'stats', description:'Выручка, число оплат, средний чек, топ сотрудников и услуг за период. from/to в формате YYYY-MM-DD.', inputSchema:{type:'object',properties:{from:{type:'string'},to:{type:'string'}},required:['from','to']},
      execute:({from,to})=>{ const inc=S.d.payments.filter(p=>p.type==='income'&&p.date>=from&&p.date<=to); const exp=S.d.payments.filter(p=>p.type==='expense'&&p.date>=from&&p.date<=to); const bs={},bv={}; inc.forEach(p=>{ bs[sName(p.staffId)]=(bs[sName(p.staffId)]||0)+num(p.amount); bv[vName(p.serviceId)]=(bv[vName(p.serviceId)]||0)+num(p.amount); }); const tot=sum(inc,p=>p.amount); return {revenue:tot, expenses:sum(exp,p=>p.amount), payments:inc.length, avgCheck:inc.length?Math.round(tot/inc.length):0, byStaff:bs, byService:bv}; }},
    {name:'schedule', description:'Записи на дату YYYY-MM-DD по сотрудникам и рабочие часы.', inputSchema:{type:'object',properties:{date:{type:'string'}},required:['date']},
      execute:({date})=>({hours:t.hours||{from:9,to:21}, appts:S.d.appts.filter(a=>a.date===date&&a.status!=='cancel').map(a=>({time:a.time,dur:a.dur,staff:sName(a.staffId),client:cName(a.clientId),service:vName(a.serviceId),status:a.status}))})},
    {name:'sleeping_clients', description:'Клиенты, которые не приходили больше N дней.', inputSchema:{type:'object',properties:{days:{type:'number'}},required:['days']},
      execute:({days})=>sleeping(days||45).slice(0,20).map(c=>({name:c.name,last:c.last,phone:c.phone}))},
    {name:'services', description:'Прайс услуг.', inputSchema:{type:'object',properties:{}}, execute:()=>S.d.services.map(s=>({name:s.name,price:s.price,dur:s.dur}))},
  ];
  const intro=`Ты ИИ-ассистент CRM AiBastau для бизнеса «${t.name}» (${n.n}, город ${t.city||'—'}). Сегодня ${today()}. Отвечай по-русски, коротко и по делу, суммы в тенге (₸). Данные бизнеса бери только через инструменты, не выдумывай цифры. Без Markdown-таблиц, простым текстом.\n\nВопрос: `;
  const msgs=S.chat.filter(m=>m.t&&!m.sys).map((m,i)=>({role:m.r==='user'?'user':'assistant',content:(i===0?intro:'')+m.t}));
  const qm=S.chat[S.chat.length-1]; const out={r:'assistant',t:'…'}; S.chat.push(out); render();
  try{
    const res=await sample(msgs,{tools,cache:false,onText:({text})=>{ out.t=text; const el=$('#chat'); if(el&&el.lastElementChild){ el.lastElementChild.textContent=text; el.scrollTop=el.scrollHeight; } }});
    out.t=res.text||out.t;
  }catch(e){ out.sys=qm.sys=1; out.t=e&&e.code==='not_granted'?'Доступ к ИИ не разрешён в этом просмотре.':e&&e.code==='rate_limited'?'Слишком много запросов, попробуйте через минуту.':'Не получилось ответить: '+(e&&e.message||''); }
  S.aiBusy=false; render(); const el=$('#chat'); if(el) el.scrollTop=el.scrollHeight;
}

function bAibot(){
  const t=tenant(); const log=S.d.appts.filter(a=>a.source==='ai').sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
  const ex=['Здравствуйте, можно записаться на маникюр завтра после обеда?','Сколько стоит окрашивание и есть ли окно в субботу?','Привет! Хочу к Айгерим на стрижку в четверг вечером'];
  return head('ИИ-администратор 24/7','Отвечает клиентам в WhatsApp и Instagram, когда администратор занят или спит. Сам смотрит свободное время и записывает.')+
  `<div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,340px);align-items:start"><div class="card"><div class="row sb"><h2 style="margin:0">Проверьте сами: напишите как клиент</h2>${S.bot.length?'<button class="sm" data-act="botReset">Новый диалог</button>':''}</div>
  <div class="chat" id="bchat" style="margin-top:10px;min-height:260px">${S.bot.length?S.bot.map(m=>`<div class="msg ${m.r==='user'?'u':'a'}">${esc(m.t)}</div>`).join(''):`<div class="mut">Пример сообщений клиента:</div>${ex.map(e=>`<button class="opt" data-act="botAsk" data-q="${esc(e)}">${esc(e)}</button>`).join('')}`}</div>
  <form class="row" data-form="bot" style="margin-top:12px"><input name="q" placeholder="Сообщение от клиента" style="flex:1;width:auto" ${S.botBusy?'disabled':''}><button class="pri" ${S.botBusy?'disabled':''}>${S.botBusy?'Печатает…':'Отправить'}</button></form>
  <p class="mut sm">Запись, сделанная ботом, сразу появляется в журнале с пометкой «ИИ». ${PROD?'Здесь бота можно проверить, написав как клиент. К WhatsApp и Instagram бизнеса бот подключается вместе с WhatsApp Business API.':'В демо переписка идёт здесь; в бою бот подключается к номеру WhatsApp бизнеса и Instagram Direct (этап 2).'}</p></div>
  <div class="card"><h2>Записи от ИИ · ${log.length}</h2><div class="kpi hi" style="margin-bottom:10px"><span>Принесли выручки</span><b>${money(sum(log,a=>a.price))}</b></div>${log.slice(0,8).map(a=>`<div class="row sb" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>${dt(a.date)}, ${esc(a.time)}<div class="mut sm">${esc(cName(a.clientId))} · ${esc(vName(a.serviceId))}</div></span>${pill(a.status)}</div>`).join('')||'<p class="mut">Пока нет</p>'}
  <h3 style="margin-top:14px">Что умеет</h3><ul class="sm" style="padding-left:18px;margin:0"><li>Отвечает на русском и казахском, ночью и в выходные</li><li>Называет цены и свободные окна</li><li>Записывает, переносит и отменяет</li><li>Передаёт сложные вопросы администратору</li></ul></div></div>`;
}
async function botAsk(q){
  if(S.botBusy||!q.trim()) return; let sample=null; try{ sample=await claude.use('sample'); }catch(e){}
  S.bot.push({r:'user',t:q}); S.botBusy=true; render();
  if(!sample){ S.bot[S.bot.length-1].sys=1; S.bot.push({r:'assistant',t:AI_OFF_MSG,sys:1}); S.botBusy=false; render(); return; }
  const t=tenant(), n=niche(); const staff=S.d.staff.filter(s=>s.active!==false);
  const tools=[
    {name:'services', description:'Список услуг с id, ценой и длительностью.', inputSchema:{type:'object',properties:{}}, execute:()=>S.d.services.filter(s=>num(s.dur)>0).map(s=>({id:s.id,name:s.name,price:s.price,dur:s.dur}))},
    {name:'staff', description:'Список сотрудников с id.', inputSchema:{type:'object',properties:{}}, execute:()=>staff.map(s=>({id:s.id,name:s.name,role:s.role}))},
    {name:'free_slots', description:'Свободное время на дату YYYY-MM-DD для услуги. staffId необязателен.', inputSchema:{type:'object',properties:{serviceId:{type:'string'},date:{type:'string'},staffId:{type:'string'}},required:['serviceId','date']},
      execute:({serviceId,date,staffId})=>{ const sv=byId(S.d.services,serviceId); if(!sv) throw new Error('нет такой услуги'); return (staffId?staff.filter(s=>s.id===staffId):staff).filter(s=>doesSvc(s,serviceId)).map(s=>({staffId:s.id,staff:s.name,times:freeSlots(s.id,date,num(sv.dur)||30).map(fromMin)})).filter(x=>x.times.length); }},
    {name:'book', description:'Записать клиента. Вызывай только после того, как клиент выбрал время и назвал имя и телефон.', inputSchema:{type:'object',properties:{serviceId:{type:'string'},staffId:{type:'string'},date:{type:'string'},time:{type:'string'},name:{type:'string'},phone:{type:'string'}},required:['serviceId','staffId','date','time','name','phone']},
      execute:async({serviceId,staffId,date,time,name,phone})=>{ const sv=byId(S.d.services,serviceId); if(!sv) throw new Error('нет услуги'); if(!freeSlots(staffId,date,num(sv.dur)||30).includes(toMin(time))) throw new Error('время занято');
        const dig=phoneDigits(phone).slice(-10); let c=S.d.clients.find(x=>dig&&phoneDigits(x.phone).endsWith(dig)); let cid=c&&c.id;
        if(!cid) cid=await Store.add(P('clients'),{name,phone,source:'WhatsApp',createdAt:today(),tags:['Новый'],bonus:0});
        await Store.add(P('appts'),{clientId:cid,serviceId,staffId,date,time,dur:num(sv.dur)||30,price:num(sv.price),status:'booked',source:'ai',note:'Записал ИИ-администратор'}); return {ok:true}; }},
  ];
  const wd0=new Date(); const intro=`Ты вежливый администратор «${t.name}» (${n.n}, ${t.city||''}), отвечаешь клиентам в WhatsApp. Сегодня ${today()} (${WD[wd0.getDay()]}), сейчас ${pad(wd0.getHours())}:${pad(wd0.getMinutes())}. Часы работы ${hFrom(t)}:00–${hTo(t)}:00. Отвечай на языке клиента (русский или казахский), коротко, 1–3 предложения, как живой человек, без Markdown. Цены и время бери только из инструментов. Предлагай 2–3 конкретных времени. Перед записью уточни имя и телефон. После записи подтверди дату, время, услугу и мастера.\n\nСообщение клиента: `;
  const msgs=S.bot.filter(m=>m.t&&!m.sys).map((m,i)=>({role:m.r==='user'?'user':'assistant',content:(i===0?intro:'')+m.t}));
  const qm=S.bot[S.bot.length-1]; const out={r:'assistant',t:'…'}; S.bot.push(out); render();
  try{ const res=await sample(msgs,{tools,cache:false,onText:({text})=>{ out.t=text; const el=$('#bchat'); if(el&&el.lastElementChild){ el.lastElementChild.textContent=text; el.scrollTop=el.scrollHeight; } }}); out.t=res.text||out.t; }
  catch(e){ out.sys=qm.sys=1; out.t=e&&e.code==='rate_limited'?'Слишком много запросов, попробуйте через минуту.':'Не получилось ответить: '+(e&&e.message||''); }
  S.botBusy=false; render(); const el=$('#bchat'); if(el) el.scrollTop=el.scrollHeight;
}

/* ================= CLIENT APP ================= */
const LEGAL='https://aibastau.kz/app/';
let myView=null; // «Мои записи» по ключу на телефоне клиента (боевая версия)
const agreeLink = (k='agree')=>`<p class="mut sm" style="margin:0"><a href="${LEGAL}consent.html" target="_blank" rel="noopener" style="color:inherit">${esc(ct(k))}</a></p>`;
const CL={
 ru:{book:'Записаться онлайн',anyStaff:'Любой свободный специалист',anyStaffS:'Покажем всё свободное время',mine:'Мои записи',mineB:'Мои записи и бонусы',certChk:'Проверить сертификат',contacts:'Контакты',daily:'Ежедневно',reviews:n=>n+' отзывов',chooseSvc:'Выберите услугу',min:'мин',staffT:null,noSlots:'Нет свободного времени, выберите другой день',
  dep:m=>`Предоплата ${m} через Kaspi, остальное после визита. При неявке предоплата не возвращается.`,name:'Ваше имя',phone:'Телефон',payBook:m=>`Оплатить ${m} и записаться`,bookAt:(d,t)=>`Записаться на ${d}, ${t}`,done:'Готово!',
  booked:(d,t,sv,st)=>`Вы записаны на ${d} в ${t}: ${sv}, ${st}.`,depOk:m=>` Предоплата ${m} получена (демо).`,inJournal:' Запись уже в журнале бизнеса.',ank1:'Заполнить анкету до визита',cal:'Добавить в календарь',tgRem:'Напоминание в Telegram',wa:'Написать в WhatsApp',waMsg:(d,t,sv,st,n)=>`Здравствуйте! Онлайн-запись: ${d} в ${t}, ${sv}${st?', мастер '+st:''}. Меня зовут ${n}.`,ank1s:'Мастер подготовится заранее',agree:'Записываясь, вы соглашаетесь на обработку персональных данных',cancel:'Отменить',resched:'Перенести',cancelQ:'Отменить запись?',yesCancel:'Да, отменить',keep:'Оставить',cancelled:'Запись отменена',reschedNote:'Выберите новое время. Старая запись отменится сама',reschedDone:'Запись перенесена',reschedFail:m=>`Новая запись создана, а старую отменить онлайн не получилось: ${m}`,cancelRule:h=>`Отменить или перенести онлайн можно не позже чем за ${h} ч до визита. Позже, пожалуйста, позвоните.`,tooLate:'Позвоните, чтобы перенести',payKaspi:m=>`Оплатить ${m} в Kaspi`,kaspiTo:p=>`или переводом Kaspi на номер ${p}`,home:'На главную',back:'← Назад',
  find:'Найти',yourPhone:'Ваш телефон',hello:n=>`Здравствуйте, ${n}!`,noFuture:'Будущих записей нет',notFound:'Клиент с таким номером не найден',ank2:'Заполнить анкету здоровья',ank2s:'1 минута, один раз',
  card:'Карта клиента',bonus:'Бонусы',left:n=>`осталось ${n}`,qrHint:'Покажите QR на кассе: бонусы начислятся и спишутся автоматически.',check:'Проверить',validTo:d=>`действует до ${d}`,certNo:'Сертификат не найден',giftBuy:'Подарить сертификат',giftBuyS:'Электронный сертификат с кодом, оплата через Kaspi',giftSum:'Сумма сертификата',giftOther:'Или своя сумма, ₸',giftOtherPh:'например, 15000',giftTo2:'Кому (имя получателя)',giftMsg:'Пожелание',giftMsgPh:'С днём рождения!',giftNext:'Перейти к оплате',giftLimit:'Сумма сертификата от 1 000 до 1 000 000 ₸, кратно 500',giftPhone:'Укажите имя и номер телефона полностью',giftPayH:'Оплата сертификата',giftPayP:m=>`Заявка на ${m} отправлена в салон. Оплатите её через Kaspi: как только салон увидит оплату, сертификат с кодом появится в разделе «Мои сертификаты».`,kaspiTo2:p=>`Переводом Kaspi на номер ${p}`,giftNoKaspi:'Салон пришлёт счёт Kaspi на ваш номер в WhatsApp.',myGifts:'Мои сертификаты',giftNone:'На этом телефоне пока нет сертификатов.',giftCard:'Подарочный сертификат',giftFor:n=>`Для: ${n}`,giftFrom:n=>`От: ${n}`,giftWait:'Ждёт подтверждения оплаты',giftActive:'Действует',giftUsed:'Использован',giftExp:'Срок действия истёк',giftCancel:'Заявка отменена',giftSend:'Отправить получателю',giftCopy:'Скопировать ссылку',giftCopied:'Ссылка скопирована',giftShareTxt:(s,u)=>`Дарю тебе сертификат в «${s}» 🎁 Открой: ${u}`,giftHowH:'Как воспользоваться',giftHow:'Запишитесь онлайн или по телефону и назовите код при оплате. Сумму можно тратить частями.',giftSalon:'Страница салона',agreeBuy:'Оформляя заявку, вы соглашаетесь на обработку персональных данных',
  ankH:'Анкета перед визитом',ankSub:n=>`${n}, ответы увидит только ваш мастер.`,haveQ:'Есть ли у вас',allergy:'Аллергия на препараты, масла',no:'Нет',wish:'Пожелания к процедуре',wishPh:'Например: мягкое давление',
  consent:'Подтверждаю, что данные верны. Согласен(на) на процедуру и обработку персональных данных.',sign:'Подпись пальцем',sigClear:'Очистить подпись',signSend:'Подписать и отправить',signNeed:'Поставьте подпись в поле',
  ankDone:'Анкета подписана и сохранена в медкарте. Мастер увидит её перед процедурой.',ankAlready:'Анкета уже подписана',thanks:n=>`Спасибо, ${n}!`,ankOld:'Ссылка на анкету устарела. Откройте «Мои записи».',
  blockedH:'Онлайн-запись временно недоступна',blockedP:'Позвоните нам, и мы запишем вас вручную.',catalog:'Каталог',giftTo:'Кому дарите',order:'Оформить заказ',orderOk:'Заказ принят, менеджер свяжется с вами для оплаты через Kaspi.',taken:'Это время только что заняли, выберите другое',
  powered:'работает на {A}',st:{booked:'Записан',came:'Пришёл',paid:'Оплачен',cancel:'Отменён',noshow:'Не пришёл'},
  contra:['Беременность','Гипертония','Варикоз','Онкология','Кожные заболевания','Эпилепсия','Недавние операции','Ничего из этого'],mon:null,wd:null},
 kk:{book:'Онлайн жазылу',anyStaff:'Кез келген бос маман',anyStaffS:'Барлық бос уақытты көрсетеміз',mine:'Менің жазылуларым',mineB:'Жазылуларым және бонустарым',certChk:'Сертификатты тексеру',contacts:'Байланыс',daily:'Күн сайын',reviews:n=>n+' пікір',chooseSvc:'Қызметті таңдаңыз',min:'мин',staffT:'Маманды таңдаңыз',noSlots:'Бос уақыт жоқ, басқа күнді таңдаңыз',
  dep:m=>`Kaspi арқылы ${m} алдын ала төлем, қалғанын келгеннен кейін төлейсіз. Келмеген жағдайда алдын ала төлем қайтарылмайды.`,name:'Атыңыз',phone:'Телефон',payBook:m=>`${m} төлеп, жазылу`,bookAt:(d,t)=>`${d}, ${t} уақытына жазылу`,done:'Дайын!',
  booked:(d,t,sv,st)=>`Сіз ${d}, ${t} уақытына жазылдыңыз: ${sv}, ${st}.`,depOk:m=>` ${m} алдын ала төлем қабылданды (демо).`,inJournal:' Жазылу бизнес журналында тұр.',ank1:'Келгенге дейін сауалнаманы толтыру',cal:'Күнтізбеге қосу',tgRem:'Telegram-да еске салу',wa:'WhatsApp-қа жазу',waMsg:(d,t,sv,st,n)=>`Сәлеметсіз бе! Онлайн жазылу: ${d}, ${t}, ${sv}${st?', шебер '+st:''}. Менің атым ${n}.`,ank1s:'Маман алдын ала дайындалады',agree:'Жазылу арқылы дербес деректерді өңдеуге келісім бересіз',cancel:'Болдырмау',resched:'Ауыстыру',cancelQ:'Жазылуды болдырмау керек пе?',yesCancel:'Иә, болдырмау',keep:'Қалдыру',cancelled:'Жазылу болдырылмады',reschedNote:'Жаңа уақытты таңдаңыз. Ескі жазылу өзі болдырылмайды',reschedDone:'Жазылу ауыстырылды',reschedFail:m=>`Жаңа жазылу жасалды, бірақ ескісін онлайн болдырмау мүмкін болмады: ${m}`,cancelRule:h=>`Онлайн болдырмау немесе ауыстыру келуден ${h} сағат бұрын ғана мүмкін. Кешірек болса, қоңырау шалыңыз.`,tooLate:'Ауыстыру үшін қоңырау шалыңыз',payKaspi:m=>`Kaspi арқылы ${m} төлеу`,kaspiTo:p=>`немесе Kaspi аударымымен ${p} нөміріне`,home:'Басты бетке',back:'← Артқа',
  find:'Іздеу',yourPhone:'Телефоныңыз',hello:n=>`Сәлеметсіз бе, ${n}!`,noFuture:'Алдағы жазылулар жоқ',notFound:'Бұл нөмірмен клиент табылмады',ank2:'Денсаулық сауалнамасын толтыру',ank2s:'1 минут, бір рет',
  card:'Клиент картасы',bonus:'Бонустар',left:n=>`${n} қалды`,qrHint:'Кассада QR көрсетіңіз: бонустар автоматты түрде есептеліп, шегеріледі.',check:'Тексеру',validTo:d=>`${d} дейін жарамды`,certNo:'Сертификат табылмады',giftBuy:'Сертификат сыйлау',giftBuyS:'Коды бар электронды сертификат, Kaspi арқылы төлем',giftSum:'Сертификат сомасы',giftOther:'Немесе өз сомаңыз, ₸',giftOtherPh:'мысалы, 15000',giftTo2:'Кімге (алушының аты)',giftMsg:'Тілек',giftMsgPh:'Туған күніңмен!',giftNext:'Төлемге өту',giftLimit:'Сертификат сомасы 1 000-нан 1 000 000 ₸-ге дейін, 500-ге еселік',giftPhone:'Атыңызды және телефон нөмірін толық жазыңыз',giftPayH:'Сертификат төлемі',giftPayP:m=>`${m} өтінім салонға жіберілді. Оны Kaspi арқылы төлеңіз: салон төлемді көрген бойда коды бар сертификат «Менің сертификаттарым» бөлімінде пайда болады.`,kaspiTo2:p=>`Kaspi аударымымен ${p} нөміріне`,giftNoKaspi:'Салон WhatsApp арқылы нөміріңізге Kaspi шотын жібереді.',myGifts:'Менің сертификаттарым',giftNone:'Бұл телефонда әзірге сертификат жоқ.',giftCard:'Сыйлық сертификаты',giftFor:n=>`Кімге: ${n}`,giftFrom:n=>`Кімнен: ${n}`,giftWait:'Төлемнің расталуын күтуде',giftActive:'Жарамды',giftUsed:'Пайдаланылды',giftExp:'Мерзімі өтті',giftCancel:'Өтінім жойылды',giftSend:'Алушыға жіберу',giftCopy:'Сілтемені көшіру',giftCopied:'Сілтеме көшірілді',giftShareTxt:(s,u)=>`Саған «${s}» сертификатын сыйлаймын 🎁 Ашып көр: ${u}`,giftHowH:'Қалай пайдалану керек',giftHow:'Онлайн немесе телефон арқылы жазылып, төлегенде кодты айтыңыз. Соманы бөліп жұмсауға болады.',giftSalon:'Салон беті',agreeBuy:'Өтінім беру арқылы дербес деректерді өңдеуге келісім бересіз',
  ankH:'Келу алдындағы сауалнама',ankSub:n=>`${n}, жауаптарды тек сіздің маманыңыз көреді.`,haveQ:'Сізде бар ма',allergy:'Дәрілерге, майларға аллергия',no:'Жоқ',wish:'Процедураға тілектер',wishPh:'Мысалы: жұмсақ қысым',
  consent:'Деректердің дұрыс екенін растаймын. Процедураға және дербес деректерді өңдеуге келісемін.',sign:'Саусақпен қол қойыңыз',sigClear:'Қолтаңбаны өшіру',signSend:'Қол қойып, жіберу',signNeed:'Өріске қол қойыңыз',
  ankDone:'Сауалнамаға қол қойылды және медкартаға сақталды. Маман оны процедура алдында көреді.',ankAlready:'Сауалнамаға қол қойылған',thanks:n=>`Рақмет, ${n}!`,ankOld:'Сауалнама сілтемесі ескірген. «Менің жазылуларым» бөлімін ашыңыз.',
  blockedH:'Онлайн жазылу уақытша қолжетімсіз',blockedP:'Бізге қоңырау шалыңыз, біз сізді жазып қоямыз.',catalog:'Каталог',giftTo:'Кімге сыйлайсыз',order:'Тапсырыс беру',orderOk:'Тапсырыс қабылданды, менеджер Kaspi арқылы төлеу үшін сізбен хабарласады.',taken:'Бұл уақытты жаңа ғана біреу алды, басқасын таңдаңыз',
  powered:'{A} негізінде жасалған',st:{booked:'Жазылды',came:'Келді',paid:'Төленді',cancel:'Бас тартылды',noshow:'Келмеді'},
  contra:['Жүктілік','Гипертония','Варикоз','Онкология','Тері аурулары','Эпилепсия','Жақында болған операциялар','Бұлардың ешқайсысы жоқ'],
  mon:['қаң','ақп','нау','сәу','мам','мау','шіл','там','қыр','қаз','қар','жел'],wd:['Жс','Дс','Сс','Ср','Бс','Жм','Сб']},
 en:{book:'Book online',anyStaff:'Any available specialist',anyStaffS:'We will show all free times',mine:'My bookings',mineB:'My bookings and bonuses',certChk:'Check a gift card',contacts:'Contacts',daily:'Daily',reviews:n=>n+' reviews',chooseSvc:'Choose a service',min:'min',staffT:'Choose a specialist',noSlots:'No free time, please pick another day',
  dep:m=>`Prepay ${m} via Kaspi, the rest after your visit. The prepayment is not refunded if you miss the visit.`,name:'Your name',phone:'Phone',payBook:m=>`Pay ${m} and book`,bookAt:(d,t)=>`Book for ${d}, ${t}`,done:'Done!',
  booked:(d,t,sv,st)=>`You are booked for ${d} at ${t}: ${sv}, ${st}.`,depOk:m=>` Prepayment of ${m} received (demo).`,inJournal:' The booking is already in the business calendar.',ank1:'Fill in the form before your visit',cal:'Add to calendar',tgRem:'Reminder in Telegram',wa:'Message on WhatsApp',waMsg:(d,t,sv,st,n)=>`Hello! Online booking: ${d} at ${t}, ${sv}${st?', with '+st:''}. My name is ${n}.`,ank1s:'Your specialist will prepare in advance',agree:'By booking you agree to the processing of your personal data',cancel:'Cancel',resched:'Reschedule',cancelQ:'Cancel this booking?',yesCancel:'Yes, cancel',keep:'Keep it',cancelled:'Booking cancelled',reschedNote:'Pick a new time. The old booking will be cancelled automatically',reschedDone:'Booking moved',reschedFail:m=>`New booking created, but the old one could not be cancelled online: ${m}`,cancelRule:h=>`You can cancel or reschedule online up to ${h} h before the visit. Later than that, please call.`,tooLate:'Please call to reschedule',payKaspi:m=>`Pay ${m} with Kaspi`,kaspiTo:p=>`or Kaspi transfer to ${p}`,home:'Home',back:'← Back',
  find:'Find',yourPhone:'Your phone',hello:n=>`Hello, ${n}!`,noFuture:'No upcoming bookings',notFound:'No client with this number',ank2:'Fill in the health form',ank2s:'1 minute, only once',
  card:'Client card',bonus:'Bonuses',left:n=>`${n} left`,qrHint:'Show the QR at checkout: bonuses are added and spent automatically.',check:'Check',validTo:d=>`valid until ${d}`,certNo:'Gift card not found',giftBuy:'Gift a certificate',giftBuyS:'E-gift card with a code, pay with Kaspi',giftSum:'Gift card amount',giftOther:'Or your own amount, ₸',giftOtherPh:'e.g. 15000',giftTo2:'For (recipient name)',giftMsg:'Message',giftMsgPh:'Happy birthday!',giftNext:'Continue to payment',giftLimit:'The amount must be from 1,000 to 1,000,000 ₸, in steps of 500',giftPhone:'Please enter your name and full phone number',giftPayH:'Gift card payment',giftPayP:m=>`Your request for ${m} was sent to the salon. Pay it with Kaspi: as soon as the salon sees the payment, the gift card with its code will appear in "My gift cards".`,kaspiTo2:p=>`Kaspi transfer to ${p}`,giftNoKaspi:'The salon will send a Kaspi invoice to your number on WhatsApp.',myGifts:'My gift cards',giftNone:'No gift cards on this phone yet.',giftCard:'Gift card',giftFor:n=>`For: ${n}`,giftFrom:n=>`From: ${n}`,giftWait:'Waiting for payment confirmation',giftActive:'Active',giftUsed:'Used',giftExp:'Expired',giftCancel:'Request cancelled',giftSend:'Send to recipient',giftCopy:'Copy link',giftCopied:'Link copied',giftShareTxt:(s,u)=>`A gift card for you at ${s} 🎁 Open it: ${u}`,giftHowH:'How to use',giftHow:'Book online or by phone and give the code when paying. The amount can be spent in parts.',giftSalon:'Salon page',agreeBuy:'By sending the request you agree to the processing of your personal data',
  ankH:'Pre-visit form',ankSub:n=>`${n}, only your specialist will see your answers.`,haveQ:'Do you have',allergy:'Allergy to medicines or oils',no:'None',wish:'Wishes for the procedure',wishPh:'For example: gentle pressure',
  consent:'I confirm the information is correct. I agree to the procedure and to the processing of my personal data.',sign:'Sign with your finger',sigClear:'Clear signature',signSend:'Sign and send',signNeed:'Please sign in the box',
  ankDone:'The form is signed and saved to your medical card. Your specialist will see it before the procedure.',ankAlready:'The form is already signed',thanks:n=>`Thank you, ${n}!`,ankOld:'This form link has expired. Open "My bookings".',
  blockedH:'Online booking is temporarily unavailable',blockedP:'Call us and we will book you in.',catalog:'Catalog',giftTo:'Who is it for',order:'Place order',orderOk:'Order received. A manager will contact you to pay via Kaspi.',taken:'This time was just taken, please choose another',
  powered:'powered by {A}',st:{booked:'Booked',came:'Arrived',paid:'Paid',cancel:'Cancelled',noshow:'No-show'},
  contra:['Pregnancy','Hypertension','Varicose veins','Cancer','Skin conditions','Epilepsy','Recent surgery','None of these'],
  mon:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],wd:['Su','Mo','Tu','We','Th','Fr','Sa']}};
const NICHE_L={kk:{beauty:'Сұлулық салоны',massage:'Массаж салоны',laser:'Лазер және косметология',certs:'Сыйлық сертификаттары',clinic:'Клиника',auto:'Автосервис',fitness:'Фитнес',restaurant:'Мейрамхана',shop:'Дүкен',edu:'Оқу орталығы'},
 en:{beauty:'Beauty salon',massage:'Massage salon',laser:'Laser and cosmetology',certs:'Gift cards',clinic:'Clinic',auto:'Car service',fitness:'Fitness',restaurant:'Restaurant',shop:'Shop',edu:'Training center'}};
const WAL={kk:{apple:'Карта Apple Developer тіркелгеннен кейін Apple Wallet-ке қосылады. Бонустар мен абонемент онда өздігінен жаңарады.',google:'Карта Google Pay API қосылғаннан кейін Google Wallet-ке қосылады. Бонустар мен абонемент онда өздігінен жаңарады.'},
 en:{apple:'The card will be added to Apple Wallet once the Apple Developer account is registered. Bonuses and passes update on it automatically.',google:'The card will be added to Google Wallet once Google Pay API is connected. Bonuses and passes update on it automatically.'}};
const ct=(k,...a)=>{ const L=CL[S.lang]||CL.ru; const v=(L[k]!=null?L[k]:CL.ru[k]); return typeof v==='function'?v(...a):v; };
const cdt=x=>{ const L=CL[S.lang]; if(!x||!L||!L.mon) return dt(x); const [y,m,d]=x.split('-').map(Number); return S.lang==='en'?L.mon[m-1]+' '+d:d+' '+L.mon[m-1]; };
const cwd=x=>{ const L=CL[S.lang]; if(!L||!L.wd) return wd(x); const [y,m,d]=x.split('-').map(Number); return L.wd[new Date(y,m-1,d).getDay()]; };
const cpill=st=>`<span class="pill ${(STAT[st]||[])[1]||''}">${esc((ct('st')||{})[st]||st)}</span>`;
const CONTRA=['Беременность','Гипертония','Варикоз','Онкология','Кожные заболевания','Эпилепсия','Недавние операции','Ничего из этого'];
function walletCard(c){
  if(!has('loyalty')&&!has('subs')) return ''; const t=tenant(); const sub=S.d.subs.find(m=>m.clientId===c.id&&num(m.left)>0&&m.expires>=today());
  return `<div class="wallet" style="--tc:${esc(t.color||'#1f6feb')}"><div class="row sb"><b>${esc(t.name)}</b><span class="sm">${ct('card')}</span></div>
  <div class="row sb" style="align-items:flex-end;margin-top:14px"><div><div class="wl-name">${esc(c.name)}</div><div class="row" style="gap:18px;margin-top:8px">${has('loyalty')?`<div><small>${ct('bonus')}</small><b>${money(c.bonus||0)}</b></div>`:''}${sub?`<div><small>${esc(sub.name)}</small><b>${esc(ct('left',sub.left))}</b></div>`:''}</div></div><div id="wqr" class="wqr" data-code="AIB|${esc(t.id)}|${esc(c.id)}"></div></div></div>
  <div class="row" style="gap:8px"><button class="walletBtn" data-act="wallet" data-k="apple">+ Apple Wallet</button><button class="walletBtn" data-act="wallet" data-k="google">+ Google Wallet</button></div>
  <p class="mut sm" style="margin:0">${ct('qrHint')}</p>`;
}
function loginView(){
  if(!S.loginSubs) S.loginSubs={};
  for(const t of S.tenants){ if(!S.loginSubs[t.id]) S.loginSubs[t.id]=Store.sub(`t/${t.id}/staff`,rows=>{ (S.loginStaff||(S.loginStaff={}))[t.id]=rows; }); }
  const L=S.login||{step:'phone'}; const demo=[];
  for(const t of S.tenants.slice().sort((a,b)=>String(a.id).localeCompare(b.id)).slice(0,3)){ if(t.phone) demo.push([t.phone,'Владелец · '+t.name]); const st=((S.loginStaff||{})[t.id]||[]).find(x=>x.phone&&x.active!==false); if(st) demo.push([st.phone,st.name+' · '+t.name]); }
  return `<div class="card loginCard">
  <h1>Вход для бизнеса</h1><p class="mut" style="margin-top:-4px">Владелец, администратор и мастера входят по своему номеру. Роль и доступы подставятся сами.</p>
  ${L.step==='code'?`<div class="row sb" style="margin:6px 0 2px"><span>Код отправлен на <b>${esc(L.phone)}</b></span><button class="ghost sm" data-act="loginBack" style="min-height:0;padding:0;text-decoration:underline">изменить</button></div>
  <p class="sm" style="margin:0 0 12px">Входит: <b>${esc(L.m.who)}</b>, ${esc(L.m.biz)}</p>
  <form class="fm" data-form="login2"><label>Код из SMS<input name="code" id="lcode" class="codeIn" inputmode="numeric" autocomplete="one-time-code" maxlength="4" required placeholder="····"></label><button class="pri">Войти</button></form>
  <p class="mut sm">Демо: код <b>1234</b>. В боевой версии код придёт по SMS через казахстанского SMS-провайдера.</p>`
  :`<form class="fm" data-form="login1"><label>Номер телефона<input name="phone" id="lphone" inputmode="tel" autocomplete="tel" placeholder="+7 7__ ___ __ __" required value="${esc(L.phone||'')}"></label><button class="pri">Получить код</button></form>`}
  ${demo.length?`<div class="h" style="margin-top:18px">Демо-входы</div><div class="chips">${demo.map(([ph,l])=>`<button class="chip" data-act="loginQuick" data-p="${esc(ph)}">${esc(l)}</button>`).join('')}</div>`:''}</div>`;
}
function loginFind(phone){ const dig=phoneDigits(phone).slice(-10); if(dig.length<10) return null;
  for(const t of S.tenants){ if(phoneDigits(t.phone).endsWith(dig)) return {tid:t.id,role:'owner',who:(t.owner||'Владелец')+', владелец',biz:t.name};
    for(const x of ((S.loginStaff||{})[t.id]||[])){ if(x.active!==false&&phoneDigits(x.phone).endsWith(dig)) { const adm=/админ/i.test(x.role||''); return {tid:t.id,role:adm?'admin':'m:'+x.id,who:x.name+(adm?', администратор':', '+String(x.role||'мастер').toLowerCase()),biz:t.name}; } } }
  return null; }
function catalogView(){
  const live=S.tenants.filter(t=>rentState(t).k!=='blocked'&&t.modules&&(t.modules.online||t.modules.shop||t.modules.certs));
  const ns=[...new Set(live.map(t=>t.niche))]; const q=(S.catQ||'').toLowerCase();
  const list=live.filter(t=>(!S.catN||t.niche===S.catN)&&(!q||(t.name+' '+(t.city||'')+' '+(NICHES[t.niche]||{}).n).toLowerCase().includes(q)));
  const badge=(t,k,l)=>t.modules&&t.modules[k]?`<span class="pill">${l}</span>`:'';
  return `<div class="ph"><div class="grow"><h1>Каталог AiBastau</h1><p>Общее приложение для клиентов всех подключённых бизнесов: нашёл салон, записался, бонусы и сертификаты в одном месте. Каждый новый бизнес приводит клиентов и остальным.</p></div></div>
  <div class="card"><input id="kq" placeholder="Поиск: массаж, салон, Атырау…" value="${esc(S.catQ||'')}" style="width:100%">
  <div class="chips" style="margin-top:10px"><button class="chip ${!S.catN?'on':''}" data-act="catNiche" data-k="">Все</button>${ns.map(k=>`<button class="chip ${S.catN===k?'on':''}" data-act="catNiche" data-k="${esc(k)}">${esc((NICHES[k]||{}).n||k)}</button>`).join('')}</div></div>
  <div class="grid g3">${list.map(t=>`<div class="card catCard" style="--tc:${esc(safeColor(t.color,'#3B4196'))}"><div class="catTop">${brandMark(t,'bm lg')}<div><b>${esc(t.name)}</b><div class="mut sm">${esc((NICHES[t.niche]||{}).n||'')} · ${esc(t.city||'')}</div></div></div>
  <div class="chips">${badge(t,'online','Онлайн-запись')}${t.deposit&&num(t.deposit.pct)?'<span class="pill">Предоплата</span>':''}${badge(t,'certs','Сертификаты')}${badge(t,'subs','Абонементы')}${badge(t,'loyalty','Кэшбэк')}${badge(t,'aibot','ИИ-админ 24/7')}</div>
  <button class="pri" data-act="nav" data-h="c-${esc(t.id)}" style="background:var(--tc);border-color:var(--tc)">${t.modules.online?'Записаться':'Открыть'}</button></div>`).join('')||'<p class="mut">Ничего не найдено</p>'}</div>
  <p class="mut sm">В каталог попадают бизнесы с включённой онлайн-записью, магазином или сертификатами. Рейтинг и карта появятся, когда бизнесов станет больше 20.</p>`;
}
function depositOf(sv){ const d=(tenant()||{}).deposit||{}; if(!sv||!num(d.pct)||num(sv.price)<num(d.min)) return 0; return Math.round(num(sv.price)*num(d.pct)/100/100)*100; }
const WD7=[['Пн',1],['Вт',2],['Ср',3],['Чт',4],['Пт',5],['Сб',6],['Вс',0]];
function staffHours(st,date){ const t=tenant(); const h=t.hours||{from:9,to:21}; if(!st) return h; if(Array.isArray(st.days)){ const [y,m,d]=date.split('-').map(Number); if(!st.days.includes(new Date(y,m-1,d).getDay())) return null; }
  return {from:num(st.from)||h.from,to:num(st.to)||h.to}; }
const doesSvc=(st,svcId)=>!svcId||!Array.isArray(st.svcs)||!st.svcs.length||st.svcs.includes(svcId);
function svcStaff(svcId){ return S.d.staff.filter(s=>s.active!==false&&doesSvc(s,svcId)); }
function anySlots(svcId,date,dur){ const set=new Set(); svcStaff(svcId).forEach(s=>freeSlots(s.id,date,dur).forEach(m=>set.add(m))); return [...set].sort((a,b)=>a-b); }
function pickStaff(svcId,date,time,dur){ const m=toMin(time); const c=svcStaff(svcId).filter(s=>freeSlots(s.id,date,dur).includes(m)); c.sort((a,b)=>S.d.appts.filter(x=>x.staffId===a.id&&x.date===date).length-S.d.appts.filter(x=>x.staffId===b.id&&x.date===date).length); return c[0]; }
function freeSlots(staffId,date,dur){
  const t=tenant(); const h=staffHours(byId(S.d.staff,staffId),date); if(!h) return []; const busy=S.d.appts.filter(a=>a.staffId===staffId&&a.date===date&&a.status!=='cancel').map(a=>[toMin(a.time),toMin(a.time)+(num(a.dur)||30)]);
  const out=[]; const now=new Date(); const nowM=date===today()?now.getHours()*60+now.getMinutes():-1;
  for(let m=h.from*60;m+dur<=h.to*60;m+=30){ if(m<=nowM) continue; if(busy.some(([a,b])=>m<b&&m+dur>a)) continue; out.push(m); } return out;
}
function clientView(){
  const t=tenant(); const n=niche(); const A=S.app; const bookable=has('calendar')&&S.d.services.some(s=>num(s.dur)>0);
  let body='';
  if(rentState(t).k==='blocked') body=`<h3>${ct('blockedH')}</h3><p>${ct('blockedP')}</p><div class="card sm"><b>${ct('contacts')}</b><div>${esc(t.city||'')}</div><div>${esc(t.phone||'')}</div></div>`;
  else if(A.step==='done'){ const dc=A.cid&&byId(S.d.clients,A.cid); body=`<h2>${ct('done')}</h2><p>${esc(A.msg||'')}</p>${A.payUrl?`<a class="opt" href="${esc(A.payUrl)}" target="_blank" rel="noopener" style="background:var(--tc);color:#fff;border-color:var(--tc)"><span>${esc(A.payLabel||'Kaspi')}</span><span style="color:#fff">→</span></a>`:''}${A.payNote?`<p class="mut sm" style="margin-top:-4px">${esc(A.payNote)}</p>`:''}${has('medcard')&&dc&&!(dc.med&&dc.med.signedAt)?`<button class="opt" data-act="appAnketa" data-cid="${esc(dc.id)}" style="background:var(--tc);color:#fff;border-color:var(--tc)"><span>${ct('ank1')}<div class="sm" style="font-weight:500;opacity:.85">${ct('ank1s')}</div></span><span>→</span></button>`:''}${A.tgUrl?`<a class="opt" href="${esc(A.tgUrl)}" target="_blank" rel="noopener"><span>${ct('tgRem')}</span><span>✈️</span></a>`:''}${A.ev?`<button class="opt" data-act="appIcs"><span>${ct('cal')}</span><span>📅</span></button>`:''}${A.ev&&waNum(tenant())?`<a class="opt" href="https://wa.me/${waNum(tenant())}?text=${encodeURIComponent(A.ev.wa||'')}" target="_blank" rel="noopener"><span>${ct('wa')}</span><span>→</span></a>`:''}<button class="opt" data-act="appStep" data-s="home">${ct('home')}</button>`; }
  else if(A.step==='anketa'){ const ac=byId(S.d.clients,A.cid); const done=ac&&ac.med&&ac.med.signedAt;
    body= !ac? `<p class="mut">${esc(ct('ankOld'))}</p>` : done? `<h3>${ct('ankAlready')}</h3><p class="mut">${cdt(ac.med.signedAt)}. ${esc(ct('thanks',String(ac.name).split(' ')[0]))}</p>` :
    `<h3>${ct('ankH')}</h3><p class="mut sm" style="margin-top:-6px">${esc(ct('ankSub',String(ac.name).split(' ')[0]))}</p><form class="fm" data-form="appAnketa">
    <div class="sm" style="font-weight:700">${ct('haveQ')}</div><div class="chips">${CONTRA.map((x,i)=>`<label class="chip"><input type="checkbox" name="k_${i}" value="${esc(x)}"> ${esc(ct('contra')[i]||x)}</label>`).join('')}</div>
    <label>${ct('allergy')}<input name="allergy" placeholder="${ct('no')}"></label>
    <label>${ct('wish')}<input name="wish" placeholder="${ct('wishPh')}"></label>
    <label class="consent"><input type="checkbox" name="consent" required> <span class="sm">${ct('consent')}</span></label>
    <div class="sm" style="font-weight:700">${ct('sign')}</div><canvas id="sig" width="560" height="200" aria-label="Поле для подписи"></canvas><button type="button" class="ghost sm" data-act="sigClear" style="align-self:flex-start;min-height:28px;padding:0">${ct('sigClear')}</button>
    <button class="pri" style="background:var(--tc);border-color:var(--tc)">${ct('signSend')}</button>${agreeLink()}</form>`; }
  else if(A.step==='svc'){ body=`<h3>${ct('chooseSvc')}</h3>${S.d.services.filter(s=>bookable?num(s.dur)>0:true).map(s=>`<button class="opt" data-act="appSvc" data-id="${esc(s.id)}"><span>${esc(s.name)}<div class="mut sm" style="font-weight:500">${s.dur?esc(s.dur)+' '+ct('min'):esc(s.cat||'')}</div></span><span class="nowrap">${money(s.price)}</span></button>`).join('')}`; }
  else if(A.step==='staff'){ const ss=svcStaff(A.svc); body=`<h3>${esc(ct('staffT')||n.staffT)}</h3>${ss.length>1?`<button class="opt" data-act="appStaff" data-id="any"><span>${ct('anyStaff')}<div class="mut sm" style="font-weight:500">${ct('anyStaffS')}</div></span><span>→</span></button>`:''}${ss.map(s=>`<button class="opt" data-act="appStaff" data-id="${esc(s.id)}"><span>${esc(s.name)}<div class="mut sm" style="font-weight:500">${esc(s.role||'')}</div></span><span>→</span></button>`).join('')}`; }
  else if(A.step==='time'){ const sv=byId(S.d.services,A.svc); const days=[...Array(10)].map((_,i)=>addDays(today(),i)); const d=A.date||days[0]; const sl=A.staff==='any'?anySlots(A.svc,d,num(sv&&sv.dur)||30):freeSlots(A.staff,d,num(sv&&sv.dur)||30);
    body=`<h3>${esc(sv?sv.name:'')} · ${esc(A.staff==='any'?ct('anyStaff'):sName(A.staff))}</h3><div class="days">${days.map(x=>`<button class="${x===d?'on':''}" data-act="appDate" data-d="${x}"><small>${cwd(x)}</small><b>${x.slice(8)}</b></button>`).join('')}</div>
    <div class="slots">${sl.map(m=>`<button class="${A.time===fromMin(m)?'on':''}" data-act="appTime" data-t="${fromMin(m)}">${fromMin(m)}</button>`).join('')||`<p class="mut" style="grid-column:1/-1">${ct('noSlots')}</p>`}</div>
    ${A.time?`${depositOf(sv)?`<div class="note">${ct('dep',money(depositOf(sv)))}</div>`:''}<form class="fm" data-form="appBook"><label>${ct('name')}<input name="name" required></label><label>${ct('phone')}<input name="phone" required placeholder="+7 7__ ___ __ __" inputmode="tel"></label><button class="pri" style="background:var(--tc);border-color:var(--tc)">${depositOf(sv)?ct('payBook',money(depositOf(sv))):ct('bookAt',cdt(d),esc(A.time))}</button>${agreeLink()}</form>`:''}`; }
  else if(A.step==='buy'){ const sv=byId(S.d.services,A.svc); body=`<h3>${esc(sv?sv.name:'')}</h3><p><b>${money(sv?sv.price:0)}</b></p><form class="fm" data-form="appBuy"><label>${ct('name')}<input name="name" required></label><label>${ct('phone')}<input name="phone" required inputmode="tel"></label>${has('certs')?`<label>${ct('giftTo')}<input name="to"></label>`:''}<button class="pri" style="background:var(--tc);border-color:var(--tc)">${ct('order')}</button></form>`; }
  else if(A.step==='mine'){ const c=A.phone?S.d.clients.find(c=>phoneDigits(c.phone).endsWith(phoneDigits(A.phone).slice(-10))):null; const my=c?S.d.appts.filter(a=>a.clientId===c.id&&a.date>=today()&&a.status!=='cancel').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)):[];
    body=`<h3>${has('loyalty')?ct('mineB'):ct('mine')}</h3><form class="row" data-form="appMine"><input name="phone" placeholder="${ct('yourPhone')}" value="${esc(A.phone||'')}" inputmode="tel" style="flex:1;width:auto"><button>${ct('find')}</button></form>
    ${A.phone?(c?`<p>${esc(ct('hello',String(c.name).split(' ')[0]))}</p>${walletCard(c)}${has('medcard')&&!(c.med&&c.med.signedAt)?`<button class="opt" data-act="appAnketa" data-cid="${esc(c.id)}"><span>${ct('ank2')}<div class="mut sm" style="font-weight:500">${ct('ank2s')}</div></span><span>→</span></button>`:''}${my.map(a=>`<div class="opt"><span>${cdt(a.date)}, ${esc(a.time)}<div class="mut sm" style="font-weight:500">${esc(vName(a.serviceId))} · ${esc(sName(a.staffId))}</div></span>${cpill(a.status)}</div>`).join('')||`<p class="mut">${ct('noFuture')}</p>`}`:`<p class="mut">${ct('notFound')}</p>`):''}`; }
  else if(A.step==='my'&&myView){ body=myView(); }
  else if(A.step==='cert'){ const f=A.code?S.d.certs.find(c=>certSold(c)&&String(c.code).toLowerCase()===A.code.toLowerCase().trim()):null; body=`<h3>${ct('certChk')}</h3><form class="row" data-form="appCert"><input name="code" placeholder="AB-1234-5678" value="${esc(A.code||'')}" style="flex:1;width:auto"><button>${ct('check')}</button></form>${A.code?(f?`${giftCardHtml(f,t)}<div>${giftPill(f)}</div>`:`<p class="mut">${ct('certNo')}</p>`):''}`; }
  else if(A.step==='gift'){ const noms=certNoms(t);
    body=`<h3>${ct('giftBuy')}</h3><form class="fm" data-form="appGift"><div class="sm" style="font-weight:700">${ct('giftSum')}</div><div class="chips">${noms.map((x,i)=>`<label class="chip rad"><input type="radio" name="nom" value="${x}" ${i===Math.min(1,noms.length-1)?'checked':''}> ${money(x)}</label>`).join('')}</div>
    <label>${ct('giftOther')}<input type="number" name="other" min="1000" max="1000000" step="500" inputmode="numeric" placeholder="${esc(ct('giftOtherPh'))}"></label>
    <label>${ct('giftTo2')}<input name="to" maxlength="80"></label>
    <label>${ct('giftMsg')}<input name="msg" maxlength="300" placeholder="${esc(ct('giftMsgPh'))}"></label>
    <label>${ct('name')}<input name="name" required maxlength="80" autocomplete="name"></label>
    <label>${ct('phone')}<input name="phone" required placeholder="+7 7__ ___ __ __" inputmode="tel" autocomplete="tel"></label>
    <button class="pri" style="background:var(--tc);border-color:var(--tc)">${ct('giftNext')}</button>${agreeLink('agreeBuy')}</form>`; }
  else if(A.step==='giftPay'){ const g=A.gift||{};
    body=`<h3>${ct('giftPayH')}</h3>${giftCardHtml({...g,status:'pending'},t)}<p style="margin:2px 0">${esc(ct('giftPayP',money(g.nominal)))}</p>
    ${kaspiOk(t.kaspiLink)?`<a class="opt" href="${esc(t.kaspiLink)}" target="_blank" rel="noopener" style="background:var(--tc);color:#fff;border-color:var(--tc)"><span>${esc(ct('payKaspi',money(g.nominal)))}</span><span style="color:#fff">→</span></a>`:''}
    ${t.kaspiPhone?`<p class="mut sm" style="margin:0">${esc(t.kaspiLink?ct('kaspiTo',t.kaspiPhone):ct('kaspiTo2',t.kaspiPhone))}</p>`:''}${!t.kaspiLink&&!t.kaspiPhone?`<div class="note">${esc(ct('giftNoKaspi'))}</div>`:''}
    <button class="opt" data-act="appGifts"><span>${ct('myGifts')}</span><span>→</span></button>`; }
  else if(A.step==='gifts'){ const L=A.list||[];
    body=`<h3>${ct('myGifts')}</h3>`+(A.loading?'<p class="mut">…</p>':L.length?L.map(c=>`<div style="display:grid;gap:8px;margin-bottom:8px">${giftCardHtml(c,t)}<div class="row sb">${giftPill(c)}${c.status==='pending'&&t.kaspiLink?`<a class="btn sm" href="${esc(t.kaspiLink)}" target="_blank" rel="noopener">${esc(ct('payKaspi',money(c.nominal)))}</a>`:''}</div>
      ${certLive(c)&&c.token?`<div class="row"><a class="btn sm pri" style="background:var(--tc);border-color:var(--tc)" href="${esc('https://wa.me/?text='+encodeURIComponent(ct('giftShareTxt',t.name,giftUrl(c))))}" target="_blank" rel="noopener">${ct('giftSend')}</a><button class="sm" data-act="giftCopy" data-u="${esc(giftUrl(c))}">${ct('giftCopy')}</button></div>`:''}</div>`).join(''):`<p class="mut">${ct('giftNone')}</p>`); }
  else if(A.step==='giftView'){ const c=A.gift||{};
    body=`${giftCardHtml(c,t)}${c.msg?`<p style="margin:4px 0 0;font-size:17px">«${esc(c.msg)}»</p>`:''}${c.buyer?`<p class="mut sm" style="margin:0">${esc(ct('giftFrom',c.buyer))}</p>`:''}<div>${giftPill(c)}</div>
    ${certLive(c)?`<div class="card sm"><b>${ct('giftHowH')}</b><div>${esc(ct('giftHow'))}</div></div>`:''}
    <a class="opt" href="#c-${esc(t.slug||t.id)}" style="background:var(--tc);color:#fff;border-color:var(--tc)"><span>${has('calendar')?ct('book'):ct('giftSalon')}</span><span style="color:#fff">→</span></a>
    <div class="card sm"><b>${ct('contacts')}</b><div>${esc(t.city||'')}</div><div>${esc(t.phone||'')}</div></div>`; }
  else { body=`${bookable?`<button class="opt" data-act="appStep" data-s="svc" style="background:var(--tc);color:#fff;border-color:var(--tc)"><span>${ct('book')}</span><span>→</span></button>`:`<h3>${ct('catalog')}</h3>${S.d.services.map(s=>`<button class="opt" data-act="appSvcBuy" data-id="${esc(s.id)}"><span>${esc(s.name)}</span><span class="nowrap">${money(s.price)}</span></button>`).join('')}`}
    <button class="opt" data-act="appStep" data-s="mine"><span>${has('loyalty')?ct('mineB'):ct('mine')}</span><span>→</span></button>
    ${has('certs')?`<button class="opt" data-act="appStep" data-s="gift"><span>${ct('giftBuy')}<div class="mut sm" style="font-weight:500">${ct('giftBuyS')}</div></span><span>🎁</span></button>${giftToks(t.id).length?`<button class="opt" data-act="appGifts"><span>${ct('myGifts')}</span><span>→</span></button>`:''}<button class="opt" data-act="appStep" data-s="cert"><span>${ct('certChk')}</span><span>→</span></button>`:''}
    ${has('reviews')&&S.d.reviews.length?`<div class="card"><b>★ ${(sum(S.d.reviews,r=>r.rating)/S.d.reviews.length).toFixed(1)}</b> <span class="mut sm">${ct('reviews',S.d.reviews.length)}</span>${(()=>{ const rv=S.d.reviews.find(r=>String(r.text||'').trim()); return rv?`<div class="sm" style="margin-top:6px">«${esc(rv.text)}»</div>`:''; })()}</div>`:''}
    <div class="card sm"><b>${ct('contacts')}</b><div>${esc(t.city||'')}</div><div>${esc(t.phone||'')}</div><div class="mut">${ct('daily')} ${hFrom(t)}:00–${hTo(t)}:00</div></div>`; }
  const back=A.step&&!['home','done','giftView'].includes(A.step)?`<button class="ghost sm" data-act="appStep" data-s="home" style="color:#fff;padding:0;min-height:28px">${ct('back')}</button>`:'';
  return `<div class="ph"><div class="grow"><h1>Приложение клиента</h1><p>Так клиенты «${esc(t.name)}» записываются и проверяют бонусы. Работает по-настоящему: запись сразу появляется в журнале бизнеса.</p></div></div>
  <div class="phoneWrap"><div class="phone" style="--tc:${esc(safeColor(t.color,'#3B4196'))}"><div class="ph-top"><div class="row sb" style="min-height:28px">${back||'<span></span>'}<div class="lsw" role="group" aria-label="Язык">${[['ru','RU'],['kk','ҚАЗ'],['en','EN']].map(([l,x])=>`<button class="${S.lang===l?'on':''}" data-act="setLang" data-l="${l}">${x}</button>`).join('')}</div></div><div class="row" style="gap:12px;flex-wrap:nowrap;margin-top:6px">${brandMark(t,'bm lg')}<div><b>${esc(t.name)}</b><span>${esc((NICHE_L[S.lang]||{})[t.niche]||n.n)}</span></div></div></div><div class="ph-body">${body}${installHtml('client')}<div class="poweredBy">${esc(ct('powered')).replace('{A}','<b>AiBastau</b>')}</div></div></div>
  <div class="card"><h2>Что видит клиент</h2><ul><li>Свободное время считается по журналу: занятые слоты скрыты.</li><li>Новый клиент сам попадает в базу по номеру телефона.</li>${has('loyalty')?'<li>Бонусный счёт по номеру телефона.</li>':''}${has('certs')?'<li>Покупка подарочного сертификата онлайн с оплатой через Kaspi и проверка остатка.</li>':''}</ul>
  <p class="mut sm">На этапе 2 это же приложение выходит в App Store и Google Play под брендом бизнеса или в общем каталоге AiBastau.</p>
  <div class="row"><button data-act="nav" data-h="b-${esc(t.id)}-calendar">Открыть журнал бизнеса</button></div></div></div>`;
}

/* ================= modals ================= */
function modal(html,wide,o={}){ const m=$('#modal'); m.innerHTML=`<div class="ov" data-act="ovClose"><div class="dlg ${wide?'wide':''} ${o.cls||''}" role="dialog" aria-modal="true">${html}</div></div>`; if(o.focus===false) return; const f=m.querySelector('input:not([type=hidden]):not([type=checkbox]),select,textarea'); if(f&&(o.focus||!matchMedia('(pointer:coarse)').matches)) f.focus(); }
function closeModal(){ $('#modal').innerHTML=''; S.nw=null; }
const mh = t=>`<div class="row sb" style="margin-bottom:12px"><h2 style="margin:0">${t}</h2><button class="ghost" data-act="close" aria-label="Закрыть">✕</button></div>`;
const opts = (arr,sel,lab=x=>x.name)=>arr.map(x=>`<option value="${esc(x.id)}" ${x.id===sel?'selected':''}>${esc(lab(x))}</option>`).join('');

function apptView(a){ const c=byId(S.d.clients,a.clientId)||{}; const med=c.med||{}; const warn=has('medcard')&&((med.contra&&med.contra!=='Нет')||(med.allergy&&med.allergy!=='Нет'));
  modal(mh(esc(wdLong(a.date))+', '+esc(dtLong(a.date))+' · '+esc(a.time))+`<div class="cc-h" style="margin-bottom:12px"><span class="av">${esc(inits(c.name))}</span><div><h2 style="font-size:19px">${esc(c.name||'Клиент')}</h2><div class="mut sm">${esc(vName(a.serviceId))} · ${esc(num(a.dur)||30)} мин${c.phone?` · <a href="tel:${esc(phoneDigits(c.phone))}">${esc(c.phone)}</a>`:''}</div></div></div>
  ${warn?`<div class="note bad" style="margin-bottom:12px"><b>Медкарта.</b> Аллергия: ${esc(med.allergy)}. Противопоказания: ${esc(med.contra)}</div>`:''}<div style="margin-bottom:12px">${pill(a.status)}</div>
  <form class="fm" data-form="apNote" data-id="${esc(a.id)}"><label>Заметка к записи<input name="note" value="${esc(a.note||'')}" maxlength="300"></label><div class="row">${a.status==='booked'?`<button type="button" class="acc" data-act="apStatus" data-id="${esc(a.id)}" data-s="came">${ic('check')}Клиент пришёл</button><button type="button" data-act="apStatus" data-id="${esc(a.id)}" data-s="noshow">Не пришёл</button>`:''}<span class="grow"></span><button>Сохранить заметку</button></div></form><p class="mut sm" style="margin-bottom:0">Время, услугу и оплату меняет администратор.</p>`); }
function apptModal(a){
  if(ro()&&a.id) return apptView(a);
  const n=niche(); const isNew=!a.id; const c=byId(S.d.clients,a.clientId);
  const cls=S.d.clients.slice().sort((x,y)=>String(x.name).localeCompare(y.name));
  const med=c&&c.med&&((c.med.contra&&c.med.contra!=='Нет')||(c.med.allergy&&c.med.allergy!=='Нет'))&&has('medcard')?`<div class="note">Внимание: аллергия ${esc(c.med.allergy)}, противопоказания ${esc(c.med.contra)}</div>`:'';
  modal(mh(isNew?'Новая запись':'Запись · '+dt(a.date)+', '+esc(a.time))+`<form class="fm" data-form="appt" data-id="${esc(a.id||'')}">${med}
  <label>Клиент<select name="clientId" id="apClient"><option value="">+ Новый клиент</option>${opts(cls,a.clientId,x=>x.name+' · '+x.phone)}</select></label>
  <div class="two" id="newCl" ${a.clientId?'hidden':''}><label>Имя<input name="cname"></label><label>Телефон<input name="cphone" inputmode="tel"></label></div>
  <div class="two"><label>Услуга<select name="serviceId" id="apSvc">${opts(S.d.services,a.serviceId,x=>x.name+' · '+money(x.price))}</select></label><label>${esc(n.staffT)}<select name="staffId">${opts(S.d.staff.filter(s=>s.active!==false),a.staffId)}</select></label></div>
  <div class="two"><label>Дата<input type="date" name="date" value="${esc(a.date)}" required></label><label>Время<input type="time" name="time" step="900" value="${esc(a.time)}" required></label></div>
  <div class="two"><label>Длительность, мин<input type="number" name="dur" id="apDur" value="${esc(a.dur)}"></label><label>Цена, ₸<input type="number" name="price" id="apPrice" value="${esc(a.price)}"></label></div>
  ${isNew?'':`<label>Статус<select name="status">${Object.entries(STAT).map(([k,v])=>`<option value="${k}" ${k===a.status?'selected':''}>${v[0]}</option>`).join('')}</select></label>`}
  <label>Комментарий<input name="note" value="${esc(a.note||'')}"></label>
  <div class="row"><button class="pri">${isNew?'Записать':'Сохранить'}</button>${!isNew&&a.status!=='paid'?`<button type="button" class="acc" data-act="payAppt" data-id="${esc(a.id)}">Оплатить</button>`:''}${!isNew&&a.status==='booked'?`<button type="button" data-act="apStatus" data-id="${esc(a.id)}" data-s="came">Пришёл</button>`:''}
  ${!isNew&&has('whatsapp')&&c?`<a href="${esc(wa(c.phone,fillTpl(waTpl().remind,a)))}" target="_blank" rel="noopener">Напомнить в WhatsApp</a>`:''}<span class="grow"></span>${!isNew?`<button type="button" class="ghost danger" data-act="delAppt" data-id="${esc(a.id)}">Удалить</button>`:''}</div></form>`);
}
function payModal(a){
  const c=byId(S.d.clients,a.clientId)||{}; const t=tenant(); const maxB=has('loyalty')?Math.min(num(c.bonus),Math.floor(num(a.price)*num(t.loyaltyMax??30)/100)):0;
  const dep=num(a.deposit);
  modal(mh('Оплата · '+esc(cName(a.clientId)))+`<form class="fm" data-form="pay" data-id="${esc(a.id)}"><p style="margin:0">${esc(vName(a.serviceId))} · ${esc(sName(a.staffId))}</p>${dep?`<div class="note">Предоплата ${money(dep)} уже внесена через Kaspi</div>`:''}
  <label>К оплате, ₸<input type="number" name="amount" value="${esc(Math.max(0,num(a.price)-dep))}" required></label>
  <label>Способ<select name="method"><option value="kaspi">Kaspi</option><option value="cash">Наличные</option><option value="card">Карта</option>${has('certs')?'<option value="cert">Сертификат</option>':''}</select></label>
  ${has('certs')?'<label>Номер сертификата (если оплата сертификатом)<input name="cert" placeholder="AB-1234-5678"></label>':''}
  ${maxB>0?`<label>Списать бонусы (доступно ${money(maxB)})<input type="number" name="bonus" min="0" max="${maxB}" value="0"></label>`:''}
  ${has('loyalty')?`<p class="mut sm" style="margin:0">Клиент получит ${esc(t.loyaltyPct??5)}% кэшбэка бонусами</p>`:''}
  ${has('stock')&&(byId(S.d.services,a.serviceId)||{}).materials?.length?'<p class="mut sm" style="margin:0">Материалы спишутся со склада автоматически</p>':''}
  <button class="pri">Принять оплату</button></form>`);
}
function clientModal(c){ if(!c.id) return clientForm(c); clientCard(c); }
function clientForm(c){ const n=niche(), med=c.med||{};
  modal(mh(c.id?'Изменить: '+esc(c.name):'Новый '+esc(n.clientT.toLowerCase()))+`<form class="fm" data-form="client" data-id="${esc(c.id||'')}">
  <label>Имя и фамилия<input name="name" value="${esc(c.name||'')}" required></label><div class="two"><label>Телефон<input name="phone" value="${esc(c.phone||'')}" inputmode="tel" required></label><label>День рождения<input type="date" name="birthday" value="${esc(c.birthday||'')}"></label></div>
  <div class="two"><label>Откуда пришёл(ла)<select name="source">${['Instagram','2GIS','Рекомендация','Сарафан','Онлайн-запись','Другое'].map(x=>`<option ${x===c.source?'selected':''}>${x}</option>`).join('')}</select></label><label>Теги через запятую<input name="tags" value="${esc((c.tags||[]).join(', '))}"></label></div>
  ${tenant().niche==='auto'?`<label>Автомобиль и госномер<input name="car" value="${esc(c.car||'')}"></label>`:''}
  ${has('medcard')?`<div class="two"><label>Аллергия<input name="allergy" value="${esc(med.allergy||'Нет')}"></label><label>Противопоказания<input name="contra" value="${esc(med.contra||'Нет')}"></label></div><div class="two"><label>Фототип<input name="phototype" value="${esc(med.phototype||'')}"></label><label class="row" style="color:var(--ink)"><input type="checkbox" name="consent" ${med.consent?'checked':''} style="width:20px;height:20px"> Согласие подписано</label></div>${med.signedAt?`<p class="mut sm" style="margin:0">Анкета подписана клиентом ${dt(med.signedAt)}: подпись и ответы сохранятся.</p>`:''}`:''}
  ${has('loyalty')?`<label>Бонусы, ₸<input type="number" name="bonus" value="${esc(c.bonus||0)}"></label>`:''}
  <label>Заметка<textarea name="note">${esc(c.note||'')}</textarea></label>
  <div class="row"><button class="pri">Сохранить</button>${c.id?`<button type="button" data-act="openClient" data-id="${esc(c.id)}">Отмена</button><span class="grow"></span><button type="button" class="ghost danger" data-act="delClient" data-id="${esc(c.id)}">Удалить клиента</button>`:'<button type="button" data-act="close">Отмена</button>'}</div></form>`); }

/* ================= actions ================= */
const P = c=>`t/${S.tid}/${c}`;
const ACT = {
  nav:d=>go(d.h), close:closeModal, ovClose:(d,el,e)=>{ if(e.target===el) closeModal(); },
  day:d=>{ S.date = d.n==='0'?today():addDays(S.date,Number(d.n)); render(); },
  newAppt:d=>nwStart({client:d.client,staff:d.staff,time:d.time}),
  newApptForm:d=>{ const sv=S.d.services.find(s=>num(s.dur)>0)||S.d.services[0]||{}; const st=d.staff||(S.d.staff.find(s=>s.active!==false)||{}).id; apptModal({date:S.date,time:d.time||'12:00',staffId:st,serviceId:sv.id,dur:sv.dur||60,price:sv.price||0,clientId:d.client||'',status:'booked'}); },
  nwManual:()=>{ const W=S.nw||{}; ACT.newApptForm({client:W.clientId,staff:W.staffId,time:W.time}); },
  nwClient:d=>{ S.nw.clientId=d.id; S.nw.step=2; nwRender(); },
  nwNew:()=>{ const nm=String(($('#nwName')||{}).value||'').trim(), ph=String(($('#nwPhone')||{}).value||'').trim(), dg=phoneDigits(ph);
    if(nm.length<2){ toast('Укажите имя клиента'); const x=$('#nwName'); if(x) x.focus(); return; } if(ph&&dg.length<10){ toast('Проверьте телефон: нужно 10 цифр после +7'); return; }
    const ex=dg.length>=10&&S.d.clients.find(c=>phoneDigits(c.phone).slice(-10)===dg.slice(-10)); Object.assign(S.nw,{clientId:ex?ex.id:'',cname:nm,cphone:ph,step:2}); nwRender(); },
  nwGo:d=>{ S.nw.step=Number(d.s); nwRender(); },
  nwSvc:d=>{ const W=S.nw; Object.assign(W,{serviceId:d.id,step:3}); if(d.staff) W.prefStaff=d.staff; if(!W.fixed){ W.time=''; W.staffId='';
    const sv=byId(S.d.services,d.id), dur=num(sv&&sv.dur)||30, st=svcStaff(d.id), free=x=>st.some(s=>freeSlots(s.id,x,dur).length);
    if(!free(W.date)) for(let i=0;i<14;i++){ const x=addDays(today(),i); if(free(x)){ W.date=x; break; } } } nwRender(); },
  nwDay:d=>{ Object.assign(S.nw,{date:d.d,time:'',staffId:'',fixed:false}); nwRender(true); },
  nwSlot:d=>{ Object.assign(S.nw,{staffId:d.s,time:d.t}); nwRender(true); },
  nwMore:d=>{ S.nw.more[d.s]=1; nwRender(true); },
  nwSave:()=>nwSave(), nwAgain:()=>nwStart({}), nwJournal:()=>{ closeModal(); go('b-'+S.tid+'-calendar'); },
  menu:()=>{ S.menu=!S.menu; render(); },
  setTheme:d=>{ S.theme=d.t; try{ localStorage.setItem('aib-theme',d.t); }catch(e){} applyTheme(); render(); },
  gqOpen:d=>{ const c=byId(S.d.clients,d.id); S.gq=''; const g=$('#gq'); if(g){ g.value=''; g.blur(); } const b=$('#gqr'); if(b) b.hidden=true; if(c) clientModal(c); },
  goalEdit:()=>{ const ms=monthStats(), {g,auto}=goalOf(ms); modal(mh('Цель месяца')+`<form class="fm" data-form="goal"><p class="mut sm" style="margin:0">Круг на главном экране заполняется с каждой оплатой. В прошлом месяце выручка была ${money(ms.prevFull)}.</p><label>Цель выручки на месяц, ₸<input type="number" name="goal" min="0" step="10000" inputmode="numeric" value="${esc(auto?'':g)}" placeholder="${esc(g||'')}" required></label><div class="row"><button class="pri">Сохранить</button>${!auto?'<button type="button" class="ghost" data-act="goalOff">Убрать цель</button>':''}</div></form>`); },
  goalOff:async()=>{ await Store.update('tenants/'+S.tid,{goal:0}); closeModal(); toast('Цель убрана'); },
  qsList:d=>qsModal(d.k),
  qs:async d=>{ await Store.update(P('appts')+'/'+d.id,{status:d.s}); qsModal(d.k); },
  dueList:()=>dueModal(),
  modOff:d=>{ const m=MODMAP[d.k]; toast('Модуль «'+(m?m.n:d.k)+'» подключает AiBastau. Напишите нам, включим в тот же день'); if(PROD&&ACT.help) ACT.help(); },
  editClientForm:d=>{ const c=byId(S.d.clients,d.id); if(c) clientForm(c); },
  openAppt:d=>{ const a=byId(S.d.appts,d.id); if(a) apptModal(a); },
  payAppt:d=>{ const a=byId(S.d.appts,d.id); if(a) payModal(a); },
  apStatus:async d=>{ await Store.update(P('appts')+'/'+d.id,{status:d.s}); closeModal(); toast('Отмечено'); },
  delAppt:d=>confirmBox('Удалить запись?',async()=>{ await Store.del(P('appts')+'/'+d.id); }),
  openClient:d=>{ const c=byId(S.d.clients,d.id); if(c) clientModal(c); },
  editClient:()=>clientModal({source:'Instagram'}),
  delClient:d=>confirmBox('Удалить клиента из базы? Записи в журнале останутся, но без имени клиента. Это нельзя отменить.',async()=>{ await Store.del(P('clients')+'/'+d.id); }),
  editStaff:d=>{ const s=d.id?byId(S.d.staff,d.id):{color:COLORS[S.d.staff.length%COLORS.length],percent:40,active:true}; modal(mh(d.id?'Сотрудник':'Новый сотрудник')+`<form class="fm" data-form="staff" data-id="${esc(d.id||'')}"><div class="two"><label>Имя<input name="name" value="${esc(s.name||'')}" required></label><label>Должность<input name="role" value="${esc(s.role||'')}"></label></div><div class="two"><label>Телефон<input name="phone" value="${esc(s.phone||'')}"></label><label>Процент от услуг<input type="number" name="percent" value="${esc(s.percent??40)}"></label></div><div class="two"><label>Цвет в журнале<input type="color" name="color" value="${esc(s.color)}" style="height:44px"></label><label class="row" style="color:var(--ink)"><input type="checkbox" name="active" ${s.active!==false?'checked':''} style="width:20px;height:20px"> Работает</label></div>
  <div class="sm" style="font-weight:700">Рабочие дни</div><div class="chips">${WD7.map(([l,k])=>`<label class="chip"><input type="checkbox" name="wd_${k}" ${!Array.isArray(s.days)||s.days.includes(k)?'checked':''}> ${l}</label>`).join('')}</div>
  <div class="two"><label>Начало дня (пусто = как у бизнеса)<input type="number" name="from" min="0" max="23" value="${esc(s.from||'')}" placeholder="${esc(hFrom(tenant()))}"></label><label>Конец дня<input type="number" name="to" min="1" max="24" value="${esc(s.to||'')}" placeholder="${esc(hTo(tenant()))}"></label></div>
  ${S.d.services.length?`<div class="sm" style="font-weight:700">Какие услуги делает <span class="mut" style="font-weight:500">(ничего не выбрано = все)</span></div><div class="chips" style="max-height:160px;overflow:auto">${S.d.services.filter(x=>num(x.dur)>0).map(x=>`<label class="chip"><input type="checkbox" name="sv_${esc(x.id)}" ${Array.isArray(s.svcs)&&s.svcs.includes(x.id)?'checked':''}> ${esc(x.name)}</label>`).join('')}</div>`:''}
  <div class="row"><button class="pri">Сохранить</button>${d.id?`<span class="grow"></span><button type="button" class="ghost danger" data-act="delDoc" data-p="staff/${esc(d.id)}">Удалить</button>`:''}</div></form>`,true); },
  editService:d=>{ const s=d.id?byId(S.d.services,d.id):{dur:60,price:5000,materials:[]}; const m=(s.materials||[])[0]||{}; modal(mh(d.id?'Услуга':'Новая услуга')+`<form class="fm" data-form="service" data-id="${esc(d.id||'')}"><div class="two"><label>Категория<input name="cat" value="${esc(s.cat||'')}" list="cats"><datalist id="cats">${[...new Set(S.d.services.map(x=>x.cat))].map(x=>`<option value="${esc(x)}">`).join('')}</datalist></label><label>Название<input name="name" value="${esc(s.name||'')}" required></label></div><div class="two"><label>Цена, ₸<input type="number" name="price" value="${esc(s.price)}"></label><label>Длительность, мин (0 для товара)<input type="number" name="dur" value="${esc(s.dur)}"></label></div><label>Повторять через, дней (для напоминаний, пусто = по категории)<input type="number" name="repeat" value="${esc(s.repeat||'')}" placeholder="${esc(repeatDays(s)||'')}"></label>${has('stock')?`<div class="two"><label>Расход со склада<select name="itemId"><option value="">Нет</option>${opts(S.d.stock,m.itemId)}</select></label><label>Количество<input type="number" step="0.1" name="qty" value="${esc(m.qty||1)}"></label></div>`:''}<div class="row"><button class="pri">Сохранить</button>${d.id?`<span class="grow"></span><button type="button" class="ghost danger" data-act="delDoc" data-p="services/${esc(d.id)}">Удалить</button>`:''}</div></form>`); },
  editItem:d=>{ const s=d.id?byId(S.d.stock,d.id):{unit:'шт',qty:0,min:5,cost:0}; modal(mh(d.id?'Позиция склада':'Новая позиция')+`<form class="fm" data-form="item" data-id="${esc(d.id||'')}"><div class="two"><label>Название<input name="name" value="${esc(s.name||'')}" required></label><label>Ед. изм.<input name="unit" value="${esc(s.unit)}"></label></div><div class="two"><label>Остаток<input type="number" step="0.1" name="qty" value="${esc(s.qty)}"></label><label>Минимум<input type="number" name="min" value="${esc(s.min)}"></label></div><label>Себестоимость за ед., ₸<input type="number" name="cost" value="${esc(s.cost)}"></label><div class="row"><button class="pri">Сохранить</button>${d.id?`<span class="grow"></span><button type="button" class="ghost danger" data-act="delDoc" data-p="stock/${esc(d.id)}">Удалить</button>`:''}</div></form>`); },
  stockMove:d=>{ const i=byId(S.d.stock,d.id); modal(mh((d.dir==='1'?'Приход: ':'Списание: ')+esc(i.name))+`<form class="fm" data-form="stockMove" data-id="${esc(d.id)}" data-dir="${esc(d.dir)}"><label>Количество, ${esc(i.unit)}<input type="number" step="0.1" name="q" value="1" min="0.1" required></label><button class="pri">Провести</button></form>`); },
  delDoc:d=>confirmBox('Удалить?',async()=>{ await Store.del(P(d.p.split('/')[0])+'/'+d.p.split('/')[1]); }),
  cashOp:d=>modal(mh(d.type==='income'?'Приход':'Расход')+`<form class="fm" data-form="cashOp" data-type="${esc(d.type)}"><label>Сумма, ₸<input type="number" name="amount" required min="1"></label><label>Описание<input name="note" required placeholder="${d.type==='income'?'Продажа товара':'Аренда, закуп, реклама'}"></label><div class="two"><label>Способ<select name="method"><option value="kaspi">Kaspi</option><option value="cash">Наличные</option><option value="card">Карта</option></select></label><label>Дата<input type="date" name="date" value="${today()}"></label></div><button class="pri">Сохранить</button></form>`),
  delPay:d=>confirmBox('Удалить операцию из кассы?',async()=>{ await Store.del(P('payments')+'/'+d.id); }),
  newCert:()=>modal(mh('Продать сертификат')+`<form class="fm" data-form="cert"><div class="two"><label>Номинал, ₸<input type="number" name="nominal" value="20000" required></label><label>Срок действия<input type="date" name="expires" value="${addDays(today(),certDays())}"></label></div><div class="two"><label>Покупатель<input name="buyer" required></label><label>Телефон покупателя<input name="phone"></label></div><label>Кому (получатель)<input name="recipient"></label><label>Оплата<select name="method"><option value="kaspi">Kaspi</option><option value="cash">Наличные</option><option value="card">Карта</option></select></label><button class="pri">Продать и выдать номер</button></form>`),
  redeemCert:d=>{ const c=byId(S.d.certs,d.id); modal(mh('Погасить '+esc(c.code))+`<form class="fm" data-form="redeem" data-id="${esc(d.id)}"><label>Сумма, ₸ (остаток ${money(c.balance)})<input type="number" name="amount" max="${esc(c.balance)}" value="${esc(c.balance)}" required></label><button class="pri">Погасить</button></form>`); },
  newSub:()=>modal(mh('Продать абонемент')+`<form class="fm" data-form="sub"><label>Клиент<select name="clientId" required>${opts(S.d.clients.slice().sort((a,b)=>String(a.name).localeCompare(b.name)),'')}</select></label><div class="two"><label>Название<input name="name" value="10 посещений"></label><label>Посещений<input type="number" name="visits" value="10"></label></div><div class="two"><label>Цена, ₸<input type="number" name="price" value="60000"></label><label>Действует до<input type="date" name="expires" value="${addDays(today(),60)}"></label></div><button class="pri">Продать</button></form>`),
  useSub:async d=>{ const s=byId(S.d.subs,d.id); await Store.update(P('subs')+'/'+d.id,{left:Math.max(0,num(s.left)-1)}); toast('Визит списан с абонемента'); },
  newReview:()=>modal(mh('Отзыв')+`<form class="fm" data-form="review"><label>Клиент<input name="clientName" required></label><div class="two"><label>Оценка<select name="rating"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label><label>Сотрудник<select name="staffId">${opts(S.d.staff,'')}</select></label></div><label>Текст<textarea name="text"></textarea></label><button class="pri">Сохранить</button></form>`),
  newDeal:()=>modal(mh('Новая заявка')+`<form class="fm" data-form="deal"><label>Что нужно<input name="title" required></label><div class="two"><label>Клиент<input name="clientName" required></label><label>Телефон<input name="phone"></label></div><label>Сумма, ₸<input type="number" name="amount" value="50000"></label><button class="pri">Создать</button></form>`),
  dealMove:async d=>{ await Store.update(P('deals')+'/'+d.id,{stage:d.to}); },
  delDeal:d=>confirmBox('Удалить заявку?',async()=>{ await Store.del(P('deals')+'/'+d.id); }),
  newBranch:()=>modal(mh('Новый филиал')+`<form class="fm" data-form="branch"><label>Название<input name="name" required></label><label>Адрес<input name="address"></label><button class="pri">Добавить</button></form>`),
  delBranch:d=>confirmBox('Удалить филиал?',async()=>{ await Store.del(P('branches')+'/'+d.id); }),
  aiAsk:d=>aiAsk(d.q), botAsk:d=>botAsk(d.q), botReset:()=>{ S.bot=[]; render(); },
  // client app
  appStep:d=>{ S.app={...S.app,step:d.s,time:null}; render(); },
  appGifts:()=>{ const toks=giftToks(S.tid); S.app={step:'gifts',tid:S.tid,list:S.d.certs.filter(c=>c.token&&toks.includes(c.token)).sort((a,b)=>toks.indexOf(a.token)-toks.indexOf(b.token))}; render(); },
  giftCopy:async d=>{ try{ await navigator.clipboard.writeText(d.u); toast(ct('giftCopied')); }catch(e){ const x=document.createElement('textarea'); x.value=d.u; document.body.appendChild(x); x.select(); try{ document.execCommand('copy'); toast(ct('giftCopied')); }catch(e2){} x.remove(); } },
  certPaid:d=>{ const c=byId(S.d.certs,d.id); if(!c) return; modal(mh('Оплата получена: '+esc(money(c.nominal)))+`<form class="fm" data-form="certPaid" data-id="${esc(c.id)}"><p class="mut sm" style="margin:0">Сертификат ${esc(c.code)} начнёт действовать, сумма попадёт в кассу, а покупатель ${esc(c.buyer||'')} увидит код у себя на странице.</p><div class="two"><label>Как оплатили<select name="method"><option value="kaspi">Kaspi</option><option value="cash">Наличные</option><option value="card">Карта</option></select></label><label>Действует до<input type="date" name="expires" value="${addDays(today(),certDays())}" required></label></div><button class="pri">Подтвердить оплату</button></form>`); },
  certCancel:d=>confirmBox('Отменить заявку на сертификат? Покупатель увидит у себя, что заявка отменена.',async()=>{ await Store.update(P('certs')+'/'+d.id,{status:'cancel'}); toast('Заявка отменена'); }),
  needBiz:()=>{ toast('Сначала подключите бизнес: панель и приложение появятся сразу после этого'); location.hash='p-new'; },
  appIcs:()=>{ const A=S.app; if(!A.ev) return; try{ const b=new Blob([icsFile(A.ev,tenant())],{type:'text/calendar'}); const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='zapis.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000); }catch(e){ toast('Не удалось создать файл календаря'); } },
  appAnketa:d=>{ S.app={step:'anketa',cid:d.cid}; render(); },
  sigClear:()=>{ S.app.sig=null; const c=$('#sig'); if(c) c.getContext('2d').clearRect(0,0,c.width,c.height); },
  wallet:d=>{ if(WAL[S.lang]) return toast(WAL[S.lang][d.k==='apple'?'apple':'google']); toast(d.k==='apple'?'Карта появится в Apple Wallet после регистрации Apple Developer (нужен DUNS). Бонусы и абонемент на ней обновляются сами.':'Карта появится в Google Wallet после подключения Google Pay API. Бонусы и абонемент на ней обновляются сами.'); },
  catNiche:d=>{ S.catN=d.k||''; render(); },
  onbHide:async()=>{ await Store.update('tenants/'+S.tid,{onbHide:true}); },
  autoT:async(d,el)=>{ if(rentLocked()){ el.checked=!el.checked; toast(LOCKMSG); return; } const a={...autoCfg(),[d.k]:el.checked}; await Store.update('tenants/'+S.tid,{auto:a}); toast(el.checked?'Автоматизация включена':'Автоматизация выключена'); },
  newLead:()=>leadModal({}), editLead:d=>{ const l=(S.leads||[]).find(x=>x.id===d.id); if(l) leadModal(l); },
  leadMove:async d=>{ await Store.update('leads/'+d.id,{stage:d.to}); closeModal(); },
  delLead:async d=>{ await Store.del('leads/'+d.id); closeModal(); toast('Лид удалён'); },
  leadConvert:d=>{ const l=(S.leads||[]).find(x=>x.id===d.id); if(!l) return; const n=NICHES[l.niche]||NICHES.beauty; const mods={}; MODULES.forEach(m=>{ if(m.g==='core'||n.mods.includes(m.k)) mods[m.k]=true; });
    S.wiz={step:2,niche:l.niche||'beauty',name:l.name,city:l.city||'Атырау',phone:l.phone||'',owner:l.contact||'',plan:'biz',setup:'basic',modules:mods,demo:false,leadId:l.id}; go('p-new'); },
  setLang:d=>{ S.lang=d.l; try{localStorage.setItem('aib-lang',d.l);}catch(x){} render(); },
  dayReport:()=>{ const t=tenant(); const txt=dayReportText(); modal(mh('Отчёт дня')+`<textarea id="repText" readonly style="height:260px">${esc(txt)}</textarea><p class="mut sm">В боевой версии этот отчёт сам приходит владельцу в WhatsApp каждый вечер в 21:00.</p><div class="row"><button class="pri" data-act="copyField" data-f="repText">Скопировать</button>${t.phone?`<a class="btnLike" href="${esc(wa(t.phone,txt))}" target="_blank" rel="noopener">Отправить в WhatsApp</a>`:''}</div>`); },
  kaspiPaid:async()=>{ const inv=S.kaspiInv; if(!inv) return; const a=inv.apptId?byId(S.d.appts,inv.apptId):null;
    if(a&&a.status!=='paid'){ S.kaspiInv=null; payModal(a); const m=$('#modal select[name=method]'); if(m) m.value='kaspi'; return; }
    await Store.add(P('payments'),{date:today(),amount:inv.amount,method:'kaspi',type:'income',clientId:inv.clientId||'',note:'Счёт Kaspi'+(inv.what?': '+inv.what:'')}); S.kaspiInv=null; toast('Оплата записана в кассу'); render(); },
  copyField:async d=>{ const el=$('#'+d.f); if(!el) return; if(d.f==='olLink'&&S.tid&&!rentLocked()) Store.update('tenants/'+S.tid,{onb:{...(tenant().onb||{}),link:true}}).catch(()=>{}); try{ await navigator.clipboard.writeText(el.value); toast('Скопировано'); }catch(e){ el.focus(); el.select(); toast('Текст выделен: нажмите Ctrl+C или «Копировать»'); } },
  exportCl:()=>{ const st=clientStats(); exportModal('Клиенты в Excel',[['Имя','Телефон','День рождения','Источник','Визитов','Потратил, ₸','Последний визит','Бонусы','Теги','Заметка'],...S.d.clients.slice().sort((a,b)=>String(a.name).localeCompare(b.name)).map(c=>{ const x=st[c.id]||{}; return [c.name,c.phone,c.birthday||'',c.source||'',x.visits||0,x.spent||0,x.last||'',c.bonus||0,(c.tags||[]).join(', '),c.note||'']; })]); },
  exportCash:()=>{ const R=periodRange(S.period); const ML={kaspi:'Kaspi',cash:'Наличные',card:'Карта',cert:'Сертификат'}; exportModal('Касса в Excel',[['Дата','Тип','Сумма, ₸','Способ','Клиент','Сотрудник','Комментарий'],...S.d.payments.filter(p=>inR(p.date,R)).sort((a,b)=>a.date.localeCompare(b.date)).map(p=>[p.date,p.type==='expense'?'Расход':'Приход',(p.type==='expense'?-1:1)*num(p.amount),ML[p.method]||p.method||'',p.clientId?cName(p.clientId):'',p.staffId?sName(p.staffId):'',p.note||''])]); },
  importCl:()=>{ modal(mh('Импорт клиентов из Excel')+`<p class="mut sm" style="margin-top:0">Скопируйте из Excel столбцы с именем и телефоном (можно ещё день рождения и заметку) и вставьте сюда. Порядок столбцов не важен. Дубли по телефону пропустим.</p><form class="fm" data-form="importCl"><textarea name="text" id="impText" style="height:200px" placeholder="Айгерим Сапарова&#9;8 701 123 45 67&#9;12.04.1995&#9;любит френч"></textarea><p id="impPrev" class="sm" style="margin:0"></p><button class="pri">Импортировать</button></form>`,true); },
  loginQuick:d=>{ const m=loginFind(d.p); if(!m){ toast('Номер не найден'); return; } S.login={step:'code',phone:d.p,m}; render(); toast('Демо-код: 1234'); const c=$('#lcode'); if(c) c.focus(); },
  loginBack:()=>{ S.login={step:'phone',phone:(S.login||{}).phone}; render(); },
  rentPay:()=>{ const t=tenant(); const pr=tenantPrice(t); modal(mh('Оплата аренды AiBastau')+`<p style="margin-top:0">«${esc(t.name)}», тариф «${esc(pr.planName)}»: <b>${money(pr.total)}</b> за месяц.<br><span class="mut sm">Счёт № AB-${esc(t.id)}-${today().slice(0,7).replace('-','')}</span></p><div id="rqr" class="qrBox"></div><p class="mut sm">Отсканируйте QR в приложении Kaspi.kz. В боевой версии оплата подтвердится сама и доступ продлится на месяц.</p><div class="row"><button class="pri" data-act="rentPaid">Я оплатил (демо)</button></div>`);
    const q=$('#rqr'); if(q&&window.QRCode) new QRCode(q,{text:'AIBASTAU-RENT|'+t.id+'|'+pr.total,width:170,height:170}); else if(q) q.remove(); },
  rentPaid:async()=>{ const t=tenant(); const nx=await extendPaid(t.id,tenantPrice(t).total,'Аренда, Kaspi из панели бизнеса'); closeModal(); toast('Оплата получена, доступ продлён до '+dt(nx)); },
  logoDel:async d=>{ await Store.update('tenants/'+d.id,{logo:''}); toast('Логотип убран'); },
  appSvc:d=>{ S.app={...S.app,step:'staff',svc:d.id}; render(); },
  appSvcBuy:d=>{ S.app={...S.app,step:'buy',svc:d.id}; render(); },
  appStaff:d=>{ S.app={...S.app,step:'time',staff:d.id,date:today(),time:null}; render(); },
  appDate:d=>{ S.app={...S.app,date:d.d,time:null}; render(); },
  appTime:d=>{ S.app={...S.app,time:d.t}; render(); },
  // admin
  nicheDemo:async d=>{ if(S.busy) return; const k=d.k, n=NICHES[k]; if(!n) return; const id='demo'+k;
    if(S.tenants.find(t=>t.id===id)){ go('b-'+id+'-dash'); return; }
    S.busy='Создаю демо «'+n.n+'»…'; render();
    try{ await Store.set('tenants/'+id,{name:'Демо: '+n.n,niche:k,plan:'biz',setup:'basic',discount:0,modules:Object.fromEntries(n.mods.map(m=>[m,true])),city:'Атырау',phone:'+7 701 000 00 00',owner:'Айгерим',status:'trial',demo:true,color:n.color,createdAt:today(),hours:{from:9,to:21},loyaltyPct:5});
      await seedRun(id,k,true); S.busy=null; toast('Демо готово'); go('b-'+id+'-dash');
    }catch(e){ S.busy=null; render(); } },
  nicheNew:d=>{ const n=NICHES[d.k]; if(!n) return; S.wiz={step:2,niche:d.k,name:'',city:'Атырау',phone:'',owner:'',plan:'biz',setup:'basic',modules:Object.fromEntries(n.mods.map(m=>[m,true])),demo:false}; go('p-new'); },
  wizNiche:d=>{ S.wiz.niche=d.k; S.wiz.modules=Object.fromEntries(NICHES[d.k].mods.map(k=>[k,true])); S.wiz.step=2; render(); },
  wizBack:()=>{ S.wiz.step--; render(); },
  wizPlan:d=>{ S.wiz.plan=d.k; render(); }, wizSetup:d=>{ S.wiz.setup=d.k; render(); },
  wizMod:(d,el)=>{ S.wiz.modules[d.k]=el.checked; render(); },
  wizAll:()=>{ S.wiz.modules=Object.fromEntries(NICHES[S.wiz.niche].mods.map(k=>[k,true])); render(); },
  wizCreate:async()=>{ if(S.busy) return; const w=S.wiz; const id=newId().replace(/[^a-z0-9]/g,'');
    S.busy='Создаю кабинет…'; render();
    try{ await Store.set('tenants/'+id,{name:w.name,niche:w.niche,plan:w.plan,setup:w.setup,discount:num(w.discount),modules:w.modules,city:w.city,phone:w.phone,owner:w.owner,status:'trial',color:NICHES[w.niche].color,createdAt:today(),hours:{from:9,to:21},loyaltyPct:5,...(w.slug&&!slugErr(w.slug,id)?{slug:w.slug}:{})});
      await seedRun(id,w.niche,w.demo); if(w.leadId) await Store.update('leads/'+w.leadId,{stage:'won',tid:id}); S.wiz=null; S.busy=null; toast('Бизнес подключён'); go('p-edit'+id);
    }catch(e){ S.busy=null; render(); } },
  billPay:d=>{ const t=S.tenants.find(x=>x.id===d.id); const pr=tenantPrice(t); const first=!(S.billing||[]).some(b=>b.tid===t.id);
    modal(mh('Оплата: '+esc(t.name))+`<form class="fm" data-form="billPay" data-id="${esc(t.id)}"><label>Сумма, ₸<input type="number" name="amount" value="${first?pr.setup+pr.total:pr.total}" required></label><div class="two"><label>Месяцев<input type="number" name="months" value="1" min="1" max="12"></label><label>Дата оплаты<input type="date" name="date" value="${today()}"></label></div><label>Комментарий<input name="note" value="${first?'Подключение + аренда':'Аренда'}"></label><button class="pri">Отметить оплату</button></form>`); },
  kp:d=>{ const t=S.tenants.find(x=>x.id===d.id); const pr=tenantPrice(t); const n=NICHES[t.niche]||{}; const mods=MODULES.filter(m=>t.modules&&t.modules[m.k]);
    const txt=`Коммерческое предложение AiBastau\nдля: ${t.name} (${n.n||''})\n\nCRM-система для вашего бизнеса: онлайн-кабинет, приложение для клиентов, всё в одном месте.\n\nЧто входит:\n${mods.map(m=>'• '+m.n+': '+m.d).join('\n')}\n\nСтоимость:\n• Подключение и настройка: ${money(pr.setup)} (разово)\n• Аренда: ${money(pr.total)} в месяц (тариф «${pr.planName}»${pr.disc&&!pr.custom?', скидка '+pr.disc+'%':''})\n\nПервый месяц: ${money(pr.setup+pr.total)}.\nЗапуск за 1–3 дня. Обучение персонала включено.\nГарантия: если в первые 14 дней система вам не подойдёт, вернём оплату аренды.\n\nТОО «AiBastau», aibastau.kz`;
    modal(mh('Коммерческое предложение')+`<textarea id="kpText" style="min-height:360px;font-size:14px">${esc(txt)}</textarea><div class="row" style="margin-top:10px"><button class="pri" data-act="copyKp">Скопировать</button>${t.phone?`<a href="${esc(wa(t.phone,txt))}" target="_blank" rel="noopener">Отправить в WhatsApp</a>`:''}</div>`,true); },
  tgLink:()=>{ S.tgDemoLink='https://t.me/AiBastauBot?start=t_demo'; render(); toast('В демо Telegram не подключается: это пример экрана'); },
  tgLinkHide:()=>{ S.tgDemoLink=''; if(S.tg) S.tg.link=''; render(); },
  tgTest:()=>toast('В демо сообщение не отправляется'),
  tgUnlink:()=>toast('В демо отключать некого'),
  copyKp:async()=>{ try{ await navigator.clipboard.writeText($('#kpText').value); toast('Скопировано'); }catch(e){ $('#kpText').select(); toast('Выделите текст и скопируйте'); } },
  tMod:async(d,el)=>{ const id=S.page.slice(4); const t=S.tenants.find(x=>x.id===id); const mods={...(t.modules||{})}; mods[d.k]=el.checked; await Store.update('tenants/'+id,{modules:mods}); toast((el.checked?'Включён: ':'Выключен: ')+MODMAP[d.k].n); },
  applyNiche:d=>confirmBox('Сбросить модули к шаблону ниши?',async()=>{ const t=S.tenants.find(x=>x.id===d.id); await Store.update('tenants/'+d.id,{modules:Object.fromEntries(NICHES[t.niche].mods.map(k=>[k,true]))}); }),
  seedT:async d=>{ const t=S.tenants.find(x=>x.id===d.id); try{ await seedRun(d.id,t.niche,d.demo==='1',d.demo==='1'); toast('Данные загружены'); }catch(e){} S.busy=null; render(); },
  delTenant:d=>confirmBox('Удалить бизнес и все его данные? Это нельзя отменить.',async()=>{ const id=d.id; S.busy='Удаляю…'; render(); for(const c of TCOLL){ let rows=[]; if(Store.mode==='db'){ const s=await Store.db.collection(`t/${id}/${c}`).get(); rows=s.docs.map(x=>x.id); } else rows=Store.coll(`t/${id}/${c}`).map(x=>x.id); for(const r of rows) await Store.del(`t/${id}/${c}/${r}`); } await Store.del('tenants/'+id); S.busy=null; go('p-businesses'); }),
};
async function seedRun(id,nicheKey,demo,onlyDemo){
  let ops=seedTenant(id,nicheKey,today(),demo);
  if(onlyDemo) ops=ops.filter(o=>!/\/(staff|services|stock)\//.test(o.path)).map(o=>({...o,path:o.path.replace(/\/([a-z]+)\/([a-z0-9]+)$/,(m,c,x)=>'/'+c+'/'+x+'n'+Date.now().toString(36).slice(-4))}));
  if(onlyDemo){ // привязка к существующим сотрудникам и услугам
    const st=Store.mode==='db'?(await Store.db.collection(`t/${id}/staff`).get()).docs.map(x=>x.id):Store.coll(`t/${id}/staff`).map(x=>x.id);
    const sv=Store.mode==='db'?(await Store.db.collection(`t/${id}/services`).get()).docs.map(x=>({id:x.id,...x.data()})):Store.coll(`t/${id}/services`);
    if(!st.length||!sv.length){ toast('Сначала загрузите услуги и сотрудников'); return; }
    const cmap={}; ops.forEach(o=>{ const m=o.path.match(/\/clients\/(c\d+)n/); if(m) cmap[m[1]]=o.path.split('/').pop(); });
    const amap={}; ops.forEach(o=>{ const m=o.path.match(/\/appts\/(a\d+)n/); if(m) amap[m[1]]=o.path.split('/').pop(); });
    ops=ops.map(o=>{ const d={...o.data}; if(d.clientId) d.clientId=cmap[d.clientId]||d.clientId; if(d.apptId) d.apptId=amap[d.apptId]||d.apptId; if(d.staffId){ d.staffId=st[Number(String(d.staffId).slice(1))%st.length]; } if(d.serviceId){ const s=sv[Number(String(d.serviceId).slice(1))%sv.length]; d.serviceId=s.id; if('price' in d&&o.path.includes('/appts/')){ d.price=num(s.price); d.dur=num(s.dur)||60; } if(o.path.includes('/payments/')) { d.amount=num(s.price)||d.amount; d.note=s.name; } } return {...o,data:d}; });
  }
  if(Store.setMany){ S.busy=`Загружаю данные: 0 из ${ops.length}`; render(); await Store.setMany(ops,(i,n)=>{ S.busy=`Загружаю данные: ${i} из ${n}`; render(); }); return; }
  for(let i=0;i<ops.length;i++){ if(i%5===0){ S.busy=`Загружаю данные: ${i} из ${ops.length}`; render(); } await Store.set(ops[i].path,ops[i].data); }
}
function confirmBox(text,fn){ modal(mh('Подтвердите')+`<p>${esc(text)}</p><div class="row"><button class="pri danger" id="cfYes" style="background:var(--bad);border-color:var(--bad);color:#fff">Да</button><button data-act="close">Отмена</button></div>`); $('#cfYes').onclick=async()=>{ closeModal(); try{ await fn(); toast('Готово'); }catch(e){} }; }

const FORMS = {
  billPay:async(f,el)=>{ const nx=await extendPaid(el.dataset.id,f.amount,f.note,f.months,f.date); closeModal(); toast('Оплата отмечена, доступ до '+dt(nx)); },
  wiz2:f=>{ const typed=String(f.slug||'').trim().toLowerCase(); const sl=typed||slugFree(slugify(f.name));
    const e=typed?slugErr(typed):''; if(e){ toast(e); return; }
    Object.assign(S.wiz,{name:f.name,city:f.city,owner:f.owner,phone:f.phone,demo:!!f.demo,slug:sl,step:3}); render(); },
  tenantInfo:async(f,el)=>{ const id=el.dataset.id; const t=S.tenants.find(x=>x.id===id); const up={name:f.name,city:f.city,phone:f.phone,color:f.color,hours:{from:num(f.from)||9,to:num(f.to)||21}};
    if('slug' in f){ const sl=String(f.slug||'').trim().toLowerCase(); const e=slugErr(sl,id); if(e){ toast(e); return; } up.slug=sl; }
    if('owner' in f) Object.assign(up,{owner:f.owner,niche:f.niche,status:f.status,plan:f.plan,setup:f.setup,discount:num(f.discount),customPrice:num(f.customPrice),setupCustom:num(f.setupCustom),paidUntil:f.paidUntil||''}); await Store.update('tenants/'+id,up); toast('Сохранено'); },
  appt:async(f,el)=>{ let cid=f.clientId;
    { const st=f.status||'booked'; if(f.staffId&&(st==='booked'||st==='came')){ const s0=toMin(f.time), s1=s0+(num(f.dur)||30);
      const cl=S.d.appts.find(x=>x.id!==el.dataset.id&&x.staffId===f.staffId&&x.date===f.date&&(x.status==='booked'||x.status==='came')&&s0<toMin(x.time)+(num(x.dur)||30)&&s1>toMin(x.time));
      if(cl){ toast(`У ${sName(f.staffId)} в это время уже есть запись: ${cl.time} ${cName(cl.clientId)}`); return; } } }
    if(!cid&&f.cphone){ const dg=phoneDigits(f.cphone).slice(-10); const ex=dg.length===10&&S.d.clients.find(c=>phoneDigits(c.phone).slice(-10)===dg); if(ex) cid=ex.id; }
    if(!cid){ if(!f.cname){ toast('Укажите имя клиента'); return; } cid=await Store.add(P('clients'),{name:f.cname,phone:f.cphone,source:'Другое',createdAt:today(),tags:['Новый'],bonus:0}); }
    const d={clientId:cid,serviceId:f.serviceId,staffId:f.staffId,date:f.date,time:f.time,dur:num(f.dur)||30,price:num(f.price),note:f.note,status:f.status||'booked'};
    if(el.dataset.id) await Store.update(P('appts')+'/'+el.dataset.id,d); else await Store.add(P('appts'),{...d,source:'admin'});
    S.date=f.date; closeModal(); toast('Запись сохранена'); },
  pay:async(f,el)=>{ const a=byId(S.d.appts,el.dataset.id); const t=tenant(); const amount=num(f.amount); const bonus=Math.max(0,num(f.bonus));
    if(f.method==='cert'){ const c=S.d.certs.find(x=>certSold(x)&&String(x.code).toLowerCase()===String(f.cert||'').toLowerCase().trim()); if(!c||num(c.balance)<amount-bonus){ toast('Сертификат не найден или на нём не хватает суммы'); return; } await Store.update(P('certs')+'/'+c.id,{balance:num(c.balance)-(amount-bonus),status:num(c.balance)-(amount-bonus)<=0?'used':'active'}); }
    await Store.add(P('payments'),{date:today(),amount,method:f.method,type:'income',apptId:a.id,clientId:a.clientId,staffId:a.staffId,serviceId:a.serviceId,note:vName(a.serviceId),bonusUsed:bonus||0});
    await Store.update(P('appts')+'/'+a.id,{status:'paid',price:amount+num(a.deposit)});
    if(has('loyalty')){ const c=byId(S.d.clients,a.clientId); if(c){ const nb=num(c.bonus)-bonus+Math.round((amount-bonus)*num(t.loyaltyPct??5)/100); await Store.update(P('clients')+'/'+c.id,{bonus:Math.max(0,nb)}); } }
    if(has('stock')){ const sv=byId(S.d.services,a.serviceId); for(const m of (sv&&sv.materials)||[]){ const i=byId(S.d.stock,m.itemId); if(i) await Store.update(P('stock')+'/'+i.id,{qty:Math.max(0,Math.round((num(i.qty)-num(m.qty))*10)/10)}); } }
    closeModal(); toast('Оплата принята'); },
  client:async(f,el)=>{ const id=el.dataset.id, old=id?byId(S.d.clients,id)||{}:{}; const d={name:f.name,phone:f.phone,birthday:f.birthday,source:f.source,tags:String(f.tags||'').split(',').map(x=>x.trim()).filter(Boolean),note:f.note};
    if('car' in f) d.car=f.car; if('allergy' in f) d.med={...(old.med||{}),allergy:f.allergy,contra:f.contra,phototype:f.phototype,consent:!!f.consent}; if('bonus' in f) d.bonus=num(f.bonus);
    if(id) await Store.update(P('clients')+'/'+id,d); else await Store.add(P('clients'),{...d,createdAt:today(),bonus:d.bonus||0});
    const c=id&&byId(S.d.clients,id); if(c){ clientCard(c); toast('Сохранено'); return; } closeModal(); toast('Клиент сохранён'); },
  goal:async f=>{ const g=Math.max(0,Math.round(num(f.goal))); await Store.update('tenants/'+S.tid,{goal:g}); closeModal(); toast(g?'Цель сохранена: '+money(g):'Цель убрана'); },
  apNote:async(f,el)=>{ await Store.update(P('appts')+'/'+el.dataset.id,{note:f.note}); closeModal(); toast('Заметка сохранена'); },
  staff:async(f,el)=>{ const days=WD7.map(x=>x[1]).filter(k=>f['wd_'+k]); const svcs=Object.keys(f).filter(k=>k.startsWith('sv_')).map(k=>k.slice(3));
    if(!days.length){ toast('Отметьте хотя бы один рабочий день'); return; }
    const d={name:f.name,role:f.role,phone:f.phone,percent:num(f.percent),color:f.color,active:!!f.active,days,from:num(f.from)||0,to:num(f.to)||0,svcs}; if(el.dataset.id) await Store.update(P('staff')+'/'+el.dataset.id,d); else await Store.set(P('staff')+'/s'+newId(),d); closeModal(); toast('Сохранено'); },
  service:async(f,el)=>{ const d={cat:f.cat,name:f.name,price:num(f.price),dur:num(f.dur),repeat:num(f.repeat),materials:f.itemId?[{itemId:f.itemId,qty:num(f.qty)||1}]:[]}; if(el.dataset.id) await Store.update(P('services')+'/'+el.dataset.id,d); else await Store.set(P('services')+'/v'+newId(),d); closeModal(); toast('Сохранено'); },
  item:async(f,el)=>{ const d={name:f.name,unit:f.unit,qty:num(f.qty),min:num(f.min),cost:num(f.cost)}; if(el.dataset.id) await Store.update(P('stock')+'/'+el.dataset.id,d); else await Store.set(P('stock')+'/i'+newId(),d); closeModal(); toast('Сохранено'); },
  stockMove:async(f,el)=>{ const i=byId(S.d.stock,el.dataset.id); const q=num(f.q)*Number(el.dataset.dir); await Store.update(P('stock')+'/'+i.id,{qty:Math.max(0,Math.round((num(i.qty)+q)*10)/10)}); if(q>0&&num(i.cost)) await Store.add(P('payments'),{date:today(),amount:num(f.q)*num(i.cost),method:'kaspi',type:'expense',note:'Закуп: '+i.name}); closeModal(); toast('Проведено'); },
  cashOp:async(f,el)=>{ await Store.add(P('payments'),{date:f.date||today(),amount:num(f.amount),method:f.method,type:el.dataset.type,note:f.note}); closeModal(); toast('Сохранено'); },
  waTpl:async f=>{ await Store.update('tenants/'+S.tid,{wa:{remind:f.remind,after:f.after,bday:f.bday}}); toast('Шаблоны сохранены'); },
  campaign:async f=>{ const r=segment(f.seg); await Store.add(P('campaigns'),{name:f.name,seg:f.seg,text:f.text,count:r.length,date:today()}); toast('Рассылка сохранена: '+r.length+' получателей'); },
  deposit:async f=>{ await Store.update('tenants/'+S.tid,{deposit:{pct:num(f.pct),min:num(f.min)},cancelHours:Math.max(0,Math.min(72,num(f.ch)||0))}); toast('Сохранено'); },
  loyalty:async f=>{ await Store.update('tenants/'+S.tid,{loyaltyPct:num(f.pct),loyaltyMax:num(f.maxPct)}); toast('Сохранено'); },
  certFind:f=>{ S.app.cq=f.code; render(); },
  certPaid:async(f,el)=>{ const c=byId(S.d.certs,el.dataset.id); if(!c||c.status!=='pending'){ closeModal(); return; }
    const exp=f.expires||addDays(today(),certDays());
    await Store.update(P('certs')+'/'+c.id,{status:'active',expires:exp});
    await Store.add(P('payments'),{date:today(),amount:num(c.nominal),method:f.method||'kaspi',type:'income',note:'Сертификат '+c.code+' (онлайн)'});
    const c2={...c,status:'active',expires:exp}; S.app.cq=c.code;
    modal(mh('Сертификат '+esc(c.code)+' действует')+`<p>Оплата ${esc(money(c.nominal))} записана в кассу. Покупатель увидит код у себя на странице «Мои сертификаты».</p>${c.buyerPhone?`<a class="btn pri" href="${esc(wa(c.buyerPhone,certReadyText(c2)))}" target="_blank" rel="noopener">Отправить покупателю в WhatsApp</a>`:''}`); },
  certCfg:async f=>{ const noms=[...new Set(String(f.noms||'').split(/[,;]+/).map(x=>Math.round(Number(String(x).replace(/[^\d]/g,''))/500)*500).filter(x=>x>=1000&&x<=1000000))].sort((a,b)=>a-b).slice(0,6);
    const up={certNoms:noms.length?noms:null,certDays:Math.min(1095,Math.max(30,Math.round(num(f.days)||180)))};
    if('kaspiLink' in f){ const l=String(f.kaspiLink||'').trim(), ph=String(f.kaspiPhone||'').trim(); if(l&&!kaspiOk(l)){ toast('Ссылка Kaspi должна начинаться с https://pay.kaspi.kz/ или https://kaspi.kz/'); return; } if(ph&&phoneDigits(ph).length<10){ toast('Проверьте номер Kaspi'); return; } up.kaspiLink=l; up.kaspiPhone=ph; }
    await Store.update('tenants/'+S.tid,up); toast('Сохранено'); },
  appGift:async f=>{ const nom=num(f.other)||num(f.nom); if(nom<1000||nom>1000000||nom%500){ toast(ct('giftLimit')); return; } if(phoneDigits(f.phone).length<10||String(f.name||'').trim().length<2){ toast(ct('giftPhone')); return; }
    const tok=uuid4(); await Store.add(P('certs'),{code:newCode(),nominal:nom,balance:nom,buyer:String(f.name).trim(),buyerPhone:f.phone,recipient:f.to||'',msg:f.msg||'',status:'pending',online:true,token:tok,createdAt:today()});
    addGiftTok(S.tid,tok); S.app={step:'giftPay',tid:S.tid,gift:{nominal:nom,balance:nom,recipient:f.to||'',token:tok}}; render(); },
  cert:async f=>{ const code=newCode(); const nom=num(f.nominal);
    await Store.add(P('certs'),{code,nominal:nom,balance:nom,buyer:f.buyer,buyerPhone:f.phone,recipient:f.recipient,expires:f.expires,status:'active',createdAt:today()});
    await Store.add(P('payments'),{date:today(),amount:nom,method:f.method,type:'income',note:'Сертификат '+code}); closeModal(); S.app.cq=code; toast('Сертификат '+code+' продан'); },
  redeem:async(f,el)=>{ const c=byId(S.d.certs,el.dataset.id); const a=Math.min(num(f.amount),num(c.balance)); await Store.update(P('certs')+'/'+c.id,{balance:num(c.balance)-a,status:num(c.balance)-a<=0?'used':'active'}); closeModal(); toast('Погашено '+money(a)); },
  sub:async f=>{ await Store.add(P('subs'),{clientId:f.clientId,name:f.name,visits:num(f.visits),left:num(f.visits),price:num(f.price),expires:f.expires}); await Store.add(P('payments'),{date:today(),amount:num(f.price),method:'kaspi',type:'income',clientId:f.clientId,note:'Абонемент: '+f.name}); closeModal(); toast('Абонемент продан'); },
  review:async f=>{ await Store.add(P('reviews'),{clientName:f.clientName,rating:num(f.rating),staffId:f.staffId,text:f.text,date:today()}); closeModal(); toast('Отзыв добавлен'); },
  deal:async f=>{ await Store.add(P('deals'),{title:f.title,clientName:f.clientName,phone:f.phone,amount:num(f.amount),stage:'new',createdAt:today()}); closeModal(); toast('Заявка создана'); },
  branch:async f=>{ await Store.add(P('branches'),{name:f.name,address:f.address}); closeModal(); },
  ai:(f,el)=>{ el.reset(); aiAsk(f.q||''); },
  bot:(f,el)=>{ el.reset(); botAsk(f.q||''); },
  kaspi:f=>{ const a=f.ap?byId(S.d.appts,f.ap):null; const amt=a?num(a.price)-num(a.deposit):num(f.amount); if(!(amt>0)){ toast('Укажите сумму'); return; }
    S.kaspiInv={tid:S.tid,apptId:a?a.id:'',clientId:a?a.clientId:'',amount:amt,what:a?vName(a.serviceId)+' '+dt(a.date)+' в '+a.time:''}; render(); },
  tgCfg:async f=>{ const tg={}; for(const [k] of TG_OPTS) tg[k]=!!f[k]; await Store.update('tenants/'+S.tid,{tg}); toast('Сохранено'); },
  kaspiCfg:async f=>{ const link=String(f.kaspiLink||'').trim(), ph=String(f.kaspiPhone||'').trim();
    if(link&&!kaspiOk(link)){ toast('Ссылка должна начинаться с https://pay.kaspi.kz/ или https://kaspi.kz/'); return; }
    if(ph&&phoneDigits(ph).length<10){ toast('Проверьте номер'); return; }
    await Store.update('tenants/'+S.tid,{kaspiLink:link,kaspiPhone:ph}); toast('Сохранено'); },
  appBook:async f=>{ const A=S.app; const sv=byId(S.d.services,A.svc); const dig=phoneDigits(f.phone).slice(-10);
    let c=S.d.clients.find(x=>phoneDigits(x.phone).endsWith(dig)); let cid=c&&c.id;
    if(A.staff==='any'){ const ps=pickStaff(A.svc,A.date,A.time,num(sv.dur)||30); if(!ps){ toast(ct('taken')); S.app.time=null; render(); return; } A.staff=ps.id; }
    if(!freeSlots(A.staff,A.date,num(sv.dur)||30).includes(toMin(A.time))){ toast(ct('taken')); S.app.time=null; render(); return; }
    if(!cid) cid=await Store.add(P('clients'),{name:f.name,phone:f.phone,source:'Онлайн-запись',createdAt:today(),tags:['Новый'],bonus:0});
    const dep=depositOf(sv); const aid=await Store.add(P('appts'),{clientId:cid,serviceId:A.svc,staffId:A.staff,date:A.date,time:A.time,dur:num(sv.dur)||30,price:num(sv.price),status:'booked',source:'online',note:dep?'Предоплата '+money(dep):'',deposit:dep});
    if(dep) await Store.add(P('payments'),{date:today(),amount:dep,method:'kaspi',type:'income',apptId:aid,clientId:cid,staffId:A.staff,serviceId:A.svc,note:'Предоплата: '+sv.name});
    S.app={step:'done',cid,ev:{date:A.date,time:A.time,dur:num(sv.dur)||30,title:sv.name,wa:ct('waMsg',cdt(A.date),A.time,sv.name,sName(A.staff),f.name)},msg:ct('booked',cdt(A.date),A.time,sv.name,sName(A.staff))+(dep?ct('depOk',money(dep)):'')+ct('inJournal')}; render(); },
  appAnketa:async f=>{ const A=S.app; const c=byId(S.d.clients,A.cid); if(!c) return; if(!A.sig){ toast(ct('signNeed')); return; }
    const contra=Object.keys(f).filter(k=>k.startsWith('k_')).map(k=>f[k]).filter(x=>x!=='Ничего из этого');
    const med={...(c.med||{}),allergy:f.allergy||'Нет',contra:contra.join(', ')||'Нет',wish:f.wish||'',consent:true,signedAt:today(),sig:A.sig,online:true};
    await Store.update(P('clients')+'/'+c.id,{med}); S.app={step:'done',msg:ct('ankDone')}; if(S.dirty){S.dirty=false;} render(); },
  appBuy:async f=>{ const sv=byId(S.d.services,S.app.svc); await Store.add(P('deals'),{title:sv.name+(f.to?' для '+f.to:''),clientName:f.name,phone:f.phone,amount:num(sv.price),stage:'new',source:'shop',createdAt:today()}); S.app={step:'done',msg:ct('orderOk')}; render(); },
  appMine:f=>{ S.app.phone=f.phone; render(); },
  lead:async(f,el)=>{ const id=el.dataset.id; const d={name:f.name,niche:f.niche,contact:f.contact,phone:f.phone,city:f.city,source:f.source,next:f.next,nextDate:f.nextDate,note:f.note};
    if(id) await Store.update('leads/'+id,d); else await Store.add('leads',{...d,stage:'new',createdAt:today()}); closeModal(); toast(id?'Сохранено':'Лид добавлен'); },
  importCl:async f=>{ const rows=parseImport(f.text); const have=new Set(S.d.clients.map(c=>phoneDigits(c.phone).slice(-10))); const add=rows.filter(r=>{ const k=phoneDigits(r.phone).slice(-10); if(have.has(k)) return false; have.add(k); return true; });
    if(!add.length){ toast(rows.length?'Все эти клиенты уже есть в базе':'Не нашёл строк с именем и телефоном'); return; }
    let i=0; for(const r of add){ await Store.add(P('clients'),{...r,source:'Импорт',createdAt:today(),tags:[],bonus:0}); i++; }
    closeModal(); toast(`Добавлено клиентов: ${i}${rows.length>i?', дублей пропущено: '+(rows.length-i):''}`); },
  login1:f=>{ const m=loginFind(f.phone); if(!m){ S.login={step:'phone',phone:f.phone}; toast('Номер не найден. Владелец подключается через AiBastau, сотрудников добавляет владелец.'); return; } S.login={step:'code',phone:f.phone,m}; render(); toast('Демо-код: 1234'); const c=$('#lcode'); if(c) c.focus(); },
  login2:f=>{ const L=S.login; if(String(f.code).trim()!=='1234'){ toast('Неверный код. В демо код 1234'); return; } S.role=L.m.role; S.pendingRole=L.m.role; S.login={step:'phone'}; go('b-'+L.m.tid+'-dash'); toast('Вы вошли: '+L.m.who); },
  appCert:f=>{ S.app.code=f.code; render(); },
};

/* ================= events ================= */
document.addEventListener('click',e=>{ if(S.menu&&!e.target.closest('.menu,[data-act="menu"]')){ S.menu=false; render(); } const el=e.target.closest('[data-act]'); if(!el) return; if(el.dataset.act==='ovClose'){ if(e.target===el) closeModal(); return; } const a=ACT[el.dataset.act]; if(!a) return; if(rentLocked()&&WRITE_ACT.has(el.dataset.act)){ e.preventDefault(); toast(LOCKMSG); return; } if(el.tagName==='INPUT'){ a(el.dataset,el,e); return; } if(el.tagName==='LABEL') return; e.preventDefault(); if(S.readonly&&!/^(nav|close|ovClose|day|open|app|wiz|aiAsk)/.test(el.dataset.act)&&!/^(openAppt|openClient)$/.test(el.dataset.act)){} a(el.dataset,el,e); });
document.addEventListener('submit',async e=>{ const el=e.target; const k=el.dataset.form; if(!FORMS[k]) return; e.preventDefault(); if(rentLocked()&&!['ai','certFind'].includes(k)){ toast(LOCKMSG); return; } const fd=new FormData(el); const f={}; for(const [x,v] of fd.entries()) f[x]=typeof v==='string'?v.trim():v; const b=el.querySelector('button.pri,button:not([type=button])'); if(b) b.disabled=true; try{ await FORMS[k](f,el); }catch(er){ console.warn(er); } if(b&&b.isConnected) b.disabled=false; });
document.addEventListener('input',e=>{ const id=e.target.id;
  if(id==='gq'){ S.gq=e.target.value; const b=$('#gqr'); if(b){ const q=S.gq.trim(); b.hidden=!q; b.innerHTML=q?gqHtml(q):''; } return; }
  if(id==='nwq'&&S.nw){ S.nw.q=e.target.value; const l=$('#nwList'); if(l) l.innerHTML=nwList(); return; }
  if(id==='nwNote'&&S.nw){ S.nw.note=e.target.value; return; }
  if(e.target.id==='impText'){ const r=parseImport(e.target.value); const pv=$('#impPrev'); if(pv) pv.textContent=r.length?`Распознано клиентов: ${r.length}. Первый: ${r[0].name}, ${r[0].phone}`:'Пока не распознано ни одной строки'; return; } if(e.target.id==='cq'){ S.q=e.target.value; render(); } else if(e.target.id==='kq'){ S.catQ=e.target.value; render(); } });
document.addEventListener('change',e=>{ const t=e.target;
  if(t.dataset&&t.dataset.logo&&t.files&&t.files[0]){ if(rentLocked()){ toast(LOCKMSG); return; } const id=t.dataset.logo; const f=t.files[0]; const img=new Image(); const url=URL.createObjectURL(f);
    img.onload=async()=>{ URL.revokeObjectURL(url); const k=Math.min(1,160/Math.max(img.width,img.height)); const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(img.width*k)); c.height=Math.max(1,Math.round(img.height*k)); c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      let u=c.toDataURL('image/webp',.88); if(!u.startsWith('data:image/webp')) u=c.toDataURL('image/png'); try{ await Store.update('tenants/'+id,{logo:u}); toast('Логотип сохранён'); }catch(er){} };
    img.onerror=()=>{ URL.revokeObjectURL(url); toast('Не удалось прочитать картинку'); }; img.src=url; return; }
  if(t.id==='lang'){ S.lang=t.value; try{localStorage.setItem('aib-lang',t.value);}catch(x){} render(); }
  else if(t.id==='role'){ S.role=t.value; S.menu=false; if(!allowed(S.page)) go('b-'+S.tid+'-dash'); else render(); }
  else if(t.id==='tsel'){ go(S.view==='client'?'c-'+t.value:'b-'+t.value+'-'+(has(S.page)||S.page==='settings'?S.page:'dash')); }
  else if(t.id==='caldate'&&t.value){ S.date=t.value; render(); }
  else if(t.id==='wizDisc'&&S.wiz){ S.wiz.discount=num(t.value); render(); }
  else if(t.id==='period'){ S.period=t.value; render(); }
  else if(t.id==='segsel'){ S.app.seg=t.value; render(); }
  else if(t.id==='apClient'){ const n=$('#newCl'); if(n) n.hidden=!!t.value; }
  else if(t.id==='apSvc'){ const s=byId(S.d.services,t.value); if(s){ $('#apDur').value=s.dur||30; $('#apPrice').value=s.price; } }
});
document.addEventListener('keydown',e=>{ const tg=e.target, typing=/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName)||tg.isContentEditable;
  if(e.key==='Escape'){ if(S.menu){ S.menu=false; render(); return; } const g=$('#gqr'); if(g&&!g.hidden){ g.hidden=true; return; } closeModal(); return; }
  if(e.key==='/'&&!typing&&!$('#modal').innerHTML){ const g=$('#gq'); if(g){ e.preventDefault(); g.focus(); } return; }
  if(e.key==='Enter'&&tg.id==='gq'){ e.preventDefault(); const b=$('#gqr button'); if(b) b.click(); return; }
  if(e.key==='Enter'&&tg.id==='nwq'){ e.preventDefault(); const b=$('#nwList .pick button'); if(b&&!$('#nwName')) b.click(); else if(b&&$('#nwList .pick button:only-child')) b.click(); else { const n=$('#nwName'); if(n&&!n.value) n.focus(); else if(n) ACT.nwNew(); } return; }
  if(e.key==='Enter'&&(tg.id==='nwName'||tg.id==='nwPhone')){ e.preventDefault(); ACT.nwNew(); }
});
document.addEventListener('focusout',e=>{ if(e.target.id==='gq') setTimeout(()=>{ const b=$('#gqr'); if(b&&!b.contains(document.activeElement)) b.hidden=true; },180); });
window.addEventListener('hashchange',route);
let dropEl=null; const clearDrop=()=>{ if(dropEl){ dropEl.classList.remove('dropTo'); dropEl=null; } };
document.addEventListener('dragstart',e=>{ const el=e.target.closest&&e.target.closest('.ap[data-drag]'); if(!el) return; if(rentLocked()){ e.preventDefault(); toast(LOCKMSG); return; } S.dragId=el.dataset.drag; e.dataTransfer.effectAllowed='move'; try{ e.dataTransfer.setData('text/plain',S.dragId); }catch(x){} setTimeout(()=>el.classList.add('dragging'),0); });
document.addEventListener('dragover',e=>{ if(!S.dragId) return; const sl=e.target.closest&&e.target.closest('.cal .slot'); if(!sl) return; e.preventDefault(); e.dataTransfer.dropEffect='move'; if(dropEl!==sl){ clearDrop(); dropEl=sl; sl.classList.add('dropTo'); } });
document.addEventListener('dragend',()=>{ S.dragId=null; clearDrop(); document.querySelectorAll('.ap.dragging').forEach(x=>x.classList.remove('dragging')); });
document.addEventListener('drop',async e=>{ const id=S.dragId; const sl=e.target.closest&&e.target.closest('.cal .slot'); if(!id||!sl) return; e.preventDefault(); S.dragId=null; clearDrop();
  const a=byId(S.d.appts,id); if(!a) return; const st=sl.dataset.staff, tm=sl.dataset.time; if(a.staffId===st&&a.time===tm) return;
  const s0=toMin(tm), s1=s0+(num(a.dur)||30); const h=tenant().hours||{to:21}; if(s1>h.to*60){ toast('Запись не помещается до конца рабочего дня'); render(); return; }
  const clash=S.d.appts.find(x=>x.id!==id&&x.staffId===st&&x.date===a.date&&x.status!=='cancel'&&x.status!=='noshow'&&s0<toMin(x.time)+(num(x.dur)||30)&&s1>toMin(x.time));
  if(clash){ toast(`Это время занято: ${clash.time} ${cName(clash.clientId)}`); render(); return; }
  await Store.update(P('appts')+'/'+id,{staffId:st,time:tm}); toast(`Перенесено на ${tm}, ${sName(st)}`); });
function afterRender(){
  const gq=$('#gq'); if(gq&&S.gq&&document.activeElement===gq){ const b=$('#gqr'); if(b){ b.hidden=false; b.innerHTML=gqHtml(S.gq.trim()); } }
  const kq=$('#kqr'); if(kq&&!kq.dataset.on){ kq.dataset.on=1; if(window.QRCode&&tenant()&&kaspiOk(tenant().kaspiLink)) new QRCode(kq,{text:tenant().kaspiLink,width:170,height:170}); else kq.remove(); }
  for(const id of ['tgqr','tgbq']){ const el=$('#'+id); if(el&&!el.dataset.on){ el.dataset.on=1; if(window.QRCode) new QRCode(el,{text:el.dataset.url,width:150,height:150}); else el.remove(); } }
  const oq=$('#olqr'); if(oq&&!oq.dataset.on){ oq.dataset.on=1; if(window.QRCode) new QRCode(oq,{text:bookLink(S.tid),width:140,height:140}); else oq.remove(); }
  const q=$('#wqr'); if(q&&!window.QRCode) q.remove(); if(q&&window.QRCode){ try{ new QRCode(q,{text:q.dataset.code,width:84,height:84,colorDark:'#101418',colorLight:'#ffffff'}); }catch(e){} }
  const cv=$('#sig'); if(cv&&!cv.dataset.on){ cv.dataset.on=1; const x=cv.getContext('2d'); x.lineWidth=3.2; x.lineCap='round'; x.lineJoin='round'; x.strokeStyle='#101418';
    if(S.app.sig){ const im=new Image(); im.onload=()=>x.drawImage(im,0,0); im.src=S.app.sig; }
    let dn=false; const pt=e=>{ const r=cv.getBoundingClientRect(); return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]; };
    cv.addEventListener('pointerdown',e=>{ dn=true; cv.setPointerCapture(e.pointerId); const [a,b]=pt(e); x.beginPath(); x.moveTo(a,b); x.lineTo(a+.1,b+.1); x.stroke(); });
    cv.addEventListener('pointermove',e=>{ if(!dn) return; const [a,b]=pt(e); x.lineTo(a,b); x.stroke(); });
    const up=()=>{ if(!dn) return; dn=false; S.app.sig=cv.toDataURL('image/png'); }; cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up); }
}

/* ================= boot ================= */
if(!window.AIB_CFG){
render();
Store.init().then(()=>{
  Store.sub('billing',rows=>{ S.billing=rows; schedule(); });
  Store.sub('leads',rows=>{ S.leads=rows; schedule(); });
  Store.sub('tenants',(rows,fromCache)=>{ S.tenants=rows; if(!fromCache||rows.length) S.tenantsLoaded=true; if(S.view!=='admin'&&S.tenantsLoaded&&!tenant()) { S.view='admin'; S.page='businesses'; } schedule(); });
  setTimeout(()=>{ if(!S.tenantsLoaded){ S.tenantsLoaded=true; render(); } },10000);
  route();
});
}
/*PROD*/
}
