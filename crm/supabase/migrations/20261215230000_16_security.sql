-- AiBastau CRM, миграция 16: закрываем дыры, найденные проверкой 15.12.2026.
--  1. Онлайн-запись больше не отдаёт постоянный ключ клиента, который уже есть в базе.
--     Вместо него выдаётся разовый ключ только к этой записи (app.client_keys).
--  2. Владелец не может напрямую переписать чужой аккаунт, бизнес или роль владельца в members.
--  3. База проверяет цвет, часы работы, часовой пояс, предоплату и ссылку Kaspi бизнеса
--     (через них можно было вставить скрипт в панель AiBastau или сломать витрину).
--  4. Журнал действий больше не хранит содержимое медкарты, логотипа и ключа анкеты.
--  5. Анкета: только нужные поля, ограничение размера и частоты отправки.
--  6. Лимиты частоты для страниц без входа: по адресу клиента и по бизнесу.
--  7. Номер сертификата: 8 случайных знаков из криптостойкого генератора (было 8 цифр через random()).
--  8. Занятость мастеров отдаётся только начиная со вчерашнего дня.
-- Повторный запуск безопасен.

-- ---------- 6. лимиты частоты ----------
create table if not exists app.rate (
  bucket text not null,
  key text not null,
  win timestamptz not null,
  n int not null default 0,
  primary key (bucket, key, win)
);
alter table app.rate enable row level security;
revoke all on app.rate from public, anon, authenticated;

-- Адрес клиента. cf-connecting-ip ставит Cloudflare перед Supabase, клиент его не подделает.
-- В x-forwarded-for первый адрес может прислать сам клиент, настоящий прокси дописывает в конец.
create or replace function app.client_ip() returns text
language sql stable set search_path = '' as $$
  select coalesce(
    nullif(trim(h->>'cf-connecting-ip'), ''),
    nullif(trim(regexp_replace(coalesce(h->>'x-forwarded-for', ''), '^.*,', '')), ''),
    nullif(trim(h->>'x-real-ip'), ''),
    'unknown')
  from (select coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb as h) x
$$;

-- +1 к счётчику окна; true, пока лимит не превышен. Окна фиксированные: p_secs секунд.
create or replace function app.hit(p_bucket text, p_key text, p_max int, p_secs int) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_secs) * p_secs); c int;
begin
  insert into app.rate as r (bucket, key, win, n) values (p_bucket, left(coalesce(p_key, ''), 200), w, 1)
  on conflict (bucket, key, win) do update set n = r.n + 1
  returning n into c;
  if random() < 0.02 then delete from app.rate where win < now() - interval '2 days'; end if;
  return c <= p_max;
end $$;
revoke all on function app.client_ip() from public, anon, authenticated;
revoke all on function app.hit(text, text, int, int) from public, anon, authenticated;

-- ---------- 7. номер сертификата ----------
-- Алфавит без похожих знаков (нет 0/O, 1/I/L). 32 знака: остаток от байта не даёт перекоса.
create or replace function app.cert_code() returns text
language plpgsql volatile set search_path = '' as $$
declare a text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; b bytea := extensions.gen_random_bytes(8); s text := ''; i int;
begin
  for i in 0..7 loop s := s || substr(a, (get_byte(b, i) % 32) + 1, 1); end loop;
  return 'AB-' || substr(s, 1, 4) || '-' || substr(s, 5, 4);
end $$;
revoke all on function app.cert_code() from public, anon, authenticated;

-- ---------- 1. разовые ключи клиента ----------
-- Ключ видит и отменяет только свою запись. Анкету и Telegram по нему не подключить.
create table if not exists app.client_keys (
  token uuid primary key default gen_random_uuid(),
  tenant_id text not null,
  client_id text not null,
  appt_id text not null,
  name text,
  created_at timestamptz not null default now(),
  foreign key (tenant_id, client_id) references public.clients (tenant_id, id) on delete cascade,
  foreign key (tenant_id, appt_id) references public.appts (tenant_id, id) on delete cascade
);
create index if not exists client_keys_appt on app.client_keys (tenant_id, appt_id);
create index if not exists client_keys_client on app.client_keys (tenant_id, client_id);
alter table app.client_keys enable row level security;
revoke all on app.client_keys from public, anon, authenticated;

create or replace function public.book_online(t text, p_service text, p_staff text, p_date date, p_time text, p_name text, p_phone text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare tn public.tenants; sv public.services; pick text; cid text; aid text := gen_random_uuid()::text; digits text;
        mins int; dep int := 0; pct int; mn int; tok uuid; c record; ip text := app.client_ip(); is_new boolean := false;
begin
  if not app.is_public(t, 'online') then raise exception 'Онлайн-запись сейчас недоступна'; end if;
  select * into tn from public.tenants where id = t;
  select * into sv from public.services where tenant_id = t and id = p_service and active is not false;
  if not found then raise exception 'Услуга не найдена'; end if;
  if p_time !~ '^[0-2][0-9]:[0-5][0-9]$' then raise exception 'Неверное время'; end if;
  if p_date > (now() at time zone tn.tz)::date + 62 then raise exception 'Запись открыта на два месяца вперёд'; end if;
  mins := split_part(p_time, ':', 1)::int * 60 + split_part(p_time, ':', 2)::int;
  digits := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  if length(digits) <> 10 or length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Укажите имя и номер телефона'; end if;
  if not app.hit('book_ip', ip, 10, 3600) or not app.hit('book_ip_day', ip, 30, 86400) then
    raise exception 'Слишком много записей подряд. Попробуйте позже или позвоните нам';
  end if;
  if not app.hit('book_tenant', t, 40, 3600) then
    raise exception 'Сейчас очень много записей. Попробуйте через час или позвоните нам';
  end if;
  if (select count(*) from public.appts a join public.clients cl on cl.tenant_id = a.tenant_id and cl.id = a.client_id
      where a.tenant_id = t and a.source = 'online' and a.created_at > now() - interval '1 day'
        and right(regexp_replace(coalesce(cl.phone, ''), '\D', '', 'g'), 10) = digits) >= 3 then
    raise exception 'С этого номера уже есть несколько записей. Позвоните нам, пожалуйста';
  end if;
  if coalesce(p_staff, '') in ('', 'any') then
    select s.id into pick from public.staff s
     where s.tenant_id = t and s.active is not false and mins = any(app.staff_free(t, s.id, p_service, p_date))
     order by (select count(*) from public.appts a where a.tenant_id = t and a.staff_id = s.id and a.date = p_date), s.name limit 1;
  elsif mins = any(app.staff_free(t, p_staff, p_service, p_date)) then
    pick := p_staff;
  end if;
  if pick is null then raise exception 'Это время уже занято, выберите другое'; end if;
  select cl.id into c from public.clients cl
   where cl.tenant_id = t and right(regexp_replace(coalesce(cl.phone, ''), '\D', '', 'g'), 10) = digits limit 1;
  if c.id is null then
    cid := gen_random_uuid()::text; is_new := true;
    insert into public.clients (tenant_id, id, name, phone, source, tags, bonus)
    values (t, cid, left(trim(p_name), 80), '+7' || digits, 'Онлайн-запись', '{Новый}', 0) returning anketa_token into tok;
  else cid := c.id; end if;
  pct := coalesce((tn.deposit->>'pct')::int, 0); mn := coalesce((tn.deposit->>'min')::int, 0);
  if pct > 0 and coalesce(sv.price, 0) >= mn then dep := round(coalesce(sv.price, 0) * pct / 100.0 / 100.0)::int * 100; end if;
  begin
    insert into public.appts (tenant_id, id, date, time, dur, staff_id, client_id, service_id, price, deposit, status, source, note, extra)
    values (t, aid, p_date, p_time, coalesce(nullif(sv.dur, 0), 30), pick, cid, p_service, coalesce(sv.price, 0), 0, 'booked', 'online',
            case when dep > 0 then 'Ждёт предоплату ' || dep || ' ₸ через Kaspi' else 'Онлайн-запись' end,
            jsonb_build_object('depositDue', dep));
  exception when exclusion_violation then
    raise exception 'Это время только что заняли, выберите другое';
  end;
  -- Номер уже есть в базе: постоянный ключ клиента не отдаём (его знает только сам клиент и салон).
  if not is_new then
    insert into app.client_keys (tenant_id, client_id, appt_id, name) values (t, cid, aid, left(trim(p_name), 80)) returning token into tok;
  end if;
  return jsonb_build_object('id', aid, 'staff_id', pick, 'deposit', dep, 'token', tok,
                            'client_id', case when is_new then cid end, 'signed', not is_new, 'limited', not is_new);
end $$;

create or replace function public.client_appts(token uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.clients; k app.client_keys; tn public.tenants; full_key boolean := true; tid text;
begin
  select * into c from public.clients cl where cl.anketa_token = client_appts.token;
  if found then tid := c.tenant_id;
  else
    select * into k from app.client_keys ck where ck.token = client_appts.token;
    if not found then return null; end if;
    full_key := false; tid := k.tenant_id;
  end if;
  select * into tn from public.tenants where id = tid;
  if not found or app.rent_state(tid) = 'blocked' then return null; end if;
  return jsonb_build_object('tenant_id', tid,
    'client_id', case when full_key then c.id end,
    'name', case when full_key then c.name else coalesce(nullif(k.name, ''), 'Гость') end,
    'bonus', case when full_key then coalesce(c.bonus, 0) else 0 end,
    'signed', case when full_key then coalesce(c.med ? 'signedAt', false) else true end,
    'limited', not full_key,
    'cancelHours', coalesce((tn.extra->>'cancelHours')::int, 3),
    'appts', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'date', a.date, 'time', a.time, 'dur', a.dur,
        'serviceId', a.service_id, 'staffId', a.staff_id, 'service', s.name, 'staff', st.name, 'price', a.price, 'status', a.status)
        order by a.date, a.time)
      from public.appts a
      left join public.services s on s.tenant_id = a.tenant_id and s.id = a.service_id
      left join public.staff st on st.tenant_id = a.tenant_id and st.id = a.staff_id
      where a.tenant_id = tid and a.status in ('booked', 'came') and a.date >= (now() at time zone tn.tz)::date
        and case when full_key
                 then a.client_id = c.id
                      and not exists (select 1 from app.client_keys x where x.tenant_id = a.tenant_id and x.appt_id = a.id)
                 else a.id = k.appt_id end), '[]'::jsonb));
end $$;

create or replace function public.client_cancel(token uuid, p_appt text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare c public.clients; k app.client_keys; tn public.tenants; a public.appts; hrs int; tid text;
begin
  select * into c from public.clients cl where cl.anketa_token = client_cancel.token;
  if found then tid := c.tenant_id;
  else
    select * into k from app.client_keys ck where ck.token = client_cancel.token;
    if not found or k.appt_id is distinct from p_appt then raise exception 'Запись не найдена'; end if;
    tid := k.tenant_id;
  end if;
  select * into tn from public.tenants where id = tid;
  if app.rent_state(tid) = 'blocked' then raise exception 'Онлайн-запись сейчас недоступна'; end if;
  if c.id is not null then
    select * into a from public.appts ap where ap.tenant_id = tid and ap.id = p_appt and ap.client_id = c.id
      and not exists (select 1 from app.client_keys x where x.tenant_id = ap.tenant_id and x.appt_id = ap.id) for update;
  else
    select * into a from public.appts ap where ap.tenant_id = tid and ap.id = p_appt for update;
  end if;
  if not found or a.status <> 'booked' then raise exception 'Эту запись уже нельзя отменить онлайн'; end if;
  hrs := coalesce((tn.extra->>'cancelHours')::int, 3);
  if (a.date + a.time::time) - make_interval(hours => hrs) < (now() at time zone tn.tz) then
    raise exception 'Онлайн отменить можно не позже чем за % ч до визита. Позвоните, пожалуйста', hrs;
  end if;
  update public.appts
     set status = 'cancel',
         extra = coalesce(extra, '{}'::jsonb) || jsonb_build_object('cancelBy', 'client',
                   'cancelAt', to_char(now() at time zone tn.tz, 'YYYY-MM-DD HH24:MI'))
   where tenant_id = a.tenant_id and id = a.id;
  return true;
end $$;

-- ---------- 5. анкета ----------
create or replace function public.anketa_submit(token uuid, p_med jsonb) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare m jsonb;
begin
  if jsonb_typeof(p_med) <> 'object' or length(p_med::text) > 200000 then raise exception 'Анкета заполнена неверно'; end if;
  if coalesce(p_med->>'sig', '') !~ '^data:image/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$' or length(p_med->>'sig') > 150000 then
    raise exception 'Нужна подпись';
  end if;
  if not app.hit('anketa_tok', anketa_submit.token::text, 5, 3600) or not app.hit('anketa_ip', app.client_ip(), 30, 3600) then
    raise exception 'Анкету отправляли слишком часто. Попробуйте через час';
  end if;
  m := jsonb_strip_nulls(jsonb_build_object(
         'allergy', left(p_med->>'allergy', 2000), 'contra', left(p_med->>'contra', 2000),
         'wish', left(p_med->>'wish', 2000), 'sig', p_med->>'sig'));
  update public.clients c
     set med = coalesce(c.med, '{}'::jsonb) || m
               || jsonb_build_object('signedAt', to_char((now() at time zone 'Asia/Atyrau')::date, 'YYYY-MM-DD'), 'online', true, 'consent', true)
   where c.anketa_token = anketa_submit.token and app.rent_state(c.tenant_id) <> 'blocked';
  return found;
end $$;

-- ---------- 7. сертификаты: новый номер, лимиты ----------
create or replace function public.cert_order(t text, p_nominal int, p_name text, p_phone text, p_to text, p_msg text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare digits text; tok uuid := gen_random_uuid(); cid text := gen_random_uuid()::text; cd text; i int := 0;
begin
  if not app.is_public(t, 'certs') then raise exception 'Покупка сертификатов сейчас недоступна'; end if;
  digits := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  if length(digits) <> 10 or length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Укажите имя и номер телефона'; end if;
  if p_nominal is null or p_nominal < 1000 or p_nominal > 1000000 or p_nominal % 500 <> 0 then
    raise exception 'Сумма сертификата от 1 000 до 1 000 000 ₸, кратно 500';
  end if;
  if not app.hit('cert_order_ip', app.client_ip(), 5, 3600) then
    raise exception 'Слишком много заявок подряд. Попробуйте позже или позвоните нам';
  end if;
  if (select count(*) from public.certs c where c.tenant_id = t and c.status = 'pending'
        and right(regexp_replace(coalesce(c.extra->>'buyerPhone', ''), '\D', '', 'g'), 10) = digits) >= 3 then
    raise exception 'С этого номера уже есть неоплаченные заявки. Оплатите их или позвоните нам';
  end if;
  if (select count(*) from public.certs c where c.tenant_id = t and c.status = 'pending' and c.created_on >= current_date - 1) >= 30 then
    raise exception 'Сейчас слишком много заявок. Попробуйте позже или позвоните нам';
  end if;
  loop
    cd := app.cert_code();
    exit when not exists (select 1 from public.certs c where c.tenant_id = t and lower(c.code) = lower(cd));
    i := i + 1; if i > 20 then raise exception 'Не удалось выдать номер, попробуйте ещё раз'; end if;
  end loop;
  insert into public.certs (tenant_id, id, code, nominal, balance, buyer, recipient, expires, status, extra)
  values (t, cid, cd, p_nominal, p_nominal, left(trim(p_name), 80), nullif(left(trim(coalesce(p_to, '')), 80), ''), null, 'pending',
          jsonb_strip_nulls(jsonb_build_object('online', true,
            'buyerPhone', '+7 ' || substr(digits, 1, 3) || ' ' || substr(digits, 4, 3) || ' ' || substr(digits, 7, 2) || ' ' || substr(digits, 9, 2),
            'msg', nullif(left(trim(coalesce(p_msg, '')), 300), ''), 'token', tok::text)));
  return jsonb_build_object('id', cid, 'token', tok, 'nominal', p_nominal);
end $$;

-- Проверка по номеру: теперь с лимитом попыток (была stable sql, поэтому без записи счётчика).
create or replace function public.public_cert(t text, p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r jsonb;
begin
  if not app.is_public(t, 'certs') then return null; end if;
  if not app.hit('cert_check_ip', app.client_ip(), 30, 3600) or not app.hit('cert_check_tenant', t, 300, 3600) then
    raise exception 'Слишком много проверок. Попробуйте через час или позвоните нам';
  end if;
  select jsonb_strip_nulls(jsonb_build_object('id', c.id, 'code', c.code, 'nominal', c.nominal, 'balance', c.balance,
    'expires', c.expires, 'status', coalesce(c.status, 'active'), 'recipient', c.recipient)) into r
  from public.certs c where c.tenant_id = t and lower(c.code) = lower(trim(p_code))
    and coalesce(c.status, 'active') in ('active', 'used') limit 1;
  return r;
end $$;

create or replace function public.public_order(t text, p_service text, p_name text, p_phone text, p_to text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare sv public.services; digits text;
begin
  if not app.is_public(t) then raise exception 'Заказы сейчас недоступны'; end if;
  select * into sv from public.services where tenant_id = t and id = p_service and active is not false;
  if not found then raise exception 'Товар не найден'; end if;
  digits := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  if length(digits) <> 10 or length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Укажите имя и номер телефона'; end if;
  if not app.hit('order_ip', app.client_ip(), 10, 3600) then
    raise exception 'Слишком много заказов подряд. Попробуйте позже или позвоните нам';
  end if;
  if (select count(*) from public.deals d where d.tenant_id = t and d.source = 'shop' and d.created_on >= current_date - 1
      and right(regexp_replace(coalesce(d.phone, ''), '\D', '', 'g'), 10) = digits) >= 5 then
    raise exception 'С этого номера уже есть заказы. Мы свяжемся с вами';
  end if;
  insert into public.deals (tenant_id, title, client_name, phone, amount, stage, source)
  values (t, sv.name || coalesce(' для ' || nullif(left(trim(p_to), 60), ''), ''), left(trim(p_name), 80), '+7' || digits, coalesce(sv.price, 0), 'new', 'shop');
  return true;
end $$;

-- ---------- 8. занятость мастеров ----------
create or replace function public.public_busy(t text, d1 date, d2 date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('staffId', a.staff_id, 'date', a.date, 'time', a.time, 'dur', a.dur)), '[]'::jsonb)
  from public.appts a
  where app.is_public(t, 'online') and a.tenant_id = t and a.status <> 'cancel' and a.staff_id is not null
    and a.date between greatest(d1, current_date - 1) and least(d2, greatest(d1, current_date - 1) + 31)
$$;

-- ---------- 4. журнал без медкарты ----------
create or replace function app.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o jsonb; n jsonb; d jsonb := '{}'; k text; uid uuid := auth.uid(); nm text; tid text; rid text;
begin
  o := case when TG_OP <> 'INSERT' then to_jsonb(old) end;
  n := case when TG_OP <> 'DELETE' then to_jsonb(new) end;
  tid := coalesce(n->>'tenant_id', o->>'tenant_id'); rid := coalesce(n->>'id', o->>'id');
  if not exists (select 1 from public.tenants where id = tid) then return null; end if;   -- бизнес удаляется целиком
  if TG_OP = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      if k not in ('created_at', 'start_min', 'tenant_id', 'id') and (o->k) is distinct from (n->k) then
        if k in ('med', 'logo', 'anketa_token') then
          -- только факт изменения, без содержимого (медкарта, подпись, фото, ключ)
          d := d || jsonb_build_object(k, jsonb_build_array(
                 case when coalesce(jsonb_typeof(o->k), 'null') = 'null' then null else '…' end,
                 case when coalesce(jsonb_typeof(n->k), 'null') = 'null' then null else '…' end));
        else
          d := d || jsonb_build_object(k, jsonb_build_array(o->k, n->k));
        end if;
      end if;
    end loop;
    if d = '{}'::jsonb then return null; end if;
  elsif TG_OP = 'DELETE' then d := o - 'extra' - 'med' - 'logo' - 'anketa_token';
  else d := n - 'extra' - 'med' - 'logo' - 'anketa_token'; end if;
  if uid is not null then
    select coalesce(nullif(m.name, ''), m.phone, m.role) into nm from public.members m where m.user_id = uid and m.tenant_id = tid;
    if nm is null and app.is_platform_admin() then nm := 'AiBastau'; end if;
  end if;
  insert into public.audit (tenant_id, user_id, who, tbl, row_id, action, data)
  values (tid, uid, coalesce(nm, case when uid is null then 'Клиент онлайн' else 'Сотрудник' end), TG_TABLE_NAME, rid, lower(TG_OP), d);
  return null;
end $$;
revoke all on function app.audit_row() from public, anon, authenticated;

-- Уже записанное: убрать содержимое медкарты и ключи из журнала.
update public.audit
   set data = (data - 'anketa_token')
              || case when data ? 'med' then jsonb_build_object('med', jsonb_build_array('…', '…')) else '{}'::jsonb end
 where tbl = 'clients' and (data ? 'med' or data ? 'anketa_token');

-- ---------- 2. members: только через функцию users ----------
create or replace function app.members_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') and not app.is_platform_admin() then
    if TG_OP = 'DELETE' then
      if old.role = 'owner' then raise exception 'Доступ владельца меняет AiBastau'; end if;
      return old;
    end if;
    if new.user_id is distinct from old.user_id or new.tenant_id is distinct from old.tenant_id then
      raise exception 'Доступ нельзя перенести на другой аккаунт или бизнес';
    end if;
    if new.role is distinct from old.role and (old.role = 'owner' or new.role = 'owner') then
      raise exception 'Доступ владельца меняет AiBastau';
    end if;
  end if;
  return coalesce(new, old);
end $$;
revoke all on function app.members_guard() from public, anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'members_guard' and tgrelid = 'public.members'::regclass) then
    create trigger members_guard before update or delete on public.members for each row execute function app.members_guard();
  end if;
end $$;

-- ---------- 3. настройки бизнеса и сотрудников ----------
create or replace function app.tenants_valid() returns trigger
language plpgsql set search_path = '' as $$
declare x jsonb;
begin
  if coalesce(new.color, '') <> '' and new.color !~ '^#[0-9a-fA-F]{3,8}$' then
    raise exception 'Цвет укажите в виде #RRGGBB';
  end if;
  if jsonb_typeof(new.hours) is distinct from 'object'
     or jsonb_typeof(new.hours->'from') is distinct from 'number' or jsonb_typeof(new.hours->'to') is distinct from 'number'
     or (new.hours->>'from')::numeric not between 0 and 24 or (new.hours->>'to')::numeric not between 0 and 24 then
    raise exception 'Часы работы укажите числами от 0 до 24';
  end if;
  begin
    perform now() at time zone new.tz;
  exception when others then
    raise exception 'Неизвестный часовой пояс: %', new.tz;
  end;
  if new.deposit is not null and jsonb_typeof(new.deposit) <> 'null' then
    if jsonb_typeof(new.deposit) <> 'object'
       or coalesce(jsonb_typeof(new.deposit->'pct'), 'number') not in ('number', 'null')
       or coalesce(jsonb_typeof(new.deposit->'min'), 'number') not in ('number', 'null')
       or coalesce((new.deposit->>'pct')::numeric, 0) not between 0 and 100
       or coalesce((new.deposit->>'min')::numeric, 0) < 0 then
      raise exception 'Предоплата: процент от 0 до 100 и сумма от 0';
    end if;
  end if;
  if coalesce(new.extra->>'kaspiLink', '') <> '' and (new.extra->>'kaspiLink') !~* '^https://(pay\.)?kaspi\.kz/[^\s"''<>]*$' then
    raise exception 'Ссылка Kaspi должна начинаться с https://pay.kaspi.kz/ или https://kaspi.kz/';
  end if;
  foreach x in array array[new.extra->'cancelHours', new.extra->'certDays'] loop
    if x is not null and jsonb_typeof(x) <> 'null' and (x #>> '{}') !~ '^\d{1,4}$' then
      raise exception 'Срок отмены и срок сертификата укажите целым числом';
    end if;
  end loop;
  if new.extra ? 'certNoms' and jsonb_typeof(new.extra->'certNoms') <> 'null' and (jsonb_typeof(new.extra->'certNoms') <> 'array'
     or exists (select 1 from jsonb_array_elements(new.extra->'certNoms') e where jsonb_typeof(e) <> 'number')) then
    raise exception 'Суммы сертификатов укажите числами';
  end if;
  return new;
end $$;
revoke all on function app.tenants_valid() from public, anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'tenants_valid' and tgrelid = 'public.tenants'::regclass) then
    create trigger tenants_valid before insert or update on public.tenants for each row execute function app.tenants_valid();
  end if;
  if not exists (select 1 from pg_constraint where conname = 'staff_color_chk' and conrelid = 'public.staff'::regclass) then
    alter table public.staff add constraint staff_color_chk check (color is null or color = '' or color ~ '^#[0-9a-fA-F]{3,8}$');
  end if;
end $$;

-- ---------- права на функции ----------
do $$
declare f text;
begin
  foreach f in array array['public.book_online(text, text, text, date, text, text, text)', 'public.client_appts(uuid)',
    'public.client_cancel(uuid, text)', 'public.anketa_submit(uuid, jsonb)', 'public.cert_order(text, int, text, text, text, text)',
    'public.public_cert(text, text)', 'public.public_order(text, text, text, text, text)', 'public.public_busy(text, date, date)'] loop
    execute 'revoke all on function ' || f || ' from public';
    execute 'grant execute on function ' || f || ' to anon, authenticated';
  end loop;
end $$;
