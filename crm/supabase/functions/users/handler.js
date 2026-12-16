// Функция users: аккаунты для входа в панель.
// bootstrap: первый администратор AiBastau (по коду первого запуска)
// create:    добавить владельца (только AiBastau), администратора или мастера (AiBastau или владелец)
// reset:     сменить пароль сотруднику; remove: убрать доступ
// team_list / team_add / team_remove: команда AiBastau (только для её участников)
// Правило безопасности: владелец меняет пароль только тем аккаунтам, которые сам создал в своём бизнесе
// и которые больше никуда не входят. Чужой существующий аккаунт можно добавить, но его пароль не трогаем.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
export const phoneEmail = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '8') d = '7' + d.slice(1); if (d.length === 10) d = '7' + d; return d.length === 11 ? d + '@u.aibastau.kz' : null; };

async function ensureUser(admin, email, password, name, appMeta) {
  const { data: found } = await admin.rpc('admin_user_id', { p_email: email });
  if (found) return { id: found, existed: true };
  if (String(password || '').length < 8) return { error: 'Пароль для нового входа: не меньше 8 символов' };
  // app_metadata меняет только служебный ключ, сам пользователь не может: по нему видно, какой бизнес создал аккаунт.
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name: name || '' }, app_metadata: appMeta || {} });
  if (error) return { error: error.message };
  return { id: data.user.id, existed: false };
}

export async function handle(req, env, createClient) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return J({ error: 'POST only' }, 405);
  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  let b; try { b = await req.json(); } catch { return J({ error: 'Неверный запрос' }, 400); }
  const password = String(b.password || '');

  if (b.action === 'bootstrap') {
    let code = env.BOOTSTRAP_CODE || '';
    if (!code) { const { data } = await admin.rpc('bootstrap_code'); code = data || ''; }
    if (!code || String(b.code || '').trim() !== code) return J({ error: 'Неверный код первого запуска' }, 403);
    const { count } = await admin.from('platform_admins').select('user_id', { count: 'exact', head: true });
    if ((count || 0) > 0) return J({ error: 'Первый запуск уже выполнен. Войдите по номеру и паролю' }, 409);
    const email = phoneEmail(b.phone); if (!email) return J({ error: 'Проверьте номер телефона' }, 400);
    if (password.length < 8) return J({ error: 'Пароль: не меньше 8 символов' }, 400);
    const u = await ensureUser(admin, email, password, b.name); if (u.error) return J({ error: u.error }, 400);
    if (u.existed) await admin.auth.admin.updateUserById(u.id, { password });
    const { error } = await admin.from('platform_admins').insert({ user_id: u.id }); if (error) return J({ error: error.message }, 400);
    return J({ ok: true });
  }

  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: ud, error: ue } = await admin.auth.getUser(token);
  if (ue || !ud || !ud.user) return J({ error: 'Войдите заново' }, 401);
  const me = ud.user.id;
  const { data: adm } = await admin.from('platform_admins').select('user_id').eq('user_id', me).maybeSingle();
  const isAdmin = !!adm;
  // Команда AiBastau: кто управляет всей платформой (видит все бизнесы, заводит новые, меняет тарифы).
  if (String(b.action || '').startsWith('team_')) {
    if (!isAdmin) return J({ error: 'Командой AiBastau управляет администратор AiBastau' }, 403);
    if (b.action === 'team_list') {
      const { data: rows } = await admin.from('platform_admins').select('user_id,created_at').order('created_at');
      const team = [];
      for (const r of rows || []) {
        const { data } = await admin.auth.admin.getUserById(r.user_id);
        const u = data && data.user;
        team.push({ user_id: r.user_id, name: (u && u.user_metadata && u.user_metadata.name) || '', phone: u ? String(u.email || '').split('@')[0] : '', created_at: r.created_at });
      }
      return J({ team, me });
    }
    if (b.action === 'team_add') {
      const email = phoneEmail(b.phone); if (!email) return J({ error: 'Проверьте номер телефона' }, 400);
      const u = await ensureUser(admin, email, password, b.name); if (u.error) return J({ error: u.error }, 400);
      const { error } = await admin.from('platform_admins').upsert({ user_id: u.id }, { onConflict: 'user_id', ignoreDuplicates: true });
      if (error) return J({ error: error.message }, 400);
      return J({ ok: true, existed: u.existed });
    }
    if (b.action === 'team_remove') {
      const uid = String(b.user_id || '');
      if (uid === me) return J({ error: 'Себя убрать нельзя' }, 400);
      const { count } = await admin.from('platform_admins').select('user_id', { count: 'exact', head: true });
      if ((count || 0) <= 1) return J({ error: 'В команде должен остаться хотя бы один человек' }, 400);
      const { error } = await admin.from('platform_admins').delete().eq('user_id', uid);
      if (error) return J({ error: error.message }, 400);
      return J({ ok: true });
    }
    return J({ error: 'Неизвестное действие' }, 400);
  }

  const tid = String(b.tenant_id || '');
  const { data: mine } = await admin.from('members').select('role').eq('user_id', me).eq('tenant_id', tid).maybeSingle();
  if (!isAdmin && !(mine && mine.role === 'owner')) return J({ error: 'Доступами управляет владелец бизнеса' }, 403);
  const { data: t } = await admin.from('tenants').select('id').eq('id', tid).maybeSingle();
  if (!t) return J({ error: 'Бизнес не найден' }, 404);

  if (b.action === 'create') {
    const role = String(b.role || '');
    if (!['owner', 'admin', 'master'].includes(role)) return J({ error: 'Выберите роль' }, 400);
    if (role === 'owner' && !isAdmin) return J({ error: 'Владельца назначает AiBastau' }, 403);
    const email = phoneEmail(b.phone); if (!email) return J({ error: 'Проверьте номер телефона' }, 400);
    let staff_id = null;
    if (role === 'master') {
      staff_id = String(b.staff_id || '');
      const { data: st } = await admin.from('staff').select('id').eq('tenant_id', tid).eq('id', staff_id).maybeSingle();
      if (!st) return J({ error: 'Выберите сотрудника из списка' }, 400);
    }
    const u = await ensureUser(admin, email, password, b.name, { tenant: tid }); if (u.error) return J({ error: u.error }, 400);
    if (u.existed) {
      // Номер уже входит в AiBastau: пароль не меняем; владельца этим путём не переназначить и не понизить.
      const { data: cur } = await admin.from('members').select('role').eq('user_id', u.id).eq('tenant_id', tid).maybeSingle();
      if (cur && cur.role === 'owner' && !isAdmin) return J({ error: 'Доступ владельца меняет AiBastau' }, 403);
    }
    const { error } = await admin.from('members').upsert({ user_id: u.id, tenant_id: tid, role, staff_id, name: b.name || null, phone: b.phone || null });
    if (error) return J({ error: error.message }, 400);
    return J({ ok: true, existed: u.existed });
  }

  const uid = String(b.user_id || '');
  const { data: m } = await admin.from('members').select('role').eq('user_id', uid).eq('tenant_id', tid).maybeSingle();
  if (!m) return J({ error: 'Сотрудник не найден' }, 404);
  if (m.role === 'owner' && !isAdmin) return J({ error: 'Доступ владельца меняет AiBastau' }, 403);

  if (b.action === 'reset') {
    if (password.length < 8) return J({ error: 'Пароль: не меньше 8 символов' }, 400);
    const { data: tadm } = await admin.from('platform_admins').select('user_id').eq('user_id', uid).maybeSingle();
    if (tadm) return J({ error: 'Пароль сотрудника AiBastau меняет только он сам' }, 403);
    if (!isAdmin) {
      const { data: au } = await admin.auth.admin.getUserById(uid);
      const target = au && au.user;
      const createdHere = !!(target && target.app_metadata && target.app_metadata.tenant === tid);
      const { data: elsewhere } = await admin.from('members').select('tenant_id').eq('user_id', uid).neq('tenant_id', tid);
      if (!createdHere || (elsewhere && elsewhere.length)) {
        return J({ error: 'Этот сотрудник входит в AiBastau со своим паролем. Он меняет пароль сам в разделе «Мой пароль», а если забыл, напишите в AiBastau' }, 403);
      }
    }
    const { error } = await admin.auth.admin.updateUserById(uid, { password });
    if (error) return J({ error: error.message }, 400);
    return J({ ok: true });
  }
  if (b.action === 'remove') {
    const { error } = await admin.from('members').delete().eq('user_id', uid).eq('tenant_id', tid);
    if (error) return J({ error: error.message }, 400);
    return J({ ok: true });
  }
  return J({ error: 'Неизвестное действие' }, 400);
}
