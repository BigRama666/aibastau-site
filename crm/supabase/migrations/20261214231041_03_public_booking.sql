-- AiBastau CRM, миграция 3: то, что видит клиент без входа.
-- Витрина бизнеса, свободные окна, онлайн-запись и анкета с подписью идут только через эти функции.

create or replace function app.online_open(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tenants tn where tn.id = t
    and coalesce((tn.modules->>'online')::boolean, false) and app.rent_state(t) <> 'blocked')
$$;

create or replace function public.public_tenant(t text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tenant', jsonb_build_object('id', tn.id, 'name', tn.name, 'niche', tn.niche, 'city', tn.city, 'phone', tn.phone,
                                 'color', tn.color, 'logo', tn.logo, 'hours', tn.hours, 'deposit', tn.deposit, 'tz', tn.tz),
    'services', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'price', s.price, 'dur', s.duration_min, 'cat', s.category) order by s.category, s.name)
                          from public.services s where s.tenant_id = t and s.active and s.duration_min > 0), '[]'::jsonb),
    'staff', coalesce((select jsonb_agg(jsonb_build_object('id', st.id, 'name', st.name, 'role', st.role, 'days', st.work_days, 'svcs', st.service_ids) order by st.name)
                       from public.staff st where st.tenant_id = t and st.active), '[]'::jsonb))
  from public.tenants tn where tn.id = t and app.online_open(t)
$$;

-- Свободные окна по услуге на день. p_staff = null: все мастера, которые делают эту услугу.
create or replace function public.free_slots(t text, p_service uuid, p_staff uuid, p_day date)
returns table (start_min int, staff_id uuid)
language plpgsql stable security definer set search_path = '' as $$
declare tn public.tenants; sv public.services; st public.staff; f int; e int; m int; now_min int; today date;
begin
  if not app.online_open(t) then return; end if;
  select * into tn from public.tenants where id = t;
  select * into sv from public.services where id = p_service and tenant_id = t and active and duration_min > 0;
  if not found then return; end if;
  today := (now() at time zone tn.tz)::date;
  if p_day < today or p_day > today + 60 then return; end if;
  now_min := extract(hour from now() at time zone tn.tz)::int * 60 + extract(minute from now() at time zone tn.tz)::int;
  for st in select * from public.staff s where s.tenant_id = t and s.active
            and (p_staff is null or s.id = p_staff)
            and (cardinality(s.service_ids) = 0 or p_service = any(s.service_ids))
            and extract(dow from p_day)::int = any(s.work_days)
            order by s.name loop
    f := coalesce(st.work_from, (tn.hours->>'from')::int, 9) * 60;
    e := coalesce(st.work_to, (tn.hours->>'to')::int, 21) * 60;
    m := f;
    while m + sv.duration_min <= e loop
      if (p_day > today or m > now_min + 30) and not exists (
           select 1 from public.appts a where a.staff_id = st.id and a.day = p_day and a.status in ('booked','came')
             and m < a.start_min + a.duration_min and m + sv.duration_min > a.start_min) then
        start_min := m; staff_id := st.id; return next;
      end if;
      m := m + 30;
    end loop;
  end loop;
end $$;

-- Онлайн-запись. Возвращает номер записи и сумму предоплаты, если бизнес её требует.
create or replace function public.book_online(t text, p_service uuid, p_staff uuid, p_day date, p_start int, p_name text, p_phone text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare tn public.tenants; sv public.services; pick uuid; cid uuid; aid uuid; digits text; dep int := 0; pct int; mn int;
begin
  if not app.online_open(t) then raise exception 'Онлайн-запись сейчас недоступна'; end if;
  select * into tn from public.tenants where id = t;
  select * into sv from public.services where id = p_service and tenant_id = t and active;
  if not found then raise exception 'Услуга не найдена'; end if;
  digits := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  if length(digits) <> 10 or length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Укажите имя и номер телефона'; end if;
  -- не больше трёх онлайн-записей с одного номера в день
  if (select count(*) from public.appts a join public.clients c on c.id = a.client_id
      where a.tenant_id = t and a.source = 'online' and a.created_at > now() - interval '1 day'
        and right(regexp_replace(c.phone, '\D', '', 'g'), 10) = digits) >= 3 then
    raise exception 'С этого номера уже есть несколько записей, позвоните в салон';
  end if;
  select fs.staff_id into pick from public.free_slots(t, p_service, p_staff, p_day) fs where fs.start_min = p_start limit 1;
  if pick is null then raise exception 'Это время уже занято, выберите другое'; end if;
  select id into cid from public.clients where tenant_id = t and right(regexp_replace(phone, '\D', '', 'g'), 10) = digits limit 1;
  if cid is null then
    insert into public.clients (tenant_id, name, phone, source, tags)
    values (t, left(trim(p_name), 80), '+7' || digits, 'Онлайн-запись', '{Новый}') returning id into cid;
  end if;
  pct := coalesce((tn.deposit->>'pct')::int, 0); mn := coalesce((tn.deposit->>'min')::int, 0);
  if pct > 0 then dep := least(sv.price, greatest(mn, round(sv.price * pct / 100.0)::int)); end if;
  begin
    insert into public.appts (tenant_id, client_id, staff_id, service_id, day, start_min, duration_min, price, deposit_due, status, source)
    values (t, cid, pick, p_service, p_day, p_start, sv.duration_min, sv.price, dep, 'booked', 'online') returning id into aid;
  exception when exclusion_violation then
    raise exception 'Это время только что заняли, выберите другое';
  end;
  return jsonb_build_object('id', aid, 'staff_id', pick, 'deposit', dep);
end $$;

-- Анкета и согласие с подписью по личной ссылке клиента.
create or replace function public.anketa_get(token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('tenant', jsonb_build_object('name', tn.name, 'logo', tn.logo, 'color', tn.color, 'niche', tn.niche),
                            'client', jsonb_build_object('name', c.name), 'signed', (c.med ? 'signed_at'))
  from public.clients c join public.tenants tn on tn.id = c.tenant_id
  where c.anketa_token = token and app.rent_state(tn.id) <> 'blocked'
$$;

create or replace function public.anketa_submit(token uuid, answers jsonb, signature text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if jsonb_typeof(answers) <> 'object' or length(answers::text) > 20000 then raise exception 'Анкета заполнена неверно'; end if;
  if signature is null or length(signature) > 200000 or signature !~ '^data:image/(png|webp|jpeg);base64,' then raise exception 'Нужна подпись'; end if;
  update public.clients c set med = coalesce(c.med, '{}'::jsonb) || answers
      || jsonb_build_object('signature', signature, 'signed_at', now())
   where c.anketa_token = token and app.rent_state(c.tenant_id) <> 'blocked';
  return found;
end $$;

revoke all on function app.online_open(text) from public;
grant execute on function app.online_open(text) to authenticated;
revoke all on function public.public_tenant(text) from public;
revoke all on function public.free_slots(text, uuid, uuid, date) from public;
revoke all on function public.book_online(text, uuid, uuid, date, int, text, text) from public;
revoke all on function public.anketa_get(uuid) from public;
revoke all on function public.anketa_submit(uuid, jsonb, text) from public;
grant execute on function public.public_tenant(text) to anon, authenticated;
grant execute on function public.free_slots(text, uuid, uuid, date) to anon, authenticated;
grant execute on function public.book_online(text, uuid, uuid, date, int, text, text) to anon, authenticated;
grant execute on function public.anketa_get(uuid) to anon, authenticated;
grant execute on function public.anketa_submit(uuid, jsonb, text) to anon, authenticated;
