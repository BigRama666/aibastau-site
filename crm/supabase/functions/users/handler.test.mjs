// Проверки функции users на поддельном Supabase в памяти: node --test crm/supabase/functions/users/handler.test.mjs
// Главное: владелец бизнеса не может сменить пароль чужому аккаунту (так раньше можно было войти под AiBastau).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, phoneEmail } from './handler.js';

function fakeSupabase() {
  const db = { users: new Map(), members: [], platform_admins: [], tenants: [{ id: 'relax' }, { id: 'other' }], staff: [{ tenant_id: 'relax', id: 's1' }, { tenant_id: 'other', id: 's1' }] };
  const passwords = new Map(); const tokens = new Map(); let seq = 0;
  const addUser = (phone, password, appMeta = {}) => {
    const id = `u${++seq}`; const user = { id, email: phoneEmail(phone), app_metadata: appMeta, user_metadata: {} };
    db.users.set(id, user); passwords.set(id, password); tokens.set(`tok-${id}`, id); return id;
  };
  class Q {
    constructor(table) { this.t = table; this.f = []; this.op = 'select'; this.opts = {}; }
    select(_cols, opts) { this.opts = opts || {}; return this; }
    eq(k, v) { this.f.push((r) => r[k] === v); return this; }
    neq(k, v) { this.f.push((r) => r[k] !== v); return this; }
    order() { return this; }
    delete() { this.op = 'delete'; return this; }
    insert(row) { db[this.t].push({ ...row }); return Promise.resolve({ error: null }); }
    upsert(row) {
      const keys = this.t === 'members' ? ['user_id', 'tenant_id'] : ['user_id'];
      const i = db[this.t].findIndex((r) => keys.every((k) => r[k] === row[k]));
      if (i >= 0) db[this.t][i] = { ...db[this.t][i], ...row }; else db[this.t].push({ ...row });
      return Promise.resolve({ error: null });
    }
    rows() { return db[this.t].filter((r) => this.f.every((fn) => fn(r))); }
    maybeSingle() { return Promise.resolve({ data: this.rows()[0] || null, error: null }); }
    then(res, rej) {
      let out;
      if (this.op === 'delete') { const keep = db[this.t].filter((r) => !this.f.every((fn) => fn(r))); db[this.t] = keep; out = { error: null }; }
      else if (this.opts.head) out = { count: this.rows().length, error: null };
      else out = { data: this.rows(), error: null };
      return Promise.resolve(out).then(res, rej);
    }
  }
  const admin = {
    from: (t) => new Q(t),
    rpc: async (name, args) => {
      if (name === 'admin_user_id') { for (const u of db.users.values()) if (u.email === args.p_email) return { data: u.id }; return { data: null }; }
      return { data: null };
    },
    auth: {
      getUser: async (tok) => { const id = tokens.get(tok); return id ? { data: { user: db.users.get(id) }, error: null } : { data: null, error: { message: 'bad' } }; },
      admin: {
        createUser: async ({ email, password, app_metadata }) => {
          const id = `u${++seq}`; const user = { id, email, app_metadata: app_metadata || {}, user_metadata: {} };
          db.users.set(id, user); passwords.set(id, password); tokens.set(`tok-${id}`, id); return { data: { user }, error: null };
        },
        updateUserById: async (id, { password }) => { passwords.set(id, password); return { error: null }; },
        getUserById: async (id) => ({ data: { user: db.users.get(id) || null }, error: null }),
      },
    },
  };
  return { db, passwords, addUser, createClient: () => admin };
}

const call = async (sb, tokenOf, body) => {
  const req = new Request('https://x/functions/v1/users', { method: 'POST', headers: { Authorization: `Bearer tok-${tokenOf}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const res = await handle(req, { SUPABASE_URL: 'x', SUPABASE_SERVICE_ROLE_KEY: 'y' }, sb.createClient);
  return { status: res.status, body: await res.json() };
};

function world() {
  const sb = fakeSupabase();
  const adminId = sb.addUser('+77010000000', 'admin-pass');            // AiBastau
  sb.db.platform_admins.push({ user_id: adminId });
  const ownerA = sb.addUser('+77011111111', 'owner-a-pass');
  const ownerB = sb.addUser('+77012222222', 'owner-b-pass');
  sb.db.members.push({ user_id: ownerA, tenant_id: 'relax', role: 'owner' }, { user_id: ownerB, tenant_id: 'other', role: 'owner' });
  return { sb, adminId, ownerA, ownerB };
}

test('владелец может добавить существующий аккаунт, но пароль не меняется', async () => {
  const { sb, adminId, ownerA } = world();
  const r = await call(sb, ownerA, { action: 'create', tenant_id: 'relax', role: 'master', staff_id: 's1', phone: '+7 701 000 00 00', name: 'X', password: 'hacker-pass' });
  assert.equal(r.status, 200); assert.equal(r.body.existed, true);
  assert.equal(sb.passwords.get(adminId), 'admin-pass');
});

test('владелец не может сменить пароль аккаунту AiBastau (захват платформы)', async () => {
  const { sb, adminId, ownerA } = world();
  await call(sb, ownerA, { action: 'create', tenant_id: 'relax', role: 'master', staff_id: 's1', phone: '+77010000000', name: 'X' });
  const r = await call(sb, ownerA, { action: 'reset', tenant_id: 'relax', user_id: adminId, password: 'hacker-pass' });
  assert.equal(r.status, 403);
  assert.equal(sb.passwords.get(adminId), 'admin-pass');
});

test('владелец не может сменить пароль чужому существующему аккаунту', async () => {
  const { sb, ownerA, ownerB } = world();
  await call(sb, ownerA, { action: 'create', tenant_id: 'relax', role: 'admin', phone: '+77012222222', name: 'B' });
  const r = await call(sb, ownerA, { action: 'reset', tenant_id: 'relax', user_id: ownerB, password: 'hacker-pass' });
  assert.equal(r.status, 403);
  assert.equal(sb.passwords.get(ownerB), 'owner-b-pass');
});

test('владелец меняет пароль сотруднику, которого сам создал', async () => {
  const { sb, ownerA } = world();
  const c = await call(sb, ownerA, { action: 'create', tenant_id: 'relax', role: 'master', staff_id: 's1', phone: '+77013333333', name: 'Мастер', password: 'first-pass' });
  assert.equal(c.status, 200); assert.equal(c.body.existed, false);
  const uid = sb.db.members.find((m) => m.tenant_id === 'relax' && m.role === 'master').user_id;
  assert.equal(sb.db.users.get(uid).app_metadata.tenant, 'relax');
  const r = await call(sb, ownerA, { action: 'reset', tenant_id: 'relax', user_id: uid, password: 'second-pass' });
  assert.equal(r.status, 200); assert.equal(sb.passwords.get(uid), 'second-pass');
});

test('если сотрудник работает ещё в другом бизнесе, его пароль владелец не меняет', async () => {
  const { sb, ownerA, ownerB } = world();
  await call(sb, ownerA, { action: 'create', tenant_id: 'relax', role: 'master', staff_id: 's1', phone: '+77014444444', name: 'М', password: 'first-pass' });
  const uid = sb.db.members.find((m) => m.tenant_id === 'relax' && m.role === 'master').user_id;
  await call(sb, ownerB, { action: 'create', tenant_id: 'other', role: 'master', staff_id: 's1', phone: '+77014444444', name: 'М' });
  const r = await call(sb, ownerA, { action: 'reset', tenant_id: 'relax', user_id: uid, password: 'hacker-pass' });
  assert.equal(r.status, 403); assert.equal(sb.passwords.get(uid), 'first-pass');
});

test('владелец не может переназначить или понизить другого владельца через «Дать доступ»', async () => {
  const { sb, ownerA } = world();
  const co = sb.addUser('+77015555555', 'co-pass');
  sb.db.members.push({ user_id: co, tenant_id: 'relax', role: 'owner' });
  const r = await call(sb, ownerA, { action: 'create', tenant_id: 'relax', role: 'master', staff_id: 's1', phone: '+77015555555', name: 'Co' });
  assert.equal(r.status, 403);
  assert.equal(sb.db.members.find((m) => m.user_id === co).role, 'owner');
});

test('AiBastau меняет пароль сотруднику бизнеса, но не другому сотруднику AiBastau', async () => {
  const { sb, adminId, ownerA } = world();
  const r1 = await call(sb, adminId, { action: 'reset', tenant_id: 'relax', user_id: ownerA, password: 'new-owner-pass' });
  assert.equal(r1.status, 200); assert.equal(sb.passwords.get(ownerA), 'new-owner-pass');
  const admin2 = sb.addUser('+77016666666', 'admin2-pass'); sb.db.platform_admins.push({ user_id: admin2 });
  sb.db.members.push({ user_id: admin2, tenant_id: 'relax', role: 'admin' });
  const r2 = await call(sb, adminId, { action: 'reset', tenant_id: 'relax', user_id: admin2, password: 'x-pass-123' });
  assert.equal(r2.status, 403); assert.equal(sb.passwords.get(admin2), 'admin2-pass');
});

test('мастер или администратор не управляет доступами', async () => {
  const { sb, ownerA } = world();
  await call(sb, ownerA, { action: 'create', tenant_id: 'relax', role: 'admin', phone: '+77017777777', name: 'Адм', password: 'adm-pass-1' });
  const adm = sb.db.members.find((m) => m.role === 'admin').user_id;
  const r = await call(sb, adm, { action: 'create', tenant_id: 'relax', role: 'admin', phone: '+77018888888', name: 'Y', password: 'y-pass-123' });
  assert.equal(r.status, 403);
});
