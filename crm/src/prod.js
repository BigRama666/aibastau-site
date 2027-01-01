/* ================= БОЕВАЯ ВЕРСИЯ: Supabase ================= */
if(window.AIB_CFG){
const CFG = window.AIB_CFG;
const sb = window.supabase.createClient(CFG.url, CFG.key, {auth:{persistSession:true, autoRefreshToken:true, storageKey:'aib-auth'}});
window.__sb = sb;
const phoneEmail = p=>{ let d=phoneDigits(p); if(d.length===11&&d[0]==='8') d='7'+d.slice(1); if(d.length===10) d='7'+d; return d.length===11?d+'@u.aibastau.kz':null; };
const fnCall = async (name, body)=>{
  const {data:{session}} = await sb.auth.getSession();
  const r = await fetch(CFG.url+'/functions/v1/'+name, {method:'POST', headers:{'Content-Type':'application/json', apikey:CFG.key, Authorization:'Bearer '+(session?session.access_token:CFG.key)}, body:JSON.stringify(body)});
  let j={}; try{ j=await r.json(); }catch(e){}
  if(!r.ok||j.error) throw new Error(j.error||('Ошибка '+r.status)); return j; };

/* ---- поля панели <-> колонки базы; всё прочее уходит в extra ---- */
const SPEC = {
  tenants:{top:1, c:{name:'name!',niche:'niche!',plan:'plan!',setup:'setup!',status:'status!',modules:'modules:j!',discount:'discount:i!',customPrice:'custom_price:i',setupCustom:'setup_custom:i',paidUntil:'paid_until:d',tz:'tz!',city:'city',phone:'phone',owner:'owner_name',color:'color',logo:'logo',hours:'hours:j!',deposit:'deposit:j',loyaltyPct:'loyalty_pct:i',createdAt:'created_on:d!'}},
  billing:{top:1, c:{tid:'tenant_id!',amount:'amount:i!',date:'date:d!',months:'months:i!',note:'note'}},
  leads:{top:1, c:{name:'name!',niche:'niche',contact:'contact',phone:'phone',city:'city',source:'source',stage:'stage!',next:'next_step',nextDate:'next_date:d',note:'note',tid:'tenant_id',createdAt:'created_on:d!'}},
  staff:{c:{name:'name!',role:'role',phone:'phone',percent:'percent:i',color:'color',active:'active:b',svcs:'svcs:a',days:'days:ai',from:'work_from:i',to:'work_to:i'}},
  services:{c:{cat:'cat',name:'name!',price:'price:i',dur:'dur:i',repeat:'repeat_days:i',materials:'materials:j',active:'active:b'}},
  clients:{c:{name:'name!',phone:'phone',birthday:'birthday:d',source:'source',tags:'tags:a',bonus:'bonus:i',note:'note',med:'med:j',createdAt:'created_on:d!',anketaToken:'anketa_token:ro'}},
  appts:{c:{date:'date:d!',time:'time!',dur:'dur:i!',staffId:'staff_id',clientId:'client_id',serviceId:'service_id',price:'price:i',deposit:'deposit:i',status:'status!',source:'source',note:'note'}},
  payments:{c:{date:'date:d!',amount:'amount:i!',method:'method',type:'type!',apptId:'appt_id',clientId:'client_id',staffId:'staff_id',serviceId:'service_id',note:'note'}},
  stock:{c:{name:'name!',unit:'unit',qty:'qty:n',min:'min_qty:n',cost:'cost:i'}},
  certs:{c:{code:'code!',nominal:'nominal:i',balance:'balance:i',buyer:'buyer',recipient:'recipient',expires:'expires:d',status:'status',createdAt:'created_on:d!'}},
  subs:{c:{clientId:'client_id',name:'name',visits:'visits:i',left:'visits_left:i',price:'price:i',expires:'expires:d'}},
  reviews:{c:{clientName:'client_name',rating:'rating:i',text:'body',date:'date:d',staffId:'staff_id'}},
  deals:{c:{title:'title',clientName:'client_name',phone:'phone',amount:'amount:i',stage:'stage',source:'source',createdAt:'created_on:d!'}},
  campaigns:{c:{name:'name',seg:'seg',text:'body',count:'count:i',date:'date:d'}},
  branches:{c:{name:'name',address:'address'}},
};
for(const s of Object.values(SPEC)){ s.cols={}; s.rev={}; for(const [k,v] of Object.entries(s.c)){ const m=v.match(/^([a-z_]+)(?::([a-z]+))?(!)?$/); s.cols[k]={c:m[1],t:m[2]||'',nn:!!m[3]}; s.rev[m[1]]=k; } }
const numOrNull = v=>{ if(v===null||v===undefined||v==='') return null; const n=Number(String(v).replace(/\s/g,'').replace(',','.')); return Number.isFinite(n)?n:null; };
function conv(t,v){
  if(v===undefined) return undefined;
  switch(t){
    case 'ro': return undefined;
    case 'i': { const n=numOrNull(v); return n===null?null:Math.round(n); }
    case 'n': return numOrNull(v);
    case 'd': { if(!v) return null; const s=String(v).slice(0,10); return /^\d{4}-\d{2}-\d{2}$/.test(s)?s:null; }
    case 'b': return v===null?null:!!v;
    case 'j': return v===null?null:v;
    case 'a': return Array.isArray(v)?v.map(String):null;
    case 'ai': return Array.isArray(v)?v.map(Number).filter(Number.isFinite):null;
    default: return v===null?null:(typeof v==='object'?JSON.stringify(v):String(v));
  }
}
function toRow(coll,obj){ const sp=SPEC[coll]; const row={}, extra={};
  for(const [k,v] of Object.entries(obj||{})){ if(k==='id') continue; const c=sp.cols[k];
    if(c){ const x=conv(c.t,v); if(x===undefined) continue; if(x===null&&c.nn) continue; row[c.c]=x; } else if(v!==undefined) extra[k]=v; }
  row.extra=extra; return row; }
function fromRow(coll,r){ const sp=SPEC[coll]; const o={id:r.id};
  for(const [col,v] of Object.entries(r)){ if(col==='id'||col==='extra') continue; const k=sp.rev[col]; if(k&&v!==null&&v!==undefined) o[k]=v; }
  if(r.extra&&typeof r.extra==='object') for(const [k,v] of Object.entries(r.extra)) if(!(k in o)) o[k]=v;
  return o; }
const pathColl = c=>{ const p=c.split('/'); return p[0]==='t'?{coll:p[2],tid:p[1]}:{coll:p[0],tid:null}; };
const pathDoc = path=>{ const p=path.split('/'); return p[0]==='t'?{coll:p[2],tid:p[1],id:p[3]}:{coll:p[0],tid:null,id:p[1]}; };

Object.assign(Store,{
  mode:'loading', subsS:{},
  async init(){ this.mode='db'; },
  list(st){ return [...st.rows.values()]; },
  emitS(st){ const l=this.list(st); st.cbs.forEach(cb=>{ try{ cb(l,false); }catch(e){ console.error(e); } }); },
  sub(c,cb){
    if(!SPEC[pathColl(c).coll]){ cb([],false); return ()=>{}; }
    let st=this.subsS[c]; if(!st){ st=this.subsS[c]={rows:new Map(),cbs:new Set(),loaded:false,ch:null}; this.load(c,st); }
    st.cbs.add(cb); if(st.loaded) cb(this.list(st),false);
    return ()=>{ st.cbs.delete(cb); if(!st.cbs.size){ if(st.ch) sb.removeChannel(st.ch); clearTimeout(st.retryT); delete this.subsS[c]; } };
  },
  async fetchAll(coll,tid){ const out=[]; for(let from=0;;from+=1000){ let q=sb.from(coll).select('*').range(from,from+999); if(tid) q=q.eq('tenant_id',tid); const {data,error}=await q; if(error) throw error; out.push(...data); if(data.length<1000) break; } return out; },
  async load(c,st){
    const {coll,tid}=pathColl(c);
    try{ const rows=await this.fetchAll(coll,tid); if(this.subsS[c]!==st) return; st.rows=new Map(rows.map(r=>{ const o=fromRow(coll,r); return [o.id,o]; })); st.loaded=true; if(S.stale){ S.stale=false; schedule(); } this.emitS(st); }
    catch(e){ console.warn('load',c,e); if(this.subsS[c]!==st) return; if(!st.loaded){ st.loaded=true; this.emitS(st); } S.stale=true; schedule(); clearTimeout(st.retryT); st.retryT=setTimeout(()=>{ if(this.subsS[c]===st) this.load(c,st); },6000); }
    if(!st.ch&&this.subsS[c]===st){
      const opts={event:'*',schema:'public',table:coll}; if(tid) opts.filter='tenant_id=eq.'+tid; let first=true;
      st.ch=sb.channel('rt-'+c.replace(/\//g,'-')+'-'+Math.random().toString(36).slice(2,7)).on('postgres_changes',opts,p=>{
        if(p.eventType==='DELETE'){ const id=p.old&&p.old.id; if(id!=null&&st.rows.delete(id)) this.emitS(st); return; }
        const r=p.new; if(!r||(tid&&r.tenant_id!==tid)) return; const o=fromRow(coll,r); const prev=st.rows.get(o.id); st.rows.set(o.id,o); this.emitS(st);
        if(coll==='appts'&&tid) apptEvent(p.eventType,o,prev,tid);
        if(coll==='certs'&&tid) certEvent(p.eventType,o,prev,tid);
      }).subscribe(status=>{ if(status==='SUBSCRIBED'){ if(!first) this.load(c,st); first=false; } });
    }
  },
  each(coll,tid,fn){ for(const [c,st] of Object.entries(this.subsS)){ const p=pathColl(c); if(p.coll===coll&&(p.tid||null)===(tid||null)) fn(st); } },
  cached(coll,tid,id){ let o=null; this.each(coll,tid,st=>{ if(!o&&st.rows.has(id)) o=st.rows.get(id); }); return o; },
  applyLocal(coll,tid,o,del){ this.each(coll,tid,st=>{ if(del) st.rows.delete(o.id); else st.rows.set(o.id,o); this.emitS(st); }); },
  async set(path,data){ const {coll,tid,id}=pathDoc(path); if(!SPEC[coll]) return; const row=toRow(coll,data); row.id=id; if(tid) row.tenant_id=tid;
    const {data:res,error}=await sb.from(coll).upsert(row).select(); if(error){ err(error); return; } if(res&&res[0]) this.applyLocal(coll,tid,fromRow(coll,res[0])); },
  async setMany(ops,progress){ const groups=new Map();
    for(const o of ops){ const {coll,tid,id}=pathDoc(o.path); if(!SPEC[coll]) continue; const row=toRow(coll,o.data); row.id=id; if(tid) row.tenant_id=tid; if(!groups.has(coll)) groups.set(coll,[]); groups.get(coll).push(row); }
    let done=0; const total=ops.length;
    for(const [coll,rows] of groups){ for(let i=0;i<rows.length;i+=200){ const part=rows.slice(i,i+200);
      const {data:res,error}=await sb.from(coll).upsert(part,{defaultToNull:false}).select(); if(error){ err(error); throw error; }
      (res||[]).forEach(r=>this.applyLocal(coll,r.tenant_id||null,fromRow(coll,r))); done+=part.length; if(progress) progress(done,total); } } },
  async update(path,data){ const {coll,tid,id}=pathDoc(path); if(!SPEC[coll]) return; const cur=this.cached(coll,tid,id)||{};
    const cols=toRow(coll,data); cols.extra=toRow(coll,{...cur,...data}).extra;
    let q=sb.from(coll).update(cols).eq('id',id); if(tid) q=q.eq('tenant_id',tid);
    const {data:res,error}=await q.select(); if(error){ err(error); return; }
    if(res&&res[0]) this.applyLocal(coll,tid,fromRow(coll,res[0])); else err({code:'42501',message:'no rows'}); },
  async del(path){ const {coll,tid,id}=pathDoc(path); if(!SPEC[coll]) return; let q=sb.from(coll).delete().eq('id',id); if(tid) q=q.eq('tenant_id',tid);
    const {error}=await q; if(error){ err(error); return; } this.applyLocal(coll,tid,{id},true); },
});
// после ошибки не показываем «Сохранено» от того же действия
const _toast = toast; let errAt=0;
toast = function(m){ if(Date.now()-errAt<2500&&!toast.force) return; _toast(m); };
const toastErr = m=>{ errAt=0; _toast(m); errAt=Date.now(); };
err = function(e){ console.warn(e); const c=e&&e.code, m=String(e&&e.message||''); const toast=toastErr;
  if(c==='23P01') toast('Это время у мастера уже занято. Выберите другое время или мастера');
  else if(c==='42501'||/row-level security/i.test(m)) toast(rentLocked()?LOCKMSG:'Нет прав на это действие');
  else if(c==='P0001') toast(m);
  else if(/Failed to fetch|NetworkError|network/i.test(m)) { S.stale=true; toast('Нет связи с сервером. Проверьте интернет'); schedule(); }
  else toast('Не сохранилось: '+m.slice(0,140)); };

/* ---- кто вошёл ---- */
S.me=null; S.members={};
async function loadMe(){
  const {data:{session}}=await sb.auth.getSession(); if(!session){ S.me=null; return; }
  const uid=session.user.id;
  const [a,m]=await Promise.all([sb.from('platform_admins').select('user_id').eq('user_id',uid), sb.from('members').select('*').eq('user_id',uid)]);
  if(a.error&&m.error){ S.me=null; return; }
  S.me={uid, phone:String(session.user.email||'').split('@')[0], admin:!!(a.data&&a.data.length), members:m.data||[]};
}
const roleFor = tid=>{ if(!S.me) return null; const m=S.me.members.find(x=>x.tenant_id===tid); if(m) return m.role==='master'?'m:'+(m.staff_id||'none'):m.role; return S.me.admin?'owner':null; };
const homeHash = ()=>!S.me?'login':S.me.admin?'p-overview':S.me.members[0]?'b-'+S.me.members[0].tenant_id+'-dash':'login';
const ROLE_RU = {owner:'владелец',admin:'администратор',master:'мастер'};
function startData(){ if(S.dataOn) return; S.dataOn=true;
  S.unTop=[Store.sub('tenants',rows=>{ if(S.pub) return; S.tenants=rows; S.tenantsLoaded=true; schedule(); }), Store.sub('billing',rows=>{ S.billing=rows; schedule(); })];
  if(S.me.admin) S.unTop.push(Store.sub('leads',rows=>{ S.leads=rows; schedule(); }));
}
function stopData(){ (S.unTop||[]).forEach(u=>u()); S.unTop=[]; S.dataOn=false; S.unsubs.forEach(u=>u()); S.unsubs=[]; S.tid=null; S.tenants=[]; S.tenantsLoaded=false; }

/* ---- маршруты ---- */
const isPublic = h=>/^(c-[a-z0-9-]+|f-[0-9a-f-]{36}|g-[0-9a-f-]{36}|k)$/.test(h);
const _route = route; window.removeEventListener('hashchange',_route);
const _openTenant = openTenant;
openTenant = function(id){ if(S.pub){ S.pub=false; S.tid=null; S.tenants=[]; } S.pendingRole=roleFor(id)||'owner'; _openTenant(id); S.role=roleFor(id)||'owner'; };
route = function(){
  const h=location.hash.slice(1);
  if(isPublic(h)) return routePublic(h);
  document.body.classList.remove('pub'); S.pubErr=null;
  if(!S.me&&h===''&&isStandalone()){ let pub=null; try{ pub=localStorage.getItem('aib_pub'); }catch(e){} if(pub){ location.replace('#c-'+pub); return; } }
  if(!S.me){ if(S.pub){ S.pub=false; S.tid=null; S.tenants=[]; } S.view='login'; if(!S.login||S.login.step==='nomember') S.login={step:'phone'}; closeModal(); render(); return; }
  if(S.pub){ S.pub=false; S.tid=null; S.tenants=[]; S.tenantsLoaded=false; startData(); Store.each('tenants',null,st=>{ S.tenants=Store.list(st); S.tenantsLoaded=st.loaded; }); }
  if(h==='login'||h===''){ location.replace('#'+homeHash()); if(h==='') _route(); return; }
  if(!S.me.admin){ const m=h.match(/^b-([a-z0-9]+)-([a-z0-9]+)$/); const mine=S.me.members.map(x=>x.tenant_id);
    if(!m||!mine.includes(m[1])){ if(mine[0]){ location.replace('#b-'+mine[0]+'-dash'); return; } S.view='login'; S.login={step:'nomember'}; render(); return; } }
  _route();
};
window.addEventListener('hashchange',()=>route());

async function routePublic(h){
  document.body.classList.add('pub'); closeModal(); S.pubErr=null; let m;
  S.unsubs.forEach(u=>u()); S.unsubs=[]; S.pub=true;
  if((m=h.match(/^c-([a-z0-9-]+)$/))){ try{ localStorage.setItem('aib_pub',m[1]); }catch(e){} S.view='client'; if(!(S.app&&S.app.tid===m[1]&&S.app.step==='done')) S.app={step:'home',tid:m[1]}; await openPublic(m[1]); }
  else if((m=h.match(/^f-([0-9a-f-]{36})$/))){ S.view='client';
    const {data,error}=await sb.rpc('anketa_get',{token:m[1]});
    if(error||!data){ S.tenants=[]; S.tid=null; S.pubErr='Ссылка на анкету устарела. Попросите салон прислать новую.'; }
    else { S.tid=data.tenant.id; S.tenants=[data.tenant]; S.tenantsLoaded=true; TCOLL.forEach(c=>S.d[c]=[]);
      S.d.clients=[{id:'me',name:data.client.name,med:data.signed?{signedAt:data.signedAt||today()}:null}]; S.app={step:'anketa',cid:'me',token:m[1],tid:data.tenant.id}; addTok(data.tenant.id,m[1]); } }
  else if((m=h.match(/^g-([0-9a-f-]{36})$/))){ S.view='client';
    const {data,error}=await sb.rpc('gift_get',{token:m[1]});
    if(error||!data){ S.tenants=[]; S.tid=null; S.pubErr=error?'Нет связи с сервером. Обновите страницу.':'Сертификат не найден. Проверьте ссылку или спросите того, кто его подарил.'; }
    else { S.tid=data.tenant.id; S.tenants=[data.tenant]; S.tenantsLoaded=true; TCOLL.forEach(c=>S.d[c]=[]);
      S.app={step:'giftView',tid:data.tenant.id,gift:{...data.cert,token:m[1]}}; addGiftTok(data.tenant.id,m[1]); } }
  else { S.view='catalog'; S.tid=null; const {data}=await sb.rpc('public_catalog'); S.tenants=data||[]; S.tenantsLoaded=true; }
  window.scrollTo(0,0); render();
}
async function openPublic(tid){
  S.tid=tid; TCOLL.forEach(c=>S.d[c]=[]);
  let {data,error}=await sb.rpc('public_tenant',{t:tid});
  if(!error&&!data){ const r=await sb.rpc('tenant_by_slug',{s:tid}); if(r.data){ S.tid=tid=r.data; ({data,error}=await sb.rpc('public_tenant',{t:tid})); } }
  if(error||!data){ S.tenants=[]; S.pubErr=error?'Нет связи с сервером. Обновите страницу.':'Онлайн-запись для этого бизнеса сейчас недоступна.'; return; }
  S.tenants=[data.tenant]; S.tenantsLoaded=true; S.d.services=data.services||[]; S.d.staff=data.staff||[]; S.d.reviews=data.reviews||[];
  await loadBusy();
}
async function loadBusy(){ if(!S.tid) return; const {data}=await sb.rpc('public_busy',{t:S.tid,d1:today(),d2:addDays(today(),14)}); S.d.appts=(data||[]).map((a,i)=>({id:'b'+i,status:'booked',...a})); }

/* ---- отрисовка ---- */
const _render = render;
render = function(){
  if(S.pub&&S.pubErr){ $('#app').innerHTML=`<main class="pubMsg"><div class="card">${LOGO()}<h2>${esc(S.pubErr)}</h2><p class="mut"><a href="#k">Все бизнесы AiBastau</a></p></div></main>`; return; }
  _render();
  if(S.pub&&S.me&&!document.getElementById('backPanel')){ const b=document.createElement('a'); b.id='backPanel'; b.href='#'+(S.tid&&roleFor(S.tid)?'b-'+S.tid+'-dash':homeHash()); b.textContent='← В панель'; document.body.querySelector('#app').prepend(b); }
};
const _clientView = clientView;
clientView = function(){ const h=_clientView(); return getToks(S.tid).length?h.replace('data-act="appStep" data-s="mine"','data-act="appMy"'):h.replace(/<button class="opt" data-act="appStep" data-s="mine">[\s\S]*?<\/button>/,''); };
topBar = function(){
  if(S.pub) return '';
  const lang=`<select id="lang" aria-label="Язык"><option value="ru" ${S.lang==='ru'?'selected':''}>RU</option><option value="kk" ${S.lang==='kk'?'selected':''}>KZ</option><option value="en" ${S.lang==='en'?'selected':''}>EN</option></select>`;
  if(!S.me) return `<div class="top"><div class="logo">${LOGO()}</div><span class="grow"></span>${lang}</div>`;
  const mine=S.me.admin?S.tenants:S.tenants.filter(t=>roleFor(t.id)); const ts=mine.slice().sort((a,b)=>String(a.name).localeCompare(b.name));
  const cur=S.tid&&ts.some(t=>t.id===S.tid)?S.tid:(ts[0]&&ts[0].id)||'';
  const st=S.stale?`<span class="badge warn">Нет связи с сервером</span>`:`<span class="dotOk" title="Сервер на связи" role="img" aria-label="Сервер на связи"></span>`;
  const m=S.tid&&S.me.members.find(x=>x.tenant_id===S.tid); const who=S.me.admin&&!m?'AiBastau':ROLE_RU[(m||{}).role]||'';
  return `<div class="top"><div class="logo">${LOGO()}</div>
  <div class="seg" role="tablist">
    ${S.me.admin?`<button class="${S.view==='admin'?'on':''}" data-act="nav" data-h="p-overview">${T('platform')}</button>`:''}
    <button class="${S.view==='biz'?'on':''}" ${cur?`data-act="nav" data-h="b-${esc(cur)}-dash"`:'data-act="needBiz"'}>${T('biz')}</button>
    <button ${cur?`data-act="nav" data-h="c-${esc(cur)}"`:'data-act="needBiz"'}>${T('app')}</button>
  </div>
  ${S.view==='biz'&&ts.length>1?`<select id="tsel" aria-label="Бизнес">${ts.map(t=>`<option value="${esc(t.id)}" ${t.id===S.tid?'selected':''}>${esc(t.name)}</option>`).join('')}</select>`:''}
  <span class="grow"></span>${st}<span class="who sm"><b>+${esc(S.me.phone)}</b>${who?` · ${esc(who)}`:''}</span>${S.view==='biz'&&S.tid?`<button class="topBtn bell" data-act="bell" aria-label="Уведомления">🔔${S.unread?`<b>${S.unread}</b>`:''}</button>`:''}<button class="topBtn" data-act="help">Помощь</button>${installHtml('top')}<button class="topBtn" data-act="logout">Выйти</button>${lang}</div>`;
};

/* ---- верхняя панель и меню профиля в боевой версии ---- */
roleLabel = function(){ if(!S.me) return ''; const m=S.tid&&S.me.members.find(x=>x.tenant_id===S.tid); if(S.view==='admin'||(S.me.admin&&!m)) return 'Команда AiBastau'; return ({owner:'Владелец',admin:'Администратор',master:'Мастер'})[(m||{}).role]||''; };
meInitials = function(){ if(!S.me) return '•'; const m=S.tid&&S.me.members.find(x=>x.tenant_id===S.tid), st=m&&m.staff_id&&byId(S.d.staff,m.staff_id);
  return m&&m.name?inits(m.name):st?inits(st.name):S.me.admin?'AB':(String(roleLabel()||'•')[0]||'•').toUpperCase(); };
const mePhone = ()=>{ const d=String(S.me&&S.me.phone||''); return /^\d{11}$/.test(d)?d.replace(/^(\d)(\d{3})(\d{3})(\d{2})(\d{2})$/,'+$1 $2 $3 $4 $5'):'+'+d; };
barStatus = function(){ return S.stale?`<span class="badge warn">Нет связи с сервером</span>`:''; };
barTools = function(){ return S.view==='biz'&&S.tid?`<button class="iconBtn" data-act="bell" aria-label="Уведомления${S.unread?': '+S.unread+' новых':''}">${ic('bell')}${S.unread?`<b>${S.unread}</b>`:''}</button>`:''; };
menuHtml = function(){ const t=tenant(); const mine=S.me.admin?S.tenants:S.tenants.filter(x=>roleFor(x.id)); const ts=mine.slice().sort((a,b)=>String(a.name).localeCompare(b.name)); const cur=S.tid&&ts.some(x=>x.id===S.tid)?S.tid:(ts[0]&&ts[0].id)||'';
  return `<div class="menu" role="menu"><div class="mh"><b>${esc(mePhone())}</b><span>${esc(roleLabel())}${t&&S.view==='biz'?' · '+esc(t.name):''}</span></div>
  ${S.view==='biz'?tenantSelect(ts):''}
  <div class="ml">Открыть</div>${S.me.admin?`<a href="#p-overview" class="${S.view==='admin'?'on':''}">${ic('layers')}Кабинет AiBastau</a>`:''}
  ${cur?`<a href="#b-${esc(cur)}-dash" class="${S.view==='biz'?'on':''}">${ic('today')}Панель бизнеса</a><a href="#c-${esc(cur)}">${ic('eye')}Страница записи клиента</a>`:''}
  ${installHtml('menu')}<button class="mi" data-act="help">${ic('help')}Помощь и поддержка</button>
  <hr><div class="ml">Язык</div>${langSeg()}<div class="ml">Тема</div>${themeSeg()}<hr><button class="mi" data-act="logout">${ic('logout')}Выйти</button></div>`; };

/* ---- вход ---- */
loginView = function(){
  if(S.ready===undefined){ S.ready=null; sb.rpc('system_ready').then(r=>{ S.ready=r.data!==false; if(r.data===false&&(!S.login||S.login.step==='phone')){ S.login={step:'boot'}; render(); } }); }
  const L=S.login||{step:'phone'};
  const shell=inner=>`<div class="card loginCard">${inner}</div>`;
  if(L.step==='nomember') return shell(`<h1>Нет доступа к бизнесу</h1><p class="mut">Вы вошли, но этот номер ещё не добавлен ни в один бизнес. Попросите владельца добавить вас в разделе «Настройки», или напишите в AiBastau.</p><div class="row">${waSupport('Здравствуйте! Не могу войти в CRM AiBastau: мой номер не добавлен в бизнес.')}<button class="pri" data-act="logout">Выйти</button></div>`);
  if(L.step==='boot') return shell(`<h1>Первый запуск</h1><p class="mut" style="margin-top:-4px">${S.ready===false?'Система ещё пустая. ':''}Создайте главный вход AiBastau: ваше имя, номер, новый пароль и код первого запуска, который прислал Claude.</p>
    <form class="fm" data-form="boot1"><label>Ваше имя<input name="name" required autocomplete="name"></label><label>Номер телефона<input name="phone" inputmode="tel" autocomplete="tel" placeholder="+7 7__ ___ __ __" required></label>
    <label>Пароль, от 8 символов<input name="password" type="password" minlength="8" autocomplete="new-password" required></label><label>Код первого запуска<input name="code" inputmode="numeric" required></label><button class="pri">Создать вход</button></form>
    <button class="ghost sm" data-act="loginBack" style="margin-top:8px">← Обычный вход</button>`);
  return shell(`<h1>Вход для бизнеса</h1><p class="mut" style="margin-top:-4px">Владелец, администратор и мастера входят по своему номеру и паролю. Роль и доступы подставятся сами.</p>
    <form class="fm" data-form="login1"><label>Номер телефона<input name="phone" id="lphone" inputmode="tel" autocomplete="username" placeholder="+7 7__ ___ __ __" required value="${esc(L.phone||'')}"></label>
    <label>Пароль<input name="password" type="password" autocomplete="current-password" required></label><button class="pri">Войти</button></form>
    <p class="mut sm">Забыли пароль? Сотрудникам пароль меняет владелец в «Настройках», владельцам поможет AiBastau${supportWa()?`: <a href="https://wa.me/${supportWa()}?text=${encodeURIComponent('Здравствуйте! Забыл пароль от CRM AiBastau.')}" target="_blank" rel="noopener">написать в WhatsApp</a>`:''}. Вход по SMS-коду появится после подключения SMS-провайдера.</p>
    <button class="ghost sm" data-act="bootForm" style="padding:0;min-height:0;text-decoration:underline">Первый запуск системы</button>
    <p class="mut sm" style="margin-top:18px"><a href="offer.html" target="_blank" rel="noopener">Договор-оферта</a> · <a href="/privacy.html" target="_blank" rel="noopener">Политика конфиденциальности</a></p>`);
};
async function afterLogin(){ await loadMe(); if(!S.me){ toast('Не удалось войти, попробуйте ещё раз'); return; } stopData(); startData(); S.login={step:'phone'}; const h=homeHash(); if(location.hash==='#'+h) route(); else location.hash=h; }
FORMS.login1 = async f=>{ const email=phoneEmail(f.phone); if(!email){ toast('Проверьте номер телефона'); return; } S.login={step:'phone',phone:f.phone};
  const {error}=await sb.auth.signInWithPassword({email,password:f.password}); if(error){ toast(/fetch|network/i.test(error.message)?'Нет связи с сервером':(S.ready===false?'Входов ещё нет. Нажмите «Первый запуск системы» ниже':'Неверный номер или пароль')); return; } await afterLogin(); };
FORMS.boot1 = async f=>{ try{ await fnCall('users',{action:'bootstrap',name:f.name,phone:f.phone,password:f.password,code:String(f.code||'').replace(/\s/g,'')}); }catch(e){ toast(e.message); return; }
  const {error}=await sb.auth.signInWithPassword({email:phoneEmail(f.phone),password:f.password}); if(error){ toast(error.message); return; } S.ready=true; toast('Готово, вы главный администратор AiBastau'); await afterLogin(); };
ACT.bootForm = ()=>{ S.login={step:'boot'}; render(); };
ACT.loginBack = ()=>{ S.login={step:'phone'}; render(); };
ACT.logout = async ()=>{ try{ await sb.auth.signOut(); }catch(e){} S.me=null; stopData(); S.login={step:'phone'}; location.hash='login'; route(); };
sb.auth.onAuthStateChange((ev)=>{ if(ev==='SIGNED_OUT'&&S.me){ S.me=null; stopData(); route(); } });

/* ---- доступы сотрудников ---- */
async function loadMembers(tid){ const {data,error}=await sb.from('members').select('*').eq('tenant_id',tid).order('created_at'); S.members[tid]=error?[]:(data||[]); schedule(); }
function accessCard(t){
  if(!S.me) return ''; const canOwner=S.me.admin; const isOwner=roleFor(t.id)==='owner'||S.me.admin; if(!isOwner) return '';
  if(!S.members[t.id]){ S.members[t.id]='loading'; loadMembers(t.id); }
  const list=Array.isArray(S.members[t.id])?S.members[t.id]:[]; const staff=S.tid===t.id?S.d.staff:[];
  const rows=list.map(m=>`<tr><td><b>${esc(m.name||'Без имени')}</b><div class="mut sm">+${esc(phoneDigits(m.phone)||'')}</div></td><td>${esc(ROLE_RU[m.role]||m.role)}${m.staff_id?`<div class="mut sm">${esc((staff.find(s=>s.id===m.staff_id)||{}).name||'')}</div>`:''}</td>
    <td class="nowrap">${m.role!=='owner'||canOwner?`<button class="sm" data-act="memReset" data-u="${esc(m.user_id)}" data-t="${esc(t.id)}">Новый пароль</button> ${m.user_id!==S.me.uid?`<button class="sm ghost" data-act="memDel" data-u="${esc(m.user_id)}" data-t="${esc(t.id)}">Убрать</button>`:''}`:''}</td></tr>`).join('');
  return `<div class="card" style="margin-top:14px;max-width:760px"><h2>Входы в панель</h2><p class="mut sm" style="margin-top:-4px">Каждый входит по своему номеру и паролю. Мастер видит только свой график, администратор всё, кроме оплаты аренды.</p>
  ${S.members[t.id]==='loading'?'<p class="mut">Загружаю…</p>':list.length?`<table class="tbl"><tbody>${rows}</tbody></table>`:'<p class="mut">Пока никого нет.</p>'}
  <form class="fm" data-form="memAdd" data-t="${esc(t.id)}" style="margin-top:10px"><div class="two"><label>Роль<select name="role" id="memRole">${canOwner?'<option value="owner">Владелец</option>':''}<option value="admin">Администратор</option><option value="master" selected>Мастер</option></select></label>
  <label>Сотрудник (для мастера)<select name="staff_id"><option value="">—</option>${staff.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label></div>
  <div class="two"><label>Имя<input name="name" required></label><label>Номер телефона<input name="phone" inputmode="tel" required placeholder="+7 7__ ___ __ __"></label></div>
  <label>Временный пароль, от 8 символов<input name="password" minlength="8" autocomplete="new-password" placeholder="если номер уже входит в AiBastau, оставьте пустым"></label><button class="pri">Дать доступ</button></form></div>`;
}
function passwordCard(){ return `<form class="card fm" data-form="myPass" style="margin-top:14px;max-width:640px"><h2>Мой пароль</h2><label>Новый пароль, от 8 символов<input name="password" type="password" minlength="8" autocomplete="new-password" required></label><button>Сменить пароль</button></form>`; }
FORMS.memAdd = async (f,el)=>{ const tid=el.dataset.t; if(f.role==='master'&&!f.staff_id){ toast('Для мастера выберите сотрудника'); return; }
  try{ const r=await fnCall('users',{action:'create',tenant_id:tid,role:f.role,staff_id:f.staff_id||null,name:f.name,phone:f.phone,password:f.password}); toast(r.existed?'Доступ добавлен, вход по прежнему паролю':'Доступ создан. Передайте номер и пароль сотруднику'); el.reset(); loadMembers(tid); }catch(e){ toast(e.message); } };
ACT.memReset = d=>{ modal(mh('Новый пароль')+`<form class="fm" data-form="memPass" data-u="${esc(d.u)}" data-t="${esc(d.t)}"><label>Новый пароль, от 8 символов<input name="password" minlength="8" required autocomplete="new-password"></label><button class="pri">Сохранить</button></form>`); };
FORMS.memPass = async (f,el)=>{ try{ await fnCall('users',{action:'reset',tenant_id:el.dataset.t,user_id:el.dataset.u,password:f.password}); closeModal(); toast('Пароль изменён'); }catch(e){ toast(e.message); } };
ACT.memDel = d=>confirmBox('Убрать доступ этого сотрудника? Он больше не сможет войти в этот бизнес.',async()=>{ try{ await fnCall('users',{action:'remove',tenant_id:d.t,user_id:d.u}); }catch(e){ toast(e.message); throw e; } loadMembers(d.t); });
FORMS.myPass = async (f,el)=>{ const {error}=await sb.auth.updateUser({password:f.password}); if(error){ toast(error.message); return; } el.reset(); toast('Пароль изменён'); };
const _bSettings = bSettings; bSettings = function(){ return _bSettings()+accessCard(tenant())+passwordCard()+dataCard()+auditCard(); };
const _pEdit = pEditTenant; pEditTenant = function(id){ const t=S.tenants.find(x=>x.id===id); return _pEdit(id)+(t?accessCard(t):''); };

/* ---- уведомления: новая онлайн-запись, запись от ИИ, отмена клиентом ---- */
S.events=[]; S.unread=0;
let audioCtx=null;
function beep(){ try{ audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)(); const t0=audioCtx.currentTime;
  [0,0.18].forEach((d,i)=>{ const o=audioCtx.createOscillator(), g=audioCtx.createGain(); o.frequency.value=i?1175:880; g.gain.setValueAtTime(0.0001,t0+d); g.gain.exponentialRampToValueAtTime(0.18,t0+d+0.02); g.gain.exponentialRampToValueAtTime(0.0001,t0+d+0.16); o.connect(g); g.connect(audioCtx.destination); o.start(t0+d); o.stop(t0+d+0.17); }); }catch(e){} }
const baseTitle=document.title;
function setTitle(){ document.title=(S.unread?`(${S.unread}) `:'')+baseTitle; }
function pushEvent(ev){ S.events.unshift({...ev,at:new Date()}); S.events=S.events.slice(0,30); S.unread++; setTitle(); beep(); toast(ev.t);
  if('Notification' in window&&Notification.permission==='granted'&&document.hidden){ try{ new Notification('AiBastau CRM',{body:ev.t,icon:'icon-192.png',tag:'aib-'+ev.id}); }catch(e){} }
  schedule(); }
function apptEvent(type,o,prev,tid){ if(tid!==S.tid) return;
  const who=()=>cName(o.clientId)||'клиент'; const when=`${dt(o.date)} в ${o.time}`;
  if(type==='INSERT'&&(o.source==='online'||o.source==='ai')) setTimeout(()=>pushEvent({id:o.id,date:o.date,t:`${o.source==='ai'?'ИИ записал':'Онлайн-запись'}: ${who()}, ${when}, ${vName(o.serviceId)}`}),900);
  else if(type==='UPDATE'&&prev&&prev.status!=='cancel'&&o.status==='cancel'&&o.cancelBy==='client') pushEvent({id:o.id+'c',date:o.date,t:`Клиент отменил запись: ${who()}, ${when}`}); }
function certEvent(type,o,prev,tid){ if(tid!==S.tid) return;
  if(type==='INSERT'&&o.status==='pending'&&o.online) pushEvent({id:o.id,date:today(),page:'certs',t:`Заявка на сертификат: ${money(o.nominal)}, ${o.buyer||'покупатель'}. Ждёт оплату через Kaspi`}); }
if(location.hostname==='127.0.0.1'){ window.__apptEvent=apptEvent; window.__certEvent=certEvent; } // для локальных проверок
ACT.bell = ()=>{ S.unread=0; setTitle(); schedule();
  const perm='Notification' in window?Notification.permission:'none';
  modal(mh('Уведомления')+(S.events.length?S.events.map(e=>`<div class="row sb" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>${esc(e.t)}<div class="mut sm">${pad(e.at.getHours())}:${pad(e.at.getMinutes())}</div></span><button class="sm" data-act="bellGo" data-d="${esc(e.date)}" data-p="${esc(e.page||'')}">${e.page==='certs'?'Открыть':'Журнал'}</button></div>`).join(''):'<p class="mut">Пока ничего нового. Новые онлайн-записи и отмены появятся здесь со звуком.</p>')+
  (perm==='default'?'<button class="pri" data-act="notifOn" style="margin-top:12px">Показывать уведомления, даже когда вкладка свёрнута</button>':perm==='denied'?'<p class="mut sm">Уведомления браузера запрещены в настройках сайта.</p>':'')); };
ACT.bellGo = d=>{ closeModal(); if(d.p){ go('b-'+S.tid+'-'+d.p); return; } S.date=d.d; go('b-'+S.tid+'-calendar'); };
ACT.notifOn = async ()=>{ try{ const r=await Notification.requestPermission(); toast(r==='granted'?'Уведомления включены':'Браузер не разрешил уведомления'); }catch(e){} closeModal(); };

/* ---- Excel (.xlsx) без сторонних библиотек ---- */
const CRC_T=(()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; t[n]=c>>>0; } return t; })();
const crc32=u=>{ let c=0xFFFFFFFF; for(let i=0;i<u.length;i++) c=CRC_T[(c^u[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; };
function zipStore(files){ const enc=new TextEncoder(); const parts=[], cd=[]; let off=0;
  for(const f of files){ const nm=enc.encode(f.name), data=typeof f.data==='string'?enc.encode(f.data):f.data, crc=crc32(data);
    const h=new DataView(new ArrayBuffer(30)); h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint16(6,0x0800,true); h.setUint16(12,0x21,true); h.setUint32(14,crc,true); h.setUint32(18,data.length,true); h.setUint32(22,data.length,true); h.setUint16(26,nm.length,true);
    parts.push(new Uint8Array(h.buffer),nm,data);
    const c=new DataView(new ArrayBuffer(46)); c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(8,0x0800,true); c.setUint16(14,0x21,true); c.setUint32(16,crc,true); c.setUint32(20,data.length,true); c.setUint32(24,data.length,true); c.setUint16(28,nm.length,true); c.setUint32(42,off,true);
    cd.push(new Uint8Array(c.buffer),nm); off+=30+nm.length+data.length; }
  const cdLen=cd.reduce((a,b)=>a+b.length,0); const e=new DataView(new ArrayBuffer(22)); e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,cdLen,true); e.setUint32(16,off,true);
  return new Blob([...parts,...cd,new Uint8Array(e.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); }
function xlsxBlob(sheets){
  const X=v=>String(v??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const col=i=>{ let r=''; i++; while(i){ const m=(i-1)%26; r=String.fromCharCode(65+m)+r; i=Math.floor((i-1)/26); } return r; };
  const NS='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', RNS='xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', HEAD='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const used=new Set(); const names=sheets.map(sh=>{ let n=String(sh.name||'Лист').replace(/[\[\]:*?\/\\]/g,' ').slice(0,31)||'Лист'; let k=n, i=2; while(used.has(k)) k=n.slice(0,28)+' '+(i++); used.add(k); return k; });
  const files=[
    {name:'[Content_Types].xml',data:HEAD+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')+'</Types>'},
    {name:'_rels/.rels',data:HEAD+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
    {name:'xl/workbook.xml',data:HEAD+`<workbook ${NS} ${RNS}><sheets>${names.map((n,i)=>`<sheet name="${X(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`},
    {name:'xl/_rels/workbook.xml.rels',data:HEAD+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')+`<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`},
    {name:'xl/styles.xml',data:HEAD+`<styleSheet ${NS}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`},
    ...sheets.map((sh,i)=>({name:`xl/worksheets/sheet${i+1}.xml`,data:HEAD+`<worksheet ${NS}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${(sh.rows[0]||[]).map((_,ci)=>`<col min="${ci+1}" max="${ci+1}" width="${Math.min(48,Math.max(10,...sh.rows.slice(0,200).map(r=>String(r[ci]??'').length+2)))}" customWidth="1"/>`).join('')}</cols><sheetData>${sh.rows.map((r,ri)=>`<row r="${ri+1}">${r.map((v,ci)=>{ const ref=col(ci)+(ri+1); return ri>0&&typeof v==='number'&&isFinite(v)?`<c r="${ref}"><v>${v}</v></c>`:`<c r="${ref}" t="inlineStr"${ri===0?' s="1"':''}><is><t xml:space="preserve">${X(v)}</t></is></c>`; }).join('')}</row>`).join('')}</sheetData></worksheet>`}))];
  return zipStore(files); }
function downloadBlob(blob,name){ const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500); }
const TR={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya',ә:'a',ғ:'g',қ:'q',ң:'n',ө:'o',ұ:'u',ү:'u',һ:'h',і:'i'};
// латиницей: так имя файла одинаково сохраняется во всех браузерах и телефонах
const fileSafe=s=>String(s||'').toLowerCase().replace(/[а-яёәғқңөұүһі]/g,c=>TR[c]??'').replace(/[^a-z0-9.-]+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'aibastau';
ACT.xlsxLast = ()=>{ const e=S.lastExport; if(!e) return; downloadBlob(xlsxBlob([{name:e.title,rows:e.rows}]),fileSafe((tenant()||{}).name+' '+e.title+' '+today())+'.xlsx'); toast('Файл скачан'); };
ACT.exportAll = ()=>{ const t=tenant(); if(!t) return; const st=clientStats(); const n=x=>num(x);
  const sheets=[
    {name:'Клиенты',rows:[['Имя','Телефон','День рождения','Источник','Теги','Бонусы, ₸','Визитов','Потратил, ₸','Последний визит','Заметка'],...S.d.clients.map(c=>[c.name,c.phone,c.birthday||'',c.source||'',(c.tags||[]).join(', '),n(c.bonus),(st[c.id]||{}).visits||0,(st[c.id]||{}).spent||0,(st[c.id]||{}).last||'',c.note||''])]},
    {name:'Записи',rows:[['Дата','Время','Минут','Клиент','Услуга','Сотрудник','Цена, ₸','Статус','Источник','Заметка'],...S.d.appts.slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).map(a=>[a.date,a.time,n(a.dur),cName(a.clientId),vName(a.serviceId),sName(a.staffId),n(a.price),(STAT[a.status]||[a.status])[0],a.source||'',a.note||''])]},
    {name:'Касса',rows:[['Дата','Тип','Сумма, ₸','Способ','Клиент','Сотрудник','Комментарий'],...S.d.payments.slice().sort((a,b)=>String(a.date).localeCompare(b.date)).map(p=>[p.date,p.type==='expense'?'Расход':'Приход',n(p.amount),METH[p.method]||p.method||'',p.clientId?cName(p.clientId):'',p.staffId?sName(p.staffId):'',p.note||''])]},
    {name:'Услуги',rows:[['Категория','Название','Цена, ₸','Минут'],...S.d.services.map(v=>[v.cat||'',v.name,n(v.price),n(v.dur)])]},
    {name:'Сотрудники',rows:[['Имя','Должность','Телефон','Процент'],...S.d.staff.map(x=>[x.name,x.role||'',x.phone||'',n(x.percent)])]}];
  if(has('stock')) sheets.push({name:'Склад',rows:[['Товар','Ед.','Остаток','Минимум','Себестоимость, ₸'],...S.d.stock.map(i=>[i.name,i.unit||'',n(i.qty),n(i.min),n(i.cost)])]});
  if(has('certs')) sheets.push({name:'Сертификаты',rows:[['Номер','Покупатель','Телефон','Кому','Номинал, ₸','Остаток, ₸','До','Статус'],...S.d.certs.map(c=>[c.code,c.buyer||'',c.buyerPhone||'',c.recipient||'',n(c.nominal),n(c.balance),c.expires||'',{pending:'Ждёт оплаты',cancel:'Заявка отменена',used:'Погашен'}[c.status]||'Активен'])]});
  if(has('subs')) sheets.push({name:'Абонементы',rows:[['Клиент','Абонемент','Визитов','Осталось','Цена, ₸','До'],...S.d.subs.map(x=>[cName(x.clientId),x.name||'',n(x.visits),n(x.left),n(x.price),x.expires||''])]});
  if(has('reviews')) sheets.push({name:'Отзывы',rows:[['Дата','Клиент','Оценка','Сотрудник','Текст'],...S.d.reviews.map(r=>[r.date||'',r.clientName||'',n(r.rating),sName(r.staffId),r.text||''])]});
  downloadBlob(xlsxBlob(sheets),fileSafe(t.name+' vse dannye '+today())+'.xlsx'); toast('Файл со всеми данными скачан'); };

/* ---- журнал действий (только владелец и AiBastau) ---- */
const AUD_ST=k=>(STAT[k]||[k||''])[0];
function auditLine(r){ const d=r.data||{}; const v=k=>Array.isArray(d[k])?d[k][1]:d[k]; const was=k=>Array.isArray(d[k])?d[k][0]:d[k];
  const ap=()=>{ const x=r.action==='update'?(S.d.appts.find(a=>a.id===r.row_id)||{}):{date:v('date'),time:v('time'),clientId:v('client_id')}; return [x.date?dt(x.date):'',x.time||'',x.clientId?'· '+cName(x.clientId):''].filter(Boolean).join(' '); };
  if(r.tbl==='appts'){ if(r.action==='insert') return `создал(а) запись ${ap()}`; if(r.action==='delete') return `удалил(а) запись ${ap()}`;
    if(d.status) return `${AUD_ST(was('status'))} → ${AUD_ST(v('status'))}: запись ${ap()}`;
    if(d.date||d.time||d.staff_id) return `перенёс(ла) запись ${ap()}`+(d.date?`: ${dt(was('date'))} → ${dt(v('date'))}`:'')+(d.time?`, ${was('time')} → ${v('time')}`:'')+(d.staff_id?`, ${sName(was('staff_id'))} → ${sName(v('staff_id'))}`:'');
    if(d.price) return `изменил(а) цену записи ${ap()}: ${money(was('price'))} → ${money(v('price'))}`; return `изменил(а) запись ${ap()}`; }
  if(r.tbl==='payments'){ const m=METH[v('method')]||v('method')||'';
    if(r.action==='insert') return `${v('type')==='expense'?'записал(а) расход':'принял(а) оплату'} ${money(v('amount'))}${m?' ('+m+')':''}${v('note')?' · '+v('note'):''}`;
    if(r.action==='delete') return `удалил(а) ${v('type')==='expense'?'расход':'оплату'} ${money(v('amount'))}${m?' ('+m+')':''} от ${dt(v('date'))}${v('note')?' · '+v('note'):''}`;
    if(d.amount) return `изменил(а) сумму в кассе: ${money(was('amount'))} → ${money(v('amount'))}`; if(d.method) return `изменил(а) способ оплаты: ${METH[was('method')]||was('method')} → ${METH[v('method')]||v('method')}`; return 'изменил(а) запись в кассе'; }
  if(r.tbl==='clients'){ const nm=r.action==='delete'?`${v('name')||''} ${v('phone')||''}`:cName(r.row_id); if(r.action==='delete') return `удалил(а) клиента ${nm}`;
    if(d.bonus) return `изменил(а) бонусы клиента ${nm}: ${money(was('bonus'))} → ${money(v('bonus'))}`; return `изменил(а) карточку клиента ${nm}`; }
  if(r.tbl==='certs'){ if(r.action==='insert') return `продал(а) сертификат ${v('code')} на ${money(v('nominal'))}`; if(r.action==='delete') return `удалил(а) сертификат ${v('code')}`;
    if(d.balance) return `списал(а) по сертификату: ${money(was('balance'))} → ${money(v('balance'))}`; return 'изменил(а) сертификат'; }
  if(r.tbl==='subs'){ if(r.action==='insert') return `продал(а) абонемент «${v('name')||''}» за ${money(v('price'))}`; if(r.action==='delete') return `удалил(а) абонемент «${v('name')||''}»`;
    if(d.visits_left) return `отметил(а) визит по абонементу: осталось ${v('visits_left')}`; return 'изменил(а) абонемент'; }
  if(r.tbl==='stock'){ const nm=r.action==='delete'?v('name'):((S.d.stock.find(i=>i.id===r.row_id)||{}).name||'товар'); if(r.action==='delete') return `удалил(а) товар «${nm}» со склада`;
    if(d.qty) return `остаток «${nm}»: ${was('qty')} → ${v('qty')}`; return `изменил(а) товар «${nm}»`; }
  if(r.tbl==='services'){ const nm=r.action==='delete'?v('name'):vName(r.row_id); if(r.action==='delete') return `удалил(а) услугу «${nm}»`; if(d.price) return `изменил(а) цену «${nm}»: ${money(was('price'))} → ${money(v('price'))}`; return `изменил(а) услугу «${nm}»`; }
  if(r.tbl==='staff'){ const nm=r.action==='delete'?v('name'):sName(r.row_id); if(r.action==='delete') return `удалил(а) сотрудника ${nm}`; if(d.percent) return `изменил(а) процент ${nm}: ${was('percent')}% → ${v('percent')}%`; return `изменил(а) данные сотрудника ${nm}`; }
  return `${r.action} ${r.tbl}`; }
const AUD_F={all:'Все',del:'Удаления',pay:'Касса',appt:'Записи'};
async function loadAudit(){ const tid=S.tid; S.aud={tid,loading:true,f:(S.aud&&S.aud.f)||'all',rows:[]}; schedule();
  const {data,error}=await sb.from('audit').select('*').eq('tenant_id',tid).order('at',{ascending:false}).limit(300);
  if(!S.aud||S.aud.tid!==tid) return; S.aud.loading=false; S.aud.err=error?'Журнал временно недоступен, загляните чуть позже.':''; if(error) console.warn('audit',error.message); S.aud.rows=data||[]; schedule(); }
function auditCard(){ const A=S.aud&&S.aud.tid===S.tid?S.aud:null;
  const head=`<div class="row sb"><h2 style="margin:0">Журнал действий</h2>${A?`<button class="sm" data-act="audLoad">Обновить</button>`:''}</div><p class="mut sm">Кто и когда создал, перенёс, удалил запись или оплату. Удалить или изменить журнал нельзя никому, включая администраторов.</p>`;
  if(!A) return `<div class="card" style="margin-top:14px">${head}<button data-act="audLoad">Показать журнал</button></div>`;
  if(A.loading) return `<div class="card" style="margin-top:14px">${head}<p class="mut">Загружаю…</p></div>`;
  const f=A.f; const rows=A.rows.filter(r=>f==='all'||(f==='del'&&r.action==='delete')||(f==='pay'&&r.tbl==='payments')||(f==='appt'&&r.tbl==='appts'));
  return `<div class="card" style="margin-top:14px">${head}${A.err?`<p class="mut">${esc(A.err)}</p>`:''}<div class="row" style="margin-bottom:8px">${Object.entries(AUD_F).map(([k,n])=>`<button class="sm ${f===k?'pri':''}" data-act="audF" data-f="${k}">${n}</button>`).join('')}</div>
  <div style="max-height:420px;overflow:auto">${rows.map(r=>{ const at=new Date(r.at); return `<div class="row sb" style="padding:7px 0;border-bottom:1px solid var(--line);align-items:flex-start;flex-wrap:nowrap"><span><b>${esc(r.who||'')}</b> ${esc(auditLine(r))}</span><span class="mut sm nowrap"${r.action==='delete'?' style="color:var(--bad)"':''}>${at.getDate()} ${MON[at.getMonth()]}, ${pad(at.getHours())}:${pad(at.getMinutes())}</span></div>`; }).join('')||'<p class="mut">Пока пусто</p>'}</div></div>`; }
ACT.audLoad = ()=>loadAudit();
ACT.audF = d=>{ if(S.aud) S.aud.f=d.f; schedule(); };
function dataCard(){ return `<div class="card" style="margin-top:14px"><h2>Ваши данные</h2><p class="mut sm">Все клиенты, записи, касса, услуги и сотрудники одним файлом Excel. Данные принадлежат вам: выгружайте когда угодно.</p><button data-act="exportAll">Скачать все данные (.xlsx)</button></div>`; }

/* ---- справка и поддержка ---- */
const SUPPORT_MAIL='ramazan@aibastau.kz';
const helpItems = ()=>{
  if(S.view==='admin') return [
    ['Подключить бизнес','«Подключить бизнес» → ниша → модули галочками → цена пересчитается сама. После создания выдайте владельцу вход в карточке бизнеса, блок «Доступы».'],
    ['Показать клиенту демо','«Шаблоны ниш» → «Открыть демо» у нужной ниши. Демо-бизнес с записями и клиентами создаётся за несколько секунд и не входит в выручку.'],
    ['Оплата аренды','В карточке бизнеса «Оплата получена» продлевает доступ. Без оплаты бизнес 3 дня работает только на просмотр, потом доступ закрывается.'],
    ['Продажи','«Продажи AiBastau»: ведите заявки от первого звонка до подключения. «Как показывать клиенту» подсказывает сценарий демонстрации.']];
  if(myStaff()) return [
    ['Мои записи','«Журнал записи» показывает только ваши записи. Нажмите на запись, чтобы отметить, что клиент пришёл.'],
    ['Карточка клиента','В «Клиентах» видно историю визитов и анкету. Менять карточку может администратор или владелец.']];
  return [
    ['Записать клиента','«Журнал записи» → нажмите на пустую ячейку или «+ Сеанс». Запись можно перетащить на другое время или к другому сотруднику.'],
    ['Приход и оплата','Нажмите на запись → «Пришёл» → «Принять оплату». Деньги попадут в «Кассу», бонусы начислятся сами.'],
    ['Онлайн-запись','Раздел «Онлайн-запись и приложение клиента»: скопируйте ссылку или QR-код и поставьте в Instagram, 2GIS и WhatsApp.'],
    ['Сотрудники и доступы','«Сотрудники»: график и услуги мастера. «Настройки» → «Доступы»: выдайте вход администратору или мастеру по номеру и паролю.'],
    ['Перенос базы','«Клиенты» → «Импорт из Excel». Если база в другой программе, пришлите выгрузку в поддержку, перенесём сами.'],
    ['Приложение на телефоне','Кнопка «Установить» вверху. На iPhone: Safari → «Поделиться» → «На экран „Домой“».'],
    ['Оплата аренды','Счёт Kaspi приходит раз в месяц. Без оплаты панель 3 дня работает только на просмотр, потом закрывается до оплаты. Данные сохраняются.']];
};
ACT.help = ()=>{ const wa=supportWa();
  modal(mh('Помощь')+`<div style="display:grid;gap:10px">${helpItems().map(([h,t])=>`<div><b>${esc(h)}</b><div class="mut sm">${esc(t)}</div></div>`).join('')}</div>
  <div class="note" style="margin-top:14px"><b>Поддержка AiBastau</b><div class="sm">Напишите, если что-то непонятно или не работает. Поможем настроить и перенесём базу.</div>
  <div class="row" style="margin-top:8px">${wa?`<a class="btn pri" href="https://wa.me/${wa}?text=${encodeURIComponent('Здравствуйте! Вопрос по CRM AiBastau'+(tenant()?' ('+tenant().name+')':'')+': ')}" target="_blank" rel="noopener">Написать в WhatsApp</a>`:''}<a href="mailto:${SUPPORT_MAIL}?subject=${encodeURIComponent('CRM AiBastau'+(tenant()?': '+tenant().name:''))}">${SUPPORT_MAIL}</a></div></div>
  <p class="mut sm" style="margin-bottom:0"><a href="offer.html" target="_blank" rel="noopener">Договор-оферта</a> · <a href="/privacy.html" target="_blank" rel="noopener">Политика конфиденциальности</a></p>`); };

/* ---- оплата аренды: счёт Kaspi выставляет AiBastau, доступ продлевает AiBastau после оплаты ---- */
ACT.rentPay = ()=>{ const t=tenant(); if(!t) return; const pr=tenantPrice(t); const inv='AB-'+t.id+'-'+today().slice(0,7).replace('-','');
  modal(mh('Оплата аренды AiBastau')+`<p style="margin-top:0">«${esc(t.name)}», тариф «${esc(pr.planName)}»: <b>${money(pr.total)}</b> за месяц.<br><span class="mut sm">Счёт № ${esc(inv)}</span></p>
  <p>Счёт Kaspi приходит от AiBastau раз в месяц. Оплатите его в приложении Kaspi.kz: как только оплата поступит, мы продлим доступ на месяц.${t.paidUntil?` Сейчас оплачено до ${dt(t.paidUntil)}.`:''}</p>
  <p class="mut sm">Счёта нет или уже оплатили, а доступ не продлился? Напишите нам.</p>
  <div class="row">${waSupport(`Здравствуйте! Оплата аренды CRM AiBastau: «${t.name}», счёт № ${inv}, ${money(pr.total)}.`)}<a href="mailto:${SUPPORT_MAIL}?subject=${encodeURIComponent('Оплата аренды: '+t.name+', счёт '+inv)}">${SUPPORT_MAIL}</a></div>`); };

/* ---- страница клиента: запись, анкета, сертификат, заказ ---- */
FORMS.appBook = async f=>{ const A=S.app; const sv=byId(S.d.services,A.svc); const t=tenant()||{};
  const {data,error}=await sb.rpc('book_online',{t:S.tid,p_service:A.svc,p_staff:A.staff==='any'?'any':A.staff,p_date:A.date,p_time:A.time,p_name:f.name,p_phone:f.phone});
  if(error){ toast(error.message||ct('taken')); S.app.time=null; await loadBusy(); render(); return; }
  addTok(S.tid,data.token);
  // limited: номер уже есть в базе салона. Ключ открывает только эту запись: без анкеты и Telegram (их присылает салон).
  S.d.clients=[{id:data.client_id||'new',name:f.name,med:data.signed||data.limited?{signedAt:today()}:null}];
  let extra='';
  if(A.resched){ const {error:ce}=await sb.rpc('client_cancel',{token:A.resched.tok,p_appt:A.resched.id}); extra=' '+(ce?ct('reschedFail',ce.message):ct('reschedDone'))+'.'; }
  const dep=data.deposit?(t.kaspiLink||t.kaspiPhone?` Предоплата ${money(data.deposit)} через Kaspi.`:` Предоплата ${money(data.deposit)}: салон пришлёт счёт Kaspi.`):'';
  S.app={step:'done',tid:S.tid,cid:data.limited?null:data.client_id,token:data.limited?null:data.token,ev:{date:A.date,time:A.time,dur:num(sv&&sv.dur)||30,title:sv?sv.name:'',wa:ct('waMsg',cdt(A.date),A.time,sv?sv.name:'',sName(data.staff_id),f.name)},msg:ct('booked',cdt(A.date),A.time,sv?sv.name:'',sName(data.staff_id))+dep+extra,
    payUrl:data.deposit&&kaspiOk(t.kaspiLink)?t.kaspiLink:'', payLabel:ct('payKaspi',money(data.deposit)), payNote:data.deposit&&t.kaspiPhone?ct('kaspiTo',t.kaspiPhone):''};
  const bot=has('telegram')&&!data.limited?await tgBotName():null; if(bot) S.app.tgUrl='https://t.me/'+bot+'?start=c_'+data.token;
  await loadBusy(); render(); };

/* ---- «Мои записи»: ключ клиента хранится только на его телефоне ---- */
const TOKS_KEY='aib_tok';
const getToks = tid=>{ try{ return (JSON.parse(localStorage.getItem(TOKS_KEY)||'{}')[tid])||[]; }catch(e){ return []; } };
const addTok = (tid,tok)=>{ if(!tid||!tok) return; try{ const all=JSON.parse(localStorage.getItem(TOKS_KEY)||'{}'); all[tid]=[tok,...(all[tid]||[]).filter(x=>x!==tok)].slice(0,10); localStorage.setItem(TOKS_KEY,JSON.stringify(all)); }catch(e){} };
const dropTok = (tid,tok)=>{ try{ const all=JSON.parse(localStorage.getItem(TOKS_KEY)||'{}'); all[tid]=(all[tid]||[]).filter(x=>x!==tok); localStorage.setItem(TOKS_KEY,JSON.stringify(all)); }catch(e){} };
const canChange = (a,h)=>{ const [y,m,d]=a.date.split('-').map(Number); const [hh,mm]=String(a.time).split(':').map(Number); return new Date(y,m-1,d,hh,mm).getTime()-h*3600e3>Date.now(); };
async function loadMy(){ const out=[];
  for(const tok of getToks(S.tid)){ const {data,error}=await sb.rpc('client_appts',{token:tok}); if(error) continue;
    if(!data||(data.limited&&!(data.appts||[]).length)){ dropTok(S.tid,tok); continue; }   // ключ устарел: запись прошла, отменена или удалена
    if(data.tenant_id===S.tid) out.push({...data,token:tok}); }
  const bot=has('telegram')&&out.some(c=>!c.limited)?await tgBotName():null;
  if(S.app.step==='my'){ S.app.loading=false; S.app.my=out; S.app.tgBot=bot; render(); } }
ACT.appMy = async ()=>{ S.app={step:'my',tid:S.tid,loading:true}; render(); await loadMy(); };
myView = ()=>{ const A=S.app; const head=`<h3>${has('loyalty')?ct('mineB'):ct('mine')}</h3>`;
  if(A.loading) return head+'<p class="mut">…</p>';
  const my=A.my||[]; if(!my.length) return head+`<p class="mut">${ct('noFuture')}</p>`;
  // Постоянный ключ (если есть) даёт имя, бонусы, анкету и Telegram; разовые ключи добавляют только свои записи.
  const main=my.find(c=>!c.limited)||my[0]; const seen=new Set();
  const appts=my.flatMap(c=>(c.appts||[]).map(a=>({...a,tok:c.token,ch:c.cancelHours}))).filter(a=>!seen.has(a.id)&&seen.add(a.id))
    .sort((x,y)=>(x.date+x.time).localeCompare(y.date+y.time));
  return head+`<p style="margin:0 0 8px">${esc(ct('hello',String(main.name).split(' ')[0]))}</p>
    ${has('loyalty')&&!main.limited?`<div class="card sm" style="margin-bottom:10px"><b>${ct('bonus')}</b>: ${money(main.bonus)}</div>`:''}
    ${has('medcard')&&!main.limited&&!main.signed?`<a class="opt" href="#f-${esc(main.token)}"><span>${ct('ank2')}<div class="mut sm" style="font-weight:500">${ct('ank2s')}</div></span><span>→</span></a>`:''}
    ${A.tgBot&&!main.limited?`<a class="opt" href="https://t.me/${esc(A.tgBot)}?start=c_${esc(main.token)}" target="_blank" rel="noopener"><span>${ct('tgRem')}</span><span>✈️</span></a>`:''}
    ${appts.map(a=>{ const ok=a.status==='booked'&&canChange(a,a.ch); return `<div class="card" style="margin-bottom:10px"><div class="row sb"><b>${cdt(a.date)}, ${esc(a.time)}</b>${cpill(a.status)}</div><div class="mut sm">${esc(a.service||'')}${a.staff?' · '+esc(a.staff):''}</div>
      ${ok?`<div class="row" style="margin-top:8px"><button class="sm" data-act="myResched" data-tok="${esc(a.tok)}" data-id="${esc(a.id)}" data-svc="${esc(a.serviceId||'')}" data-staff="${esc(a.staffId||'')}">${ct('resched')}</button><button class="sm ghost danger" data-act="myCancel" data-tok="${esc(a.tok)}" data-id="${esc(a.id)}">${ct('cancel')}</button></div>`:a.status==='booked'?`<div class="mut sm" style="margin-top:6px">${ct('tooLate')}${tenant().phone?': '+esc(tenant().phone):''}</div>`:''}</div>`; }).join('')||`<p class="mut">${ct('noFuture')}</p>`}
    <p class="mut sm">${esc(ct('cancelRule',main.cancelHours))}</p>`; };
ACT.myCancel = d=>{ modal(mh(esc(ct('cancelQ')))+`<div class="row"><button class="pri" id="myCx" style="background:var(--bad);border-color:var(--bad);color:#fff">${esc(ct('yesCancel'))}</button><button data-act="close">${esc(ct('keep'))}</button></div>`);
  $('#myCx').onclick=async()=>{ closeModal(); const {error}=await sb.rpc('client_cancel',{token:d.tok,p_appt:d.id}); if(error){ toast(error.message); return; } toast(ct('cancelled')); await loadBusy(); await loadMy(); }; };
ACT.myResched = d=>{ const st=S.d.staff.some(x=>x.id===d.staff)?d.staff:null; S.app={step:st?'time':'staff',tid:S.tid,svc:d.svc,staff:st,resched:{tok:d.tok,id:d.id}}; render(); toast(ct('reschedNote')); };
ACT.appAnketa = d=>{ S.app={step:'anketa',cid:d.cid,token:S.app.token,tid:S.tid}; render(); };
FORMS.appAnketa = async f=>{ const A=S.app; if(!A.sig){ toast(ct('signNeed')); return; } if(!A.token){ toast('Ссылка на анкету устарела'); return; }
  const contra=Object.keys(f).filter(k=>k.startsWith('k_')).map(k=>f[k]).filter(x=>x!=='Ничего из этого');
  const med={allergy:f.allergy||'Нет',contra:contra.join(', ')||'Нет',wish:f.wish||'',consent:true,sig:A.sig};
  const {error}=await sb.rpc('anketa_submit',{token:A.token,p_med:med}); if(error){ toast(error.message); return; }
  S.app={step:'done',tid:S.tid,msg:ct('ankDone')}; if(S.dirty) S.dirty=false; render(); };
FORMS.appCert = async f=>{ S.app.code=f.code; const {data}=await sb.rpc('public_cert',{t:S.tid,p_code:f.code}); S.d.certs=data?[data]:[]; render(); };
FORMS.appGift = async f=>{ const nom=num(f.other)||num(f.nom); if(nom<1000||nom>1000000||nom%500){ toast(ct('giftLimit')); return; }
  if(phoneDigits(f.phone).length<10||String(f.name||'').trim().length<2){ toast(ct('giftPhone')); return; }
  const {data,error}=await sb.rpc('cert_order',{t:S.tid,p_nominal:nom,p_name:f.name,p_phone:f.phone,p_to:f.to||'',p_msg:f.msg||''});
  if(error){ toast(error.message); return; }
  addGiftTok(S.tid,data.token); S.app={step:'giftPay',tid:S.tid,gift:{nominal:nom,balance:nom,recipient:f.to||'',token:data.token}}; window.scrollTo(0,0); render(); };
ACT.appGifts = async ()=>{ S.app={step:'gifts',tid:S.tid,loading:true}; render(); const out=[];
  for(const tok of giftToks(S.tid)){ const {data}=await sb.rpc('gift_get',{token:tok}); if(data&&data.tenant&&data.tenant.id===S.tid) out.push({...data.cert,token:tok}); }
  if(S.app.step==='gifts'){ S.app.loading=false; S.app.list=out; render(); } };
FORMS.appBuy = async f=>{ const {error}=await sb.rpc('public_order',{t:S.tid,p_service:S.app.svc,p_name:f.name,p_phone:f.phone,p_to:f.to||''}); if(error){ toast(error.message); return; } S.app={step:'done',tid:S.tid,msg:ct('orderOk')}; render(); };

/* ---- ИИ: через функцию ai. Ключ Anthropic хранится в Supabase, в браузер не попадает ---- */
AI_OFF_MSG='ИИ-помощник ещё не подключён. Как только AiBastau добавит ключ, он заработает здесь же, без обновления.';
/* ---- Telegram-бот: имя бота, кто подключён, одноразовая ссылка ---- */
const tgCall = async body=>{
  const {data:{session}} = await sb.auth.getSession();
  const r = await fetch(CFG.url+'/functions/v1/tg', {method:'POST', headers:{'Content-Type':'application/json', apikey:CFG.key, Authorization:'Bearer '+(session?session.access_token:CFG.key)}, body:JSON.stringify(body)});
  let j={}; try{ j=await r.json(); }catch(e){}
  if(!r.ok||j.error){ const e=new Error(j.message||('Ошибка '+r.status)); e.code=j.error; throw e; }
  return j; };
let TGBOT;
const tgBotName = async()=>{ if(TGBOT===undefined){ const {data,error}=await sb.rpc('tg_bot'); TGBOT=error?null:(data||null); } return TGBOT; };
async function loadTg(){ const tid=S.tid; S.tg={tid,loading:true};
  const [bot,links]=await Promise.all([tgBotName(), sb.from('tg_links').select('chat_id,kind,user_id,name,created_at').eq('tenant_id',tid).order('created_at')]);
  if(!S.tg||S.tg.tid!==tid) return; S.tg={tid,bot,links:links.data||[],link:''}; schedule(); }
const _bTelegram = bTelegram;
bTelegram = ()=>{ if(!S.tg||S.tg.tid!==S.tid) setTimeout(loadTg,0); return _bTelegram(); };
ACT.tgLink = async()=>{ const {data,error}=await sb.rpc('tg_link_code',{p_tenant:S.tid}); if(error){ toast(error.message); return; }
  if(!data||!data.bot){ toast('Бот AiBastau ещё не подключён'); return; } if(S.tg) S.tg.link=data.url; render(); };
ACT.tgTest = async()=>{ try{ await tgCall({action:'test',tenant_id:S.tid}); toast('Отправили проверочное сообщение в Telegram'); }catch(e){ toast(e.message); } };
ACT.tgUnlink = async d=>{ const {error}=await sb.from('tg_links').delete().eq('chat_id',d.chat).eq('tenant_id',S.tid).eq('kind','team'); if(error){ toast(error.message); return; } toast('Отключено'); await loadTg(); };
// AiBastau: подключение общего бота (токен от @BotFather лежит в секретах Supabase, в браузер не попадает)
function tgAdminCard(){ const A=S.tgAdm;
  const body = !A? '<button data-act="tgAdmLoad">Проверить состояние</button>' : A.loading? '<p class="mut">Проверяю…</p>' :
    A.bot? `<p><span class="pill ok">Работает</span> Бот <a href="https://t.me/${esc(A.bot)}" target="_blank" rel="noopener">@${esc(A.bot)}</a>. Бизнесы с модулем «Telegram-бот» подключают его в своём разделе.</p><button class="sm" data-act="tgSetup">Переподключить</button>`
    : `<p>${A.configured?'Токен добавлен. Осталось включить бота:':'Бот ещё не подключён. Как подключить:'}</p><ol class="sm" style="margin:0 0 10px;padding-left:18px">
      <li>В Telegram откройте @BotFather, отправьте /newbot, задайте имя «AiBastau» и адрес, например AiBastauBot.</li>
      <li>BotFather пришлёт токен. Добавьте его в Supabase: Edge Functions → Secrets, имя TELEGRAM_BOT_TOKEN.</li>
      <li>Нажмите «Включить бота».</li></ol><button class="pri" data-act="tgSetup">Включить бота</button>${A.err?`<p class="mut sm">${esc(A.err)}</p>`:''}`;
  return `<div class="card" style="margin-top:14px"><h2>Telegram-бот AiBastau</h2>${body}</div>`; }
ACT.tgAdmLoad = async()=>{ S.tgAdm={loading:true}; render(); try{ const j=await tgCall({action:'info'}); S.tgAdm={bot:j.bot,configured:j.configured}; }catch(e){ S.tgAdm={err:e.message}; } render(); };
ACT.tgSetup = async()=>{ S.tgAdm={...(S.tgAdm||{}),loading:true}; render();
  try{ const j=await tgCall({action:'setup'}); S.tgAdm={bot:j.bot,configured:true}; TGBOT=j.bot; toast('Бот @'+j.bot+' включён'); }
  catch(e){ S.tgAdm={configured:e.code!=='not_configured',err:e.message}; } render(); };
// Команда AiBastau: партнёры с полным доступом ко всей платформе
async function loadTeam(){ try{ const r=await fnCall('users',{action:'team_list'}); S.team=r.team||[]; }catch(e){ S.team={err:e.message}; } schedule(); }
function teamCard(){ if(!S.me||!S.me.admin) return ''; const T=S.team;
  if(!T){ S.team='loading'; loadTeam(); }
  const list=Array.isArray(T)?T:[];
  const rows=list.map(m=>`<tr><td><b>${esc(m.name||'Без имени')}</b><div class="mut sm">+${esc(m.phone||'')}</div></td><td class="nowrap" style="text-align:right">${m.user_id===S.me.uid?'<span class="pill ok">это вы</span>':`<button class="sm ghost" data-act="teamDel" data-u="${esc(m.user_id)}">Убрать</button>`}</td></tr>`).join('');
  return `<div class="card" style="margin-top:14px"><h2>Команда AiBastau</h2><p class="mut sm" style="margin-top:-4px">Люди с полным доступом: видят все бизнесы, подключают новые, меняют тарифы и доступы. Добавляйте только партнёров.</p>
  ${T==='loading'?'<p class="mut">Загружаю…</p>':T&&T.err?`<p class="mut">${esc(T.err)}</p>`:`<table class="tbl"><tbody>${rows}</tbody></table>`}
  <form class="fm" data-form="teamAdd" style="margin-top:10px"><div class="two"><label>Имя<input name="name" required></label><label>Номер телефона<input name="phone" inputmode="tel" required placeholder="+7 7__ ___ __ __"></label></div>
  <label>Пароль для входа, от 8 символов<input name="password" minlength="8" autocomplete="new-password" placeholder="если номер уже входит в AiBastau, оставьте пустым"></label><button class="pri">Добавить в команду</button></form></div>`; }
FORMS.teamAdd = async (f,el)=>{ try{ const r=await fnCall('users',{action:'team_add',name:f.name,phone:f.phone,password:f.password}); toast(r.existed?'Добавлен. Входит по своему прежнему паролю':'Добавлен. Передайте номер и пароль лично'); el.reset(); loadTeam(); }catch(e){ toast(e.message); } };
ACT.teamDel = d=>confirmBox('Убрать человека из команды AiBastau? Он потеряет доступ ко всей платформе.',async()=>{ try{ await fnCall('users',{action:'team_remove',user_id:d.u}); }catch(e){ toast(e.message); throw e; } loadTeam(); });
const _pOverview = pOverview;
pOverview = ()=>_pOverview()+teamCard()+passwordCard()+tgAdminCard();

const aiCall = async body=>{
  const {data:{session}} = await sb.auth.getSession();
  const r = await fetch(CFG.url+'/functions/v1/ai', {method:'POST', headers:{'Content-Type':'application/json', apikey:CFG.key, Authorization:'Bearer '+(session?session.access_token:CFG.key)}, body:JSON.stringify(body)});
  let j={}; try{ j=await r.json(); }catch(e){}
  if(!r.ok||j.error){ const e=new Error(j.message||('Ошибка '+r.status)); e.code=j.error; throw e; }
  return j; };
let aiOn=false;
const aiPing = async tid=>{ try{ const j=await aiCall({ping:true, tenant_id:tid}); aiOn=!!j.configured; }catch(e){ aiOn=false; } return aiOn; };
async function aiSample(msgs, opt={}){
  const tid=(tenant()||{}).id, tools=opt.tools||[];
  const defs=tools.map(t=>({name:t.name, description:t.description||'', input_schema:t.inputSchema||{type:'object',properties:{}}}));
  const conv=msgs.map(m=>({role:m.role, content:m.content}));
  let text='';
  for(let i=0;i<8;i++){
    const res=await aiCall({tenant_id:tid, messages:conv, tools:defs});
    const content=res.content||[];
    conv.push({role:'assistant', content});          // ответ модели возвращаем целиком, без правок
    const said=content.filter(b=>b.type==='text').map(b=>b.text).join('').trim();
    if(said){ text=said; if(opt.onText) opt.onText({text}); }
    if(res.stop_reason==='refusal'){ if(!said) text='На этот вопрос ответить не могу, попробуйте спросить иначе.'; break; }
    const uses=content.filter(b=>b.type==='tool_use');
    if(res.stop_reason!=='tool_use'||!uses.length) break;
    const results=[];
    for(const u of uses){
      const tool=tools.find(t=>t.name===u.name);
      try{ if(!tool) throw new Error('нет такого инструмента'); const out=await tool.execute(u.input||{}); results.push({type:'tool_result', tool_use_id:u.id, content:JSON.stringify(out===undefined?null:out).slice(0,30000)}); }
      catch(e){ results.push({type:'tool_result', tool_use_id:u.id, content:String(e&&e.message||e), is_error:true}); }
    }
    conv.push({role:'user', content:results});
  }
  return {text:text||'Не получилось ответить, попробуйте ещё раз.'};
}
window.claude={use:async n=>{ if(n!=='sample') return null; if(!aiOn) await aiPing((tenant()||{}).id); return aiOn?aiSample:null; }};

/* ---- старт ---- */
/* короткие ссылки aibastau.kz/<адрес> работают, когда в корне сайта лежит 404.html с переходом на /app/#c-<адрес> */
fetch('/404.html',{cache:'no-store'}).then(r=>r.ok?r.text():'').then(t=>{ if(t.includes('/app/#c-')){ S.shortOk=true; render(); } }).catch(()=>{});
(async()=>{
  render();
  await Store.init();
  try{ await loadMe(); }catch(e){ console.warn(e); }
  if(S.me) startData();
  route();
})();
}

/* ---- установка как приложение ---- */
const isStandalone = ()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS = ()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let installEvt=null;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); installEvt=e; schedule(); });
window.addEventListener('appinstalled',()=>{ installEvt=null; toast('Приложение установлено'); schedule(); });
const INST={ru:['Установить приложение','Иконка на экране телефона, открывается без браузера'],kk:['Қосымшаны орнату','Телефон экранындағы белгіше'],en:['Install the app','An icon on your home screen']};
installHtml = where=>{ if(isStandalone()) return ''; try{ if(window.self!==window.top) return ''; }catch(e){ return ''; } if(!installEvt&&!isIOS()&&where!=='client') return '';
  const L=INST[S.lang]||INST.ru;
  if(where==='top') return `<button class="topBtn" data-act="installApp" title="${esc(L[1])}">${installEvt?'⤓ ':''}Установить</button>`;
  if(where==='menu') return `<button class="mi" data-act="installApp">${ic('download')}${esc(L[0])}</button>`;
  return `<button class="opt" data-act="installApp"><span>${esc(L[0])}<div class="sm" style="font-weight:500;opacity:.7">${esc(L[1])}</div></span><span>⤓</span></button>`; };
ACT.installApp = async ()=>{ if(installEvt){ installEvt.prompt(); try{ await installEvt.userChoice; }catch(e){} installEvt=null; schedule(); return; }
  const ios=isIOS();
  modal(mh('Установить приложение')+(ios?`<ol class="steps"><li>Откройте эту страницу в <b>Safari</b>.</li><li>Нажмите кнопку <b>«Поделиться»</b> (квадрат со стрелкой вверх).</li><li>Выберите <b>«На экран „Домой“»</b> и нажмите «Добавить».</li></ol><p class="mut sm">Иконка появится на экране телефона, приложение откроется без адресной строки.</p>`
    :`<ol class="steps"><li>Откройте эту страницу в <b>Chrome</b> на телефоне или компьютере.</li><li>Откройте меню <b>⋮</b> и выберите <b>«Установить приложение»</b> или <b>«Добавить на главный экран»</b>.</li></ol><p class="mut sm">На Mac в Safari: меню «Файл» → «Добавить в Dock».</p>`)+`<button class="pri" data-act="close">Понятно</button>`); };
if('serviceWorker' in navigator && location.protocol==='https:') window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
