-- AiBastau CRM, миграция 5: страница клиента без входа.
-- Витрина, занятость мастеров, онлайн-запись, анкета, сертификаты и заказы идут только через эти функции.

create or replace function app.is_public(t text, need text default 'any') returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tenants tn where tn.id = t and app.rent_state(t) <> 'blocked'
    and case need when 'online' then coalesce((tn.modules->>'online')::boolean, false)
                  when 'certs' then coalesce((tn.modules->>'certs')::boolean, false)
                  else coalesce((tn.modules->>'online')::boolean, false) or coalesce((tn.modules->>'shop')::boolean, false)
                       or coalesce((tn.modules->>'certs')::boolean, false) end)
$$;

create or replace function public.public_tenant(t text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tenant', jsonb_strip_nulls(jsonb_build_object('id', tn.id, 'name', tn.name, 'niche', tn.niche, 'city', tn.city, 'phone', tn.phone,
       'color', tn.color, 'logo', nullif(tn.logo, ''), 'hours', tn.hours, 'deposit', tn.deposit, 'modules', tn.modules, 'tz', tn.tz, 'status', 'active')),
    'services', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', s.id, 'cat', s.cat, 'name', s.name, 'price', s.price, 'dur', s.dur)) order by s.cat, s.name)
       from public.services s where s.tenant_id = t and s.active is not false), '[]'::jsonb),
    'staff', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', st.id, 'name', st.name, 'role', st.role, 'days', st.days,
       'from', st.work_from, 'to', st.work_to, 'svcs', st.svcs, 'color', st.color)) order by st.name)
       from public.staff st where st.tenant_id = t and st.active is not false), '[]'::jsonb),
    'reviews', coalesce((select jsonb_agg(x.j) from (select jsonb_build_object('id', r.id, 'clientName', split_part(coalesce(r.client_name, ''), ' ', 1),
       'rating', r.rating, 'text', r.body, 'date', r.date) j from public.reviews r where r.tenant_id = t and r.rating is not null
       order by r.date desc nulls last limit 20) x), '[]'::jsonb))
  from public.tenants tn where tn.id = t and app.is_public(t)
$$;

-- Занятое время мастеров (без имён клиентов), чтобы страница показала свободные окна.
create or replace function public.public_busy(t text, d1 date, d2 date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('staffId', a.staff_id, 'date', a.date, 'time', a.time, 'dur', a.dur)), '[]'::jsonb)
  from public.appts a
  where app.is_public(t, 'online') and a.tenant_id = t and a.status <> 'cancel' and a.staff_id is not null
    and a.date between d1 and least(d2, d1 + 31)
$$;

create or replace function public.public_catalog() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', tn.id, 'name', tn.name, 'niche', tn.niche, 'city', tn.city,
    'color', tn.color, 'logo', nullif(tn.logo, ''), 'modules', tn.modules, 'deposit', tn.deposit, 'status', 'active')) order by tn.name), '[]'::jsonb)
  from public.tenants tn where app.is_public(tn.id)
$$;

-- Свободные минуты мастера на день по тем же правилам, что и в панели.
create or replace function app.staff_free(t text, p_staff text, p_service text, p_date date) returns int[]
language plpgsql stable security definer set search_path = '' as $$
declare tn public.tenants; st public.staff; sv public.services; d int; f int; e int; m int; nowm int := -1; res int[] := '{}';
begin
  select * into tn from public.tenants where id = t;
  select * into st from public.staff where tenant_id = t and id = p_staff and active is not false;
  if not found then return res; end if;
  select * into sv from public.services where tenant_id = t and id = p_service and active is not false;
  if not found then return res; end if;
  if st.svcs is not null and cardinality(st.svcs) > 0 and not (p_service = any(st.svcs)) then return res; end if;
  if st.days is not null and not (extract(dow from p_date)::int = any(st.days)) then return res; end if;
  d := coalesce(nullif(sv.dur, 0), 30);
  f := coalesce(nullif(st.work_from, 0), (tn.hours->>'from')::int, 9) * 60;
  e := coalesce(nullif(st.work_to, 0), (tn.hours->>'to')::int, 21) * 60;
  if p_date < (now() at time zone tn.tz)::date then return res; end if;
  if p_date = (now() at time zone tn.tz)::date then
    nowm := extract(hour from now() at time zone tn.tz)::int * 60 + extract(minute from now() at time zone tn.tz)::int;
  end if;
  m := f;
  while m + d <= e loop
    if m > nowm and not exists (select 1 from public.appts a where a.tenant_id = t and a.staff_id = p_staff and a.date = p_date
         and a.status <> 'cancel' and m < a.start_min + coalesce(nullif(a.dur, 0), 30) and m + d > a.start_min) then
      res := res || m;
    end if;
    m := m + 30;
  end loop;
  return res;
end $$;

create or replace function public.book_online(t text, p_service text, p_staff text, p_date date, p_time text, p_name text, p_phone text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare tn public.tenants; sv public.services; pick text; cid text; aid text := gen_random_uuid()::text; digits text;
        mins int; dep int := 0; pct int; mn int; tok uuid; med jsonb; c record;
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
  select cl.id, cl.anketa_token, cl.med into c from public.clients cl
   where cl.tenant_id = t and right(regexp_replace(coalesce(cl.phone, ''), '\D', '', 'g'), 10) = digits limit 1;
  if c.id is null then
    cid := gen_random_uuid()::text;
    insert into public.clients (tenant_id, id, name, phone, source, tags, bonus)
    values (t, cid, left(trim(p_name), 80), '+7' || digits, 'Онлайн-запись', '{Новый}', 0) returning anketa_token into tok;
  else cid := c.id; tok := c.anketa_token; med := c.med; end if;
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
  return jsonb_build_object('id', aid, 'staff_id', pick, 'client_id', cid, 'deposit', dep, 'token', tok,
                            'signed', coalesce(med ? 'signedAt', false));
end $$;

create or replace function public.anketa_get(token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tenant', jsonb_strip_nulls(jsonb_build_object('id', tn.id, 'name', tn.name, 'niche', tn.niche, 'logo', nullif(tn.logo, ''), 'color', tn.color,
       'modules', tn.modules, 'phone', tn.phone, 'city', tn.city, 'hours', tn.hours, 'status', 'active')),
    'client', jsonb_build_object('name', c.name), 'signed', coalesce(c.med ? 'signedAt', false), 'signedAt', c.med->>'signedAt')
  from public.clients c join public.tenants tn on tn.id = c.tenant_id
  where c.anketa_token = token and app.rent_state(tn.id) <> 'blocked'
$$;

create or replace function public.anketa_submit(token uuid, p_med jsonb) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if jsonb_typeof(p_med) <> 'object' or length(p_med::text) > 300000 then raise exception 'Анкета заполнена неверно'; end if;
  if coalesce(p_med->>'sig', '') !~ '^data:image/(png|webp|jpeg);base64,' then raise exception 'Нужна подпись'; end if;
  update public.clients c
     set med = coalesce(c.med, '{}'::jsonb) || (p_med - 'signedAt' - 'online')
               || jsonb_build_object('signedAt', to_char((now() at time zone 'Asia/Atyrau')::date, 'YYYY-MM-DD'), 'online', true, 'consent', true)
   where c.anketa_token = token and app.rent_state(c.tenant_id) <> 'blocked';
  return found;
end $$;

create or replace function public.public_cert(t text, p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', c.id, 'code', c.code, 'nominal', c.nominal, 'balance', c.balance,
    'expires', c.expires, 'status', c.status, 'recipient', c.recipient))
  from public.certs c where app.is_public(t, 'certs') and c.tenant_id = t and lower(c.code) = lower(trim(p_code)) limit 1
$$;

create or replace function public.public_order(t text, p_service text, p_name text, p_phone text, p_to text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare sv public.services; digits text;
begin
  if not app.is_public(t) then raise exception 'Заказы сейчас недоступны'; end if;
  select * into sv from public.services where tenant_id = t and id = p_service and active is not false;
  if not found then raise exception 'Товар не найден'; end if;
  digits := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  if length(digits) <> 10 or length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Укажите имя и номер телефона'; end if;
  if (select count(*) from public.deals d where d.tenant_id = t and d.source = 'shop' and d.created_on >= current_date - 1
      and right(regexp_replace(coalesce(d.phone, ''), '\D', '', 'g'), 10) = digits) >= 5 then
    raise exception 'С этого номера уже есть заказы. Мы свяжемся с вами';
  end if;
  insert into public.deals (tenant_id, title, client_name, phone, amount, stage, source)
  values (t, sv.name || coalesce(' для ' || nullif(left(trim(p_to), 60), ''), ''), left(trim(p_name), 80), '+7' || digits, coalesce(sv.price, 0), 'new', 'shop');
  return true;
end $$;

-- Для функции users: найти аккаунт по служебной почте. Только служебный ключ.
create or replace function public.admin_user_id(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1
$$;

revoke all on function app.is_public(text, text) from public;
revoke all on function app.staff_free(text, text, text, date) from public;
revoke all on function public.admin_user_id(text) from public, anon, authenticated;
grant execute on function public.admin_user_id(text) to service_role;
do $$
declare f text;
begin
  foreach f in array array['public.public_tenant(text)','public.public_busy(text, date, date)','public.public_catalog()',
    'public.book_online(text, text, text, date, text, text, text)','public.anketa_get(uuid)','public.anketa_submit(uuid, jsonb)',
    'public.public_cert(text, text)','public.public_order(text, text, text, text, text)'] loop
    execute 'revoke all on function ' || f || ' from public';
    execute 'grant execute on function ' || f || ' to anon, authenticated';
  end loop;
end $$;
