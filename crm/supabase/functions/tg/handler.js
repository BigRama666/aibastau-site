// Функция tg: Telegram-бот AiBastau.
// 1) Принимает сообщения от Telegram (вебхук с секретом): /start по ссылкам из панели и страницы записи, /today, /tomorrow, /stop.
// 2) Принимает вызовы из базы (заголовок x-aib-hook): новая запись или отмена клиентом, заявка на сертификат и ежечасный обход
//    (отчёт дня владельцу, расписание мастерам на завтра, напоминания клиентам).
// 3) Для панели: info (подключён ли бот), setup (только AiBastau: проверить токен и включить вебхук), test (пробное сообщение себе).
// Без секрета TELEGRAM_BOT_TOKEN отвечает not_configured и ничего не отправляет.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const money = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₸';
const dayName = (d) => { const [, m, dd] = String(d).split('-').map(Number); return dd + ' ' + MONTHS[(m || 1) - 1]; };
const flagOn = (tn, k) => !(tn.extra && tn.extra.tg && tn.extra.tg[k] === false);

// Дата и час по часовому поясу бизнеса.
export function localNow(tz, now = new Date()) {
  let parts;
  try { parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'Asia/Atyrau', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now); }
  catch { parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Atyrau', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now); }
  const g = (t) => parts.find((p) => p.type === t).value;
  const date = `${g('year')}-${g('month')}-${g('day')}`;
  const t = new Date(date + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1);
  return { date, hour: Number(g('hour')) % 24, tomorrow: t.toISOString().slice(0, 10) };
}

export async function handle(req, env, createClient, fetchImpl = fetch) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return J({ error: 'POST only' }, 405);
  const raw = await req.text();
  if (raw.length > 100_000) return J({ error: 'too_large' }, 413);
  let body; try { body = JSON.parse(raw || '{}'); } catch { return J({ error: 'bad_json' }, 400); }

  const token = env.TELEGRAM_BOT_TOKEN || '';
  const APP = (env.APP_URL || 'https://aibastau.kz/app/').replace(/\/?$/, '/');
  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: cfg } = await admin.from('tg_cfg').select('*').eq('id', 1).maybeSingle();

  const tg = async (method, params) => {
    if (!token) return { ok: false, description: 'not_configured' };
    try {
      const r = await fetchImpl(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params || {}) });
      const j = await r.json();
      if (!j.ok) console.error('telegram', method, j.error_code, j.description);
      return j;
    } catch (e) { console.error('telegram', method, String(e)); return { ok: false, description: String(e) }; }
  };
  const say = (chat_id, text, extra = {}) => tg('sendMessage', { chat_id, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra });
  const once = async (k) => { const { error } = await admin.from('tg_sent').insert({ k }); return !error; };

  // ---------- Вебхук от Telegram ----------
  const tgSecret = req.headers.get('x-telegram-bot-api-secret-token');
  if (tgSecret !== null) {
    if (!cfg || tgSecret !== cfg.hook) return J({ error: 'forbidden' }, 403);
    if (!token) return J({ ok: true });
    try { await onUpdate(body); } catch (e) { console.error('update', String(e)); }
    return J({ ok: true });   // Telegram должен получить 200, иначе будет слать повторно
  }

  // ---------- Вызовы из базы ----------
  const hook = req.headers.get('x-aib-hook');
  if (hook !== null) {
    if (!cfg || hook !== cfg.hook) return J({ error: 'forbidden' }, 403);
    if (!token) return J({ error: 'not_configured' }, 503);
    if (body.action === 'event') return J(await onEvent(body));
    if (body.action === 'cron') return J(await onCron());
    return J({ error: 'bad_action' }, 400);
  }

  // ---------- Запросы из панели ----------
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: ud } = jwt ? await admin.auth.getUser(jwt) : { data: null };
  const user = ud && ud.user;
  if (!user) return J({ error: 'auth' }, 401);
  const { data: pa } = await admin.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle();
  const isPlatform = !!pa;

  if (body.action === 'info') return J({ configured: !!token, bot: cfg && cfg.bot || null });

  if (body.action === 'setup') {
    if (!isPlatform) return J({ error: 'forbidden' }, 403);
    if (!token) return J({ error: 'not_configured', message: 'Добавьте секрет TELEGRAM_BOT_TOKEN в Supabase' }, 503);
    const me = await tg('getMe');
    if (!me.ok) return J({ error: 'bad_token', message: 'Telegram не принял токен: ' + (me.description || '') }, 400);
    if (!cfg) return J({ error: 'not_ready', message: 'Сначала примените миграцию 12_telegram' }, 503);
    const url = cfg.fn_url;
    const wh = await tg('setWebhook', { url, secret_token: cfg.hook, allowed_updates: ['message'], drop_pending_updates: true });
    if (!wh.ok) return J({ error: 'webhook', message: 'Не удалось включить вебхук: ' + (wh.description || '') }, 502);
    await tg('setMyCommands', { commands: [
      { command: 'today', description: 'Записи на сегодня' },
      { command: 'tomorrow', description: 'Записи на завтра' },
      { command: 'stop', description: 'Отключить уведомления' },
      { command: 'help', description: 'Что умеет бот' }] });
    await tg('setMyDescription', { description: 'Бот CRM AiBastau: уведомления о записях для салонов и напоминания клиентам.' });
    await admin.from('tg_cfg').update({ bot: me.result.username }).eq('id', 1);
    return J({ ok: true, bot: me.result.username });
  }

  if (body.action === 'test') {
    const tid = String(body.tenant_id || '');
    const { data: links } = await admin.from('tg_links').select('chat_id').eq('tenant_id', tid).eq('kind', 'team').eq('user_id', user.id);
    if (!links || !links.length) return J({ error: 'not_linked', message: 'Сначала подключите свой Telegram' }, 400);
    for (const l of links) await say(l.chat_id, '✅ Проверка связи из CRM AiBastau. Уведомления будут приходить сюда.');
    return J({ ok: true, sent: links.length });
  }
  return J({ error: 'bad_action' }, 400);

  // ===== обработчики =====

  async function tenantById(id) {
    const { data } = await admin.from('tenants').select('id,name,tz,modules,extra,phone').eq('id', id).maybeSingle();
    return data;
  }

  async function apptRows(tid, date, staffId) {
    let q = admin.from('appts').select('id,date,time,dur,status,price,source,staff_id,client_id,service_id').eq('tenant_id', tid).eq('date', date).neq('status', 'cancel').order('time');
    if (staffId) q = q.eq('staff_id', staffId);
    const { data: appts } = await q;
    if (!appts || !appts.length) return [];
    const ids = (k) => [...new Set(appts.map((a) => a[k]).filter(Boolean))];
    const [cl, sv, st] = await Promise.all([
      admin.from('clients').select('id,name,phone').eq('tenant_id', tid).in('id', ids('client_id').length ? ids('client_id') : ['-']),
      admin.from('services').select('id,name').eq('tenant_id', tid).in('id', ids('service_id').length ? ids('service_id') : ['-']),
      admin.from('staff').select('id,name').eq('tenant_id', tid).in('id', ids('staff_id').length ? ids('staff_id') : ['-'])]);
    const map = (r) => Object.fromEntries((r.data || []).map((x) => [x.id, x]));
    const C = map(cl), S = map(sv), T = map(st);
    return appts.map((a) => ({ ...a, client: C[a.client_id], service: S[a.service_id], staff: T[a.staff_id] }));
  }

  function apptLine(a, withStaff = true) {
    return `${esc(a.time)} · ${esc(a.client ? a.client.name : 'Клиент')} · ${esc(a.service ? a.service.name : 'Услуга')}${withStaff && a.staff ? ' · ' + esc(a.staff.name) : ''}`;
  }

  // Роль человека в бизнесе. Команда AiBastau видит любой бизнес как владелец.
  async function roleIn(tid, uid) {
    const { data: m } = await admin.from('members').select('role,staff_id,name').eq('tenant_id', tid).eq('user_id', uid).maybeSingle();
    if (m) return m;
    const { data: pa } = await admin.from('platform_admins').select('user_id').eq('user_id', uid).maybeSingle();
    return pa ? { role: 'owner', staff_id: null, name: null } : null;
  }

  // Сотрудники бизнеса и команда AiBastau, подключённые к боту, с их ролью.
  async function teamOf(tid) {
    const { data: links } = await admin.from('tg_links').select('chat_id,user_id').eq('tenant_id', tid).eq('kind', 'team');
    if (!links || !links.length) return [];
    const ids = links.map((l) => l.user_id);
    const { data: mem } = await admin.from('members').select('user_id,role,staff_id').eq('tenant_id', tid).in('user_id', ids);
    const M = Object.fromEntries((mem || []).map((m) => [m.user_id, m]));
    const rest = ids.filter((u) => !M[u]);
    if (rest.length) {
      const { data: pas } = await admin.from('platform_admins').select('user_id').in('user_id', rest);
      for (const p of pas || []) M[p.user_id] = { role: 'owner', staff_id: null };
    }
    return links.filter((l) => M[l.user_id]).map((l) => ({ chat_id: l.chat_id, role: M[l.user_id].role, staff_id: M[l.user_id].staff_id }));
  }

  async function onEvent({ ev, tenant_id, appt_id, cert_id }) {
    const tn = await tenantById(tenant_id);
    if (!tn || !(tn.modules && tn.modules.telegram)) return { sent: 0 };
    if (ev === 'cert') return onCert(tn, cert_id);
    const { data: a } = await admin.from('appts').select('*').eq('tenant_id', tenant_id).eq('id', appt_id).maybeSingle();
    if (!a) return { sent: 0 };
    const [cl, sv, st] = await Promise.all([
      a.client_id ? admin.from('clients').select('id,name,phone').eq('tenant_id', tenant_id).eq('id', a.client_id).maybeSingle() : { data: null },
      a.service_id ? admin.from('services').select('name').eq('tenant_id', tenant_id).eq('id', a.service_id).maybeSingle() : { data: null },
      a.staff_id ? admin.from('staff').select('name').eq('tenant_id', tenant_id).eq('id', a.staff_id).maybeSingle() : { data: null }]);
    const c = cl.data, s = sv.data, t = st.data;
    const online = a.source === 'online' || a.source === 'ai';
    const head = ev === 'cancel' ? '❌ <b>Клиент отменил запись</b>' : (online ? '🆕 <b>Новая онлайн-запись</b>' : '🆕 <b>Новая запись к вам</b>');
    const lines = [head,
      `${dayName(a.date)}, ${esc(a.time)}${t ? ' · ' + esc(t.name) : ''}`,
      `${esc(s ? s.name : 'Услуга')} · ${money(a.price)}${a.deposit ? ' (предоплата ' + money(a.deposit) + ')' : ''}`,
      `${esc(c ? c.name : 'Клиент')}${c && c.phone ? ', ' + esc(c.phone) : ''}`,
      `<i>${esc(tn.name)}</i>`];
    const text = lines.join('\n');
    let sent = 0;
    for (const m of await teamOf(tenant_id)) {
      const isBoss = m.role === 'owner' || m.role === 'admin';
      const mine = m.staff_id && m.staff_id === a.staff_id;
      let ok = false;
      if (isBoss) ok = ev === 'cancel' ? flagOn(tn, 'cancel') : (online && flagOn(tn, 'new'));
      else if (mine) ok = flagOn(tn, 'staff');
      if (ok) { await say(m.chat_id, text); sent++; }
    }
    // Клиенту, который подключил бота: подтверждение записи или отмены.
    if (c && flagOn(tn, 'remind')) {
      const { data: cls } = await admin.from('tg_links').select('chat_id').eq('tenant_id', tenant_id).eq('kind', 'client').eq('client_id', c.id);
      for (const l of cls || []) {
        await say(l.chat_id, ev === 'cancel'
          ? `Запись отменена: ${dayName(a.date)}, ${esc(a.time)} · ${esc(s ? s.name : '')}\n<i>${esc(tn.name)}</i>`
          : `✅ Вы записаны: ${dayName(a.date)}, ${esc(a.time)}\n${esc(s ? s.name : '')}${t ? ' · мастер ' + esc(t.name) : ''}\n<i>${esc(tn.name)}</i>\nНапомним за день до визита.`);
        sent++;
      }
    }
    return { sent };
  }

  // Заявка на подарочный сертификат со страницы бизнеса: владельцу и администратору.
  async function onCert(tn, cert_id) {
    if (!flagOn(tn, 'new')) return { sent: 0 };
    const { data: c } = await admin.from('certs').select('*').eq('tenant_id', tn.id).eq('id', String(cert_id || '')).maybeSingle();
    if (!c || c.status !== 'pending') return { sent: 0 };
    const x = c.extra || {};
    const text = ['🎁 <b>Заявка на подарочный сертификат</b>',
      `${money(c.nominal)} · ${esc(c.buyer || 'Покупатель')}${x.buyerPhone ? ', ' + esc(x.buyerPhone) : ''}`,
      c.recipient ? `Кому: ${esc(c.recipient)}` : '',
      'Клиент оплачивает через Kaspi. Когда деньги придут, нажмите «Оплата получена» в разделе «Подарочные сертификаты».',
      `<i>${esc(tn.name)}</i>`].filter(Boolean).join('\n');
    let sent = 0;
    for (const m of await teamOf(tn.id)) {
      if (m.role !== 'owner' && m.role !== 'admin') continue;
      await say(m.chat_id, text, { reply_markup: { inline_keyboard: [[{ text: 'Открыть сертификаты', url: APP + '#b-' + tn.id + '-certs' }]] } });
      sent++;
    }
    return { sent };
  }

  async function onCron() {
    const { data: links } = await admin.from('tg_links').select('tenant_id');
    const tids = [...new Set((links || []).map((l) => l.tenant_id))];
    let sent = 0;
    for (const tid of tids) {
      try { sent += await cronTenant(tid); } catch (e) { console.error('cron', tid, String(e)); }
    }
    await admin.from('tg_sent').delete().lt('at', new Date(Date.now() - 40 * 864e5).toISOString());
    return { tenants: tids.length, sent };
  }

  async function cronTenant(tid) {
    const tn = await tenantById(tid);
    if (!tn || !(tn.modules && tn.modules.telegram)) return 0;
    const { data: rs } = await admin.rpc('rent_state_of', { t: tid });
    if (rs === 'blocked') return 0;
    const now = localNow(tn.tz);
    let sent = 0;
    const team = await teamOf(tid);

    // Отчёт дня владельцу и администратору: с 21:00 по времени бизнеса.
    if (now.hour >= 21 && flagOn(tn, 'report')) {
      const bosses = team.filter((m) => m.role === 'owner' || m.role === 'admin');
      if (bosses.length && await once(`rep:${tid}:${now.date}`)) {
        const { data: all } = await admin.from('appts').select('status,price,source,client_id').eq('tenant_id', tid).eq('date', now.date);
        const { data: pays } = await admin.from('payments').select('amount,type,method').eq('tenant_id', tid).eq('date', now.date);
        const { count: newCl } = await admin.from('clients').select('id', { count: 'exact', head: true }).eq('tenant_id', tid).eq('created_on', now.date);
        const { count: tmr } = await admin.from('appts').select('id', { count: 'exact', head: true }).eq('tenant_id', tid).eq('date', now.tomorrow).eq('status', 'booked');
        const A = all || [], P = pays || [];
        const cnt = (f) => A.filter(f).length;
        const income = P.filter((p) => p.type !== 'expense').reduce((s, p) => s + (p.amount || 0), 0);
        const expense = P.filter((p) => p.type === 'expense').reduce((s, p) => s + (p.amount || 0), 0);
        const by = {}; for (const p of P.filter((p) => p.type !== 'expense')) by[p.method || 'cash'] = (by[p.method || 'cash'] || 0) + (p.amount || 0);
        const MN = { cash: 'наличные', card: 'карта', kaspi: 'Kaspi', cert: 'сертификат', sub: 'абонемент', bonus: 'бонусы' };
        const text = [`📊 <b>Итоги дня, ${dayName(now.date)}</b>`, `<i>${esc(tn.name)}</i>`, '',
          `Выручка: <b>${money(income)}</b>${Object.keys(by).length ? ' (' + Object.entries(by).map(([k, v]) => (MN[k] || k) + ' ' + money(v)).join(', ') + ')' : ''}`,
          expense ? `Расходы: ${money(expense)}` : '',
          `Визитов: ${cnt((a) => a.status === 'paid' || a.status === 'came')} из ${cnt((a) => a.status !== 'cancel')}`,
          cnt((a) => a.status === 'noshow') ? `Не пришли: ${cnt((a) => a.status === 'noshow')}` : '',
          cnt((a) => a.status === 'cancel') ? `Отмены: ${cnt((a) => a.status === 'cancel')}` : '',
          `Онлайн-записей: ${cnt((a) => a.source === 'online' || a.source === 'ai')}`,
          `Новых клиентов: ${newCl || 0}`,
          `На завтра записано: <b>${tmr || 0}</b>`].filter((x) => x !== '').join('\n');
        for (const m of bosses) { await say(m.chat_id, text, { reply_markup: { inline_keyboard: [[{ text: 'Открыть CRM', url: APP }]] } }); sent++; }
      }
    }

    // Мастерам расписание на завтра: с 20:00.
    if (now.hour >= 20 && flagOn(tn, 'staff')) {
      for (const m of team.filter((m) => m.role === 'master' && m.staff_id)) {
        if (!(await once(`sch:${tid}:${m.chat_id}:${now.tomorrow}`))) continue;
        const rows = (await apptRows(tid, now.tomorrow, m.staff_id)).filter((a) => a.status === 'booked');
        await say(m.chat_id, rows.length
          ? `🗓 <b>Ваши записи на завтра, ${dayName(now.tomorrow)}</b>\n` + rows.map((a) => apptLine(a, false)).join('\n')
          : `🗓 На завтра, ${dayName(now.tomorrow)}, записей пока нет.`);
        sent++;
      }
    }

    // Клиентам напоминание за день до визита: с 18:00 (кто записался позже, получит в следующий час).
    if (now.hour >= 18 && flagOn(tn, 'remind')) {
      const { data: cls } = await admin.from('tg_links').select('chat_id,client_id').eq('tenant_id', tid).eq('kind', 'client');
      if (cls && cls.length) {
        const rows = (await apptRows(tid, now.tomorrow)).filter((a) => a.status === 'booked');
        for (const a of rows) {
          for (const l of cls.filter((l) => l.client_id === a.client_id)) {
            if (!(await once(`rem:${tid}:${a.id}:${l.chat_id}`))) continue;
            const text = `⏰ <b>Напоминаем о записи завтра</b>\n${dayName(a.date)}, ${esc(a.time)}\n${esc(a.service ? a.service.name : '')}${a.staff ? ' · мастер ' + esc(a.staff.name) : ''}\n<i>${esc(tn.name)}</i>${tn.phone ? '\nТелефон: ' + esc(tn.phone) : ''}`;
            await say(l.chat_id, text, { reply_markup: { inline_keyboard: [[{ text: 'Перенести или отменить', web_app: { url: APP + '#c-' + tid } }]] } });
            sent++;
          }
        }
      }
    }
    return sent;
  }

  async function onUpdate(u) {
    const msg = u && u.message;
    if (!msg || !msg.chat || msg.chat.type !== 'private' || typeof msg.text !== 'string') return;
    const chat = msg.chat.id;
    const who = [msg.from && msg.from.first_name, msg.from && msg.from.last_name].filter(Boolean).join(' ').slice(0, 80);
    const [cmd, arg = ''] = msg.text.trim().split(/\s+/, 2);
    const c0 = cmd.toLowerCase().replace(/@.*$/, '');

    if (c0 === '/start' && arg.startsWith('t_')) {
      const { data: code } = await admin.from('tg_codes').select('*').eq('code', arg.slice(2)).maybeSingle();
      if (!code || Date.now() - new Date(code.created_at).getTime() > 864e5) {
        return say(chat, 'Ссылка устарела. Откройте в CRM раздел «Telegram-бот» и нажмите «Подключить мой Telegram» ещё раз.');
      }
      const tn = await tenantById(code.tenant_id);
      const mem = await roleIn(code.tenant_id, code.user_id);
      if (!tn || !mem) return say(chat, 'Доступ к этому бизнесу закрыт.');
      await admin.from('tg_links').upsert({ chat_id: chat, tenant_id: code.tenant_id, kind: 'team', user_id: code.user_id, name: mem.name || who });
      await admin.from('tg_codes').delete().eq('code', code.code);
      const boss = mem.role === 'owner' || mem.role === 'admin';
      return say(chat, `✅ Готово! Telegram подключён к «${esc(tn.name)}».\n\n` + (boss
        ? 'Сюда будут приходить новые онлайн-записи, отмены клиентами и итоги дня в 21:00.'
        : 'Сюда будут приходить ваши новые записи и расписание на завтра в 20:00.') +
        '\n\nКоманды: /today записи на сегодня, /tomorrow на завтра, /stop отключить.');
    }

    if (c0 === '/start' && arg.startsWith('c_')) {
      const tok = arg.slice(2);
      if (!/^[0-9a-f-]{36}$/i.test(tok)) return say(chat, 'Ссылка не подходит. Откройте её ещё раз со страницы записи.');
      const { data: c } = await admin.from('clients').select('id,name,tenant_id').eq('anketa_token', tok).maybeSingle();
      if (!c) return say(chat, 'Ссылка не подходит. Откройте её ещё раз со страницы записи.');
      const tn = await tenantById(c.tenant_id);
      if (!tn) return;
      await admin.from('tg_links').upsert({ chat_id: chat, tenant_id: c.tenant_id, kind: 'client', client_id: c.id, name: c.name || who });
      return say(chat, `✅ ${esc((c.name || '').split(' ')[0] || 'Готово')}, напомним о визите в «${esc(tn.name)}» за день. Сюда же придёт подтверждение новых записей.\n\nОтключить: /stop`,
        { reply_markup: { inline_keyboard: [[{ text: 'Мои записи', web_app: { url: APP + '#c-' + c.tenant_id } }]] } });
    }

    if (c0 === '/start' && arg.startsWith('b_')) {
      const tid = arg.slice(2).replace(/[^a-z0-9]/gi, '');
      const tn = await tenantById(tid);
      const { data: pub } = tn ? await admin.rpc('public_tenant', { t: tid }) : { data: null };
      if (!tn || !pub) return say(chat, 'Онлайн-запись сейчас недоступна.');
      return say(chat, `Здравствуйте! Это онлайн-запись в «${esc(tn.name)}».\nВыберите услугу, мастера и время, это займёт минуту.`,
        { reply_markup: { inline_keyboard: [[{ text: '📅 Записаться', web_app: { url: APP + '#c-' + tid } }]] } });
    }

    if (c0 === '/stop') {
      await admin.from('tg_links').delete().eq('chat_id', chat);
      return say(chat, 'Уведомления отключены. Подключить снова можно по ссылке из CRM или со страницы записи.');
    }

    if (c0 === '/today' || c0 === '/tomorrow') {
      const { data: links } = await admin.from('tg_links').select('tenant_id,user_id').eq('chat_id', chat).eq('kind', 'team');
      if (!links || !links.length) return say(chat, 'Эта команда для сотрудников бизнеса. Подключите Telegram в CRM: раздел «Telegram-бот».');
      for (const l of links) {
        const tn = await tenantById(l.tenant_id);
        if (!tn) continue;
        const m = await roleIn(l.tenant_id, l.user_id);
        if (!m) continue;
        const now = localNow(tn.tz); const date = c0 === '/today' ? now.date : now.tomorrow;
        const rows = await apptRows(l.tenant_id, date, m.role === 'master' ? m.staff_id || '-' : null);
        await say(chat, `🗓 <b>${c0 === '/today' ? 'Сегодня' : 'Завтра'}, ${dayName(date)}</b> · ${esc(tn.name)}\n` +
          (rows.length ? rows.map((a) => apptLine(a, m.role !== 'master') + (a.status === 'paid' ? ' ✅' : a.status === 'noshow' ? ' ⛔' : '')).join('\n') : 'Записей нет.'));
      }
      return;
    }

    return say(chat, 'Это бот CRM AiBastau.\n\nВладельцы и мастера подключают его в CRM: раздел «Telegram-бот». Клиенты попадают сюда по ссылке со страницы записи и получают напоминания о визитах.\n\nКоманды: /today, /tomorrow, /stop.');
  }
}
