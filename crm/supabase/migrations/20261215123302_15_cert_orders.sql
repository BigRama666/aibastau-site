-- AiBastau CRM, миграция 15: покупка подарочного сертификата онлайн.
-- Клиент оформляет заявку на странице бизнеса и платит через Kaspi. Салон видит заявку в панели
-- (и в Telegram), проверяет поступление и нажимает «Оплата получена»: тогда сертификат становится
-- действующим. Пока заявка не оплачена, номер сертификата нигде не показывается и погасить его нельзя.

-- Ключ сертификата для покупателя и получателя (ссылка #g-<ключ>) хранится в extra.token.
create index if not exists certs_token_idx on public.certs ((extra->>'token'));

-- Заявка клиента. Возвращает ключ, по которому покупатель видит статус, а получатель сам сертификат.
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
  if (select count(*) from public.certs c where c.tenant_id = t and c.status = 'pending'
        and right(regexp_replace(coalesce(c.extra->>'buyerPhone', ''), '\D', '', 'g'), 10) = digits) >= 3 then
    raise exception 'С этого номера уже есть неоплаченные заявки. Оплатите их или позвоните нам';
  end if;
  if (select count(*) from public.certs c where c.tenant_id = t and c.status = 'pending' and c.created_on >= current_date - 1) >= 30 then
    raise exception 'Сейчас слишком много заявок. Попробуйте позже или позвоните нам';
  end if;
  loop
    cd := 'AB-' || (1000 + floor(random() * 9000))::int || '-' || (1000 + floor(random() * 9000))::int;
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
grant execute on function public.cert_order(text, int, text, text, text, text) to anon, authenticated;

-- Сертификат по ключу: для «Мои сертификаты» покупателя и страницы получателя.
-- Номер виден, только когда салон подтвердил оплату.
create or replace function public.gift_get(token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tenant', jsonb_strip_nulls(jsonb_build_object('id', tn.id, 'name', tn.name, 'niche', tn.niche, 'logo', nullif(tn.logo, ''), 'color', tn.color,
       'modules', tn.modules, 'phone', tn.phone, 'city', tn.city, 'hours', tn.hours, 'tz', tn.tz, 'status', 'active',
       'slug', nullif(tn.extra->>'slug', ''), 'kaspiLink', nullif(tn.extra->>'kaspiLink', ''), 'kaspiPhone', nullif(tn.extra->>'kaspiPhone', ''))),
    'cert', jsonb_strip_nulls(jsonb_build_object('id', c.id,
       'code', case when c.status in ('active', 'used') then c.code end,
       'nominal', c.nominal, 'balance', c.balance, 'expires', c.expires, 'status', coalesce(c.status, 'active'),
       'buyer', split_part(coalesce(c.buyer, ''), ' ', 1), 'recipient', c.recipient, 'msg', c.extra->>'msg', 'createdAt', c.created_on)))
  from public.certs c join public.tenants tn on tn.id = c.tenant_id
  where c.extra->>'token' = token::text and app.rent_state(tn.id) <> 'blocked'
  limit 1
$$;
grant execute on function public.gift_get(uuid) to anon, authenticated;

-- Проверка по номеру на странице бизнеса: неоплаченные и отменённые заявки не находятся.
create or replace function public.public_cert(t text, p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', c.id, 'code', c.code, 'nominal', c.nominal, 'balance', c.balance,
    'expires', c.expires, 'status', coalesce(c.status, 'active'), 'recipient', c.recipient))
  from public.certs c where app.is_public(t, 'certs') and c.tenant_id = t and lower(c.code) = lower(trim(p_code))
    and coalesce(c.status, 'active') in ('active', 'used') limit 1
$$;

-- Страница бизнеса: добавлены суммы сертификатов для онлайн-покупки (certNoms).
create or replace function public.public_tenant(t text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tenant', jsonb_strip_nulls(jsonb_build_object('id', tn.id, 'name', tn.name, 'niche', tn.niche, 'city', tn.city, 'phone', tn.phone,
       'color', tn.color, 'logo', nullif(tn.logo, ''), 'hours', tn.hours, 'deposit', tn.deposit, 'modules', tn.modules, 'tz', tn.tz, 'status', 'active',
       'kaspiLink', nullif(tn.extra->>'kaspiLink', ''), 'kaspiPhone', nullif(tn.extra->>'kaspiPhone', ''),
       'slug', nullif(tn.extra->>'slug', ''),
       'certNoms', case when jsonb_typeof(tn.extra->'certNoms') = 'array' then tn.extra->'certNoms' end,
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

-- Новая заявка на сертификат: база зовёт функцию tg, та пишет владельцу и администратору.
create or replace function app.tg_cert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cfg public.tg_cfg;
begin
  if coalesce(new.status, '') <> 'pending' or coalesce(new.extra->>'online', '') <> 'true' then return null; end if;
  if not exists (select 1 from public.tenants where id = new.tenant_id and coalesce((modules->>'telegram')::boolean, false)) then return null; end if;
  if not exists (select 1 from public.tg_links where tenant_id = new.tenant_id and kind = 'team') then return null; end if;
  select * into cfg from public.tg_cfg where id = 1;
  if cfg.bot is null then return null; end if;
  perform net.http_post(url := cfg.fn_url,
    body := jsonb_build_object('action', 'event', 'ev', 'cert', 'tenant_id', new.tenant_id, 'cert_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-aib-hook', cfg.hook),
    timeout_milliseconds := 8000);
  return null;
exception when others then
  return null;   -- уведомление никогда не мешает сохранить заявку
end $$;

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'tg_cert' and tgrelid = 'public.certs'::regclass) then
    create trigger tg_cert after insert on public.certs for each row execute function app.tg_cert();
  end if;
end $$;
