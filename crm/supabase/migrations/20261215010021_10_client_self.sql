-- AiBastau CRM, миграция 10: клиент сам видит и отменяет свои записи; ссылка Kaspi бизнеса на странице записи.
-- Ключ клиента = clients.anketa_token (случайный uuid). Он приходит клиенту после онлайн-записи и в ссылке на анкету,
-- хранится только на его телефоне. По номеру телефона чужие записи посмотреть нельзя.

create or replace function public.public_tenant(t text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tenant', jsonb_strip_nulls(jsonb_build_object('id', tn.id, 'name', tn.name, 'niche', tn.niche, 'city', tn.city, 'phone', tn.phone,
       'color', tn.color, 'logo', nullif(tn.logo, ''), 'hours', tn.hours, 'deposit', tn.deposit, 'modules', tn.modules, 'tz', tn.tz, 'status', 'active',
       'kaspiLink', nullif(tn.extra->>'kaspiLink', ''), 'kaspiPhone', nullif(tn.extra->>'kaspiPhone', ''),
       'cancelHours', coalesce((tn.extra->>'cancelHours')::int, 3))),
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

create or replace function public.client_appts(token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('tenant_id', c.tenant_id, 'client_id', c.id, 'name', c.name, 'bonus', coalesce(c.bonus, 0),
    'signed', coalesce(c.med ? 'signedAt', false),
    'cancelHours', coalesce((tn.extra->>'cancelHours')::int, 3),
    'appts', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'date', a.date, 'time', a.time, 'dur', a.dur,
        'serviceId', a.service_id, 'staffId', a.staff_id, 'service', s.name, 'staff', st.name, 'price', a.price, 'status', a.status)
        order by a.date, a.time)
      from public.appts a
      left join public.services s on s.tenant_id = a.tenant_id and s.id = a.service_id
      left join public.staff st on st.tenant_id = a.tenant_id and st.id = a.staff_id
      where a.tenant_id = c.tenant_id and a.client_id = c.id and a.status in ('booked', 'came')
        and a.date >= (now() at time zone tn.tz)::date), '[]'::jsonb))
  from public.clients c join public.tenants tn on tn.id = c.tenant_id
  where c.anketa_token = token and app.rent_state(tn.id) <> 'blocked'
$$;

create or replace function public.client_cancel(token uuid, p_appt text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare c public.clients; tn public.tenants; a public.appts; hrs int;
begin
  select * into c from public.clients where anketa_token = token;
  if not found then raise exception 'Запись не найдена'; end if;
  select * into tn from public.tenants where id = c.tenant_id;
  if app.rent_state(tn.id) = 'blocked' then raise exception 'Онлайн-запись сейчас недоступна'; end if;
  select * into a from public.appts where tenant_id = c.tenant_id and id = p_appt and client_id = c.id for update;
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

revoke all on function public.client_appts(uuid) from public;
revoke all on function public.client_cancel(uuid, text) from public;
grant execute on function public.client_appts(uuid), public.client_cancel(uuid, text) to anon, authenticated;
