-- AiBastau CRM, миграция 12: Telegram-бот AiBastau (один бот на всю платформу).
-- Сотрудники бизнеса подключают свой Telegram по одноразовой ссылке из панели, клиенты по ссылке после записи.
-- База сама зовёт функцию tg: при новой онлайн-записи и отмене клиентом (pg_net), и раз в час для отчёта дня
-- и напоминаний (pg_cron). Пока AiBastau не подключил бота (tg_cfg.bot пуст), ничего не отправляется.

create extension if not exists pg_net;

-- Настройки бота: секрет для вызовов из базы и от Telegram, адрес функции, имя бота.
create table if not exists public.tg_cfg (
  id int primary key default 1 check (id = 1),
  hook text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  fn_url text not null,
  bot text
);
insert into public.tg_cfg (id, fn_url) values (1, 'https://zhnrrucozrvyyuvlreol.supabase.co/functions/v1/tg')
  on conflict (id) do nothing;

-- Кто куда подключён. kind team = сотрудник бизнеса (роль берётся из members), client = клиент.
create table if not exists public.tg_links (
  chat_id bigint not null,
  tenant_id text not null references public.tenants(id) on delete cascade,
  kind text not null check (kind in ('team', 'client')),
  user_id uuid, client_id text, name text,
  created_at timestamptz not null default now(),
  primary key (chat_id, tenant_id, kind)
);
create index if not exists tg_links_tenant on public.tg_links (tenant_id, kind);

-- Одноразовые коды для ссылки «Подключить Telegram» (живут сутки).
create table if not exists public.tg_codes (
  code text primary key,
  tenant_id text not null references public.tenants(id) on delete cascade,
  user_id uuid not null,
  created_at timestamptz not null default now()
);

-- Что уже отправлено (отчёт дня, напоминание), чтобы не прислать дважды.
create table if not exists public.tg_sent (k text primary key, at timestamptz not null default now());

alter table public.tg_cfg enable row level security;
alter table public.tg_links enable row level security;
alter table public.tg_codes enable row level security;
alter table public.tg_sent enable row level security;
revoke all on public.tg_cfg, public.tg_codes, public.tg_sent from anon, authenticated;
revoke all on public.tg_links from anon, authenticated;
grant select, delete on public.tg_links to authenticated;
grant all on public.tg_cfg, public.tg_links, public.tg_codes, public.tg_sent to service_role;

-- Для функции tg: состояние аренды бизнеса (заблокированным бизнесам отчёты не шлём).
create or replace function public.rent_state_of(t text) returns text
language sql stable security definer set search_path = '' as $$ select app.rent_state(t) $$;
revoke all on function public.rent_state_of(text) from public, anon, authenticated;
grant execute on function public.rent_state_of(text) to service_role;
grant execute on function public.public_tenant(text) to service_role;

-- Список подключённых видят владелец и администратор бизнеса, а каждый сотрудник видит своё подключение.
-- Отключить может владелец или администратор любого, сотрудник только себя.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'tg_links' and policyname = 'tg_links_select') then
    create policy tg_links_select on public.tg_links for select to authenticated
      using (user_id = (select auth.uid()) or tenant_id in (select app.tenants_for(array['owner', 'admin'], 'any')));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'tg_links' and policyname = 'tg_links_delete') then
    create policy tg_links_delete on public.tg_links for delete to authenticated
      using (user_id = (select auth.uid()) or tenant_id in (select app.tenants_for(array['owner', 'admin'], 'any')));
  end if;
end $$;

-- Имя бота для страниц клиента и панели (null, пока бот не подключён).
create or replace function public.tg_bot() returns text
language sql stable security definer set search_path = '' as $$ select bot from public.tg_cfg where id = 1 $$;
revoke all on function public.tg_bot() from public;
grant execute on function public.tg_bot() to anon, authenticated;

-- Одноразовая ссылка для сотрудника: t.me/<бот>?start=t_<код>.
create or replace function public.tg_link_code(p_tenant text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare c text; b text;
begin
  if auth.uid() is null or not exists (select 1 from public.members where user_id = auth.uid() and tenant_id = p_tenant) then
    raise exception 'Нет доступа';
  end if;
  select bot into b from public.tg_cfg where id = 1;
  if b is null then return jsonb_build_object('bot', null); end if;
  delete from public.tg_codes where (user_id = auth.uid() and tenant_id = p_tenant) or created_at < now() - interval '1 day';
  c := encode(extensions.gen_random_bytes(12), 'hex');
  insert into public.tg_codes (code, tenant_id, user_id) values (c, p_tenant, auth.uid());
  return jsonb_build_object('bot', b, 'code', c, 'url', 'https://t.me/' || b || '?start=t_' || c);
end $$;
revoke all on function public.tg_link_code(text) from public;
grant execute on function public.tg_link_code(text) to authenticated;

-- Новая запись или отмена клиентом: база зовёт функцию tg, та решает, кому написать.
create or replace function app.tg_appt() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cfg public.tg_cfg; ev text;
begin
  if TG_OP = 'INSERT' and new.status = 'booked' then ev := 'new';
  elsif TG_OP = 'UPDATE' and new.status = 'cancel' and old.status is distinct from 'cancel'
        and coalesce(new.extra->>'cancelBy', '') = 'client' then ev := 'cancel';
  else return null; end if;
  if not exists (select 1 from public.tenants where id = new.tenant_id and coalesce((modules->>'telegram')::boolean, false)) then return null; end if;
  if not exists (select 1 from public.tg_links where tenant_id = new.tenant_id) then return null; end if;
  select * into cfg from public.tg_cfg where id = 1;
  if cfg.bot is null then return null; end if;
  perform net.http_post(url := cfg.fn_url,
    body := jsonb_build_object('action', 'event', 'ev', ev, 'tenant_id', new.tenant_id, 'appt_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-aib-hook', cfg.hook),
    timeout_milliseconds := 8000);
  return null;
exception when others then
  return null;   -- уведомление никогда не мешает сохранить запись
end $$;
revoke all on function app.tg_appt() from public, anon, authenticated;

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'tg_appt' and tgrelid = 'public.appts'::regclass) then
    create trigger tg_appt after insert or update of status on public.appts for each row execute function app.tg_appt();
  end if;
end $$;

-- Раз в час: отчёт дня владельцу (в 21:00 по времени бизнеса), расписание мастерам на завтра, напоминания клиентам.
create or replace function app.tg_cron() returns void
language plpgsql security definer set search_path = '' as $$
declare cfg public.tg_cfg;
begin
  select * into cfg from public.tg_cfg where id = 1;
  if cfg.bot is null or not exists (select 1 from public.tg_links) then return; end if;
  perform net.http_post(url := cfg.fn_url, body := '{"action":"cron"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-aib-hook', cfg.hook),
    timeout_milliseconds := 60000);
end $$;
revoke all on function app.tg_cron() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('aib-tg-hourly', '1 * * * *', 'select app.tg_cron()');
  end if;
end $$;
