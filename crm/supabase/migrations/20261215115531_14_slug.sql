-- AiBastau CRM, миграция 14: короткий адрес страницы записи бизнеса (aibastau.kz/<адрес>).
-- Адрес хранится в tenants.extra->>'slug': латиница, цифры и дефис, 3–40 знаков, уникален среди бизнесов.
-- Пустая строка или отсутствие ключа = адреса нет, страница открывается по id.

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'tenants_slug_chk' and conrelid = 'public.tenants'::regclass) then
    alter table public.tenants add constraint tenants_slug_chk check (
      coalesce(extra->>'slug', '') = '' or (
        (extra->>'slug') ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'
        and (extra->>'slug') not in ('app', 'privacy', 'offer', 'consent', 'r', 'k', 'c', 'admin', 'api', 'www', 'index',
                                     'assets', 'static', 'login', 'help', 'support', 'blog', 'demo')));
  end if;
end $$;

create unique index if not exists tenants_slug_uq on public.tenants ((extra->>'slug')) where coalesce(extra->>'slug', '') <> '';

-- Адрес -> id бизнеса для страницы записи (только для бизнесов с открытой онлайн-записью, магазином или сертификатами).
create or replace function public.tenant_by_slug(s text) returns text
language sql stable security definer set search_path = '' as $$
  select tn.id from public.tenants tn
  where coalesce(tn.extra->>'slug', '') <> '' and tn.extra->>'slug' = lower(s) and app.is_public(tn.id)
  limit 1
$$;
grant execute on function public.tenant_by_slug(text) to anon, authenticated, service_role;

-- Страница записи получает и свой короткий адрес, чтобы кнопка «Поделиться» давала его.
create or replace function public.public_tenant(t text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tenant', jsonb_strip_nulls(jsonb_build_object('id', tn.id, 'name', tn.name, 'niche', tn.niche, 'city', tn.city, 'phone', tn.phone,
       'color', tn.color, 'logo', nullif(tn.logo, ''), 'hours', tn.hours, 'deposit', tn.deposit, 'modules', tn.modules, 'tz', tn.tz, 'status', 'active',
       'kaspiLink', nullif(tn.extra->>'kaspiLink', ''), 'kaspiPhone', nullif(tn.extra->>'kaspiPhone', ''),
       'slug', nullif(tn.extra->>'slug', ''),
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
