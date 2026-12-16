-- AiBastau CRM, миграция 4: модель данных под панель.
-- Ключи записей текстовые и уникальны внутри бизнеса: (tenant_id, id).
-- Колонки повторяют поля панели; всё прочее панель кладёт в extra (jsonb), поэтому новые поля не ломают запись.
-- Таблицы и функции версии 1 (пустые) не удаляются, а переносятся в схему legacy_v1, закрытую от API.
create schema if not exists legacy_v1;
revoke all on schema legacy_v1 from public, anon, authenticated;
do $mv$
declare f text;
begin
  foreach f in array array['public.public_tenant(text)','public.free_slots(text, uuid, uuid, date)',
    'public.book_online(text, uuid, uuid, date, int, text, text)','public.anketa_get(uuid)',
    'public.anketa_submit(uuid, jsonb, text)','app.online_open(text)','app.my_staff(text)'] loop
    if to_regprocedure(f) is not null then
      execute format('alter function %s set schema legacy_v1', f);
    end if;
  end loop;
end $mv$;
alter table if exists public.deals set schema legacy_v1;
alter table if exists public.reviews set schema legacy_v1;
alter table if exists public.subs set schema legacy_v1;
alter table if exists public.certs set schema legacy_v1;
alter table if exists public.stock set schema legacy_v1;
alter table if exists public.payments set schema legacy_v1;
alter table if exists public.appts set schema legacy_v1;
alter table if exists public.clients set schema legacy_v1;
alter table if exists public.services set schema legacy_v1;
alter table if exists public.leads set schema legacy_v1;
alter table if exists public.billing set schema legacy_v1;
alter table if exists public.members set schema legacy_v1;
alter table if exists public.staff set schema legacy_v1;
alter table if exists public.tenants set schema legacy_v1;
alter table if exists public.platform_admins set schema legacy_v1;

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.tenants (
  id text primary key check (id ~ '^[a-z0-9-]{3,40}$'),
  name text not null, niche text not null,
  plan text not null default 'biz', setup text not null default 'basic',
  status text not null default 'trial' check (status in ('trial','active','paused')),
  modules jsonb not null default '{}', discount int not null default 0,
  custom_price int, setup_custom int, paid_until date,
  tz text not null default 'Asia/Atyrau',
  city text, phone text, owner_name text, color text,
  logo text check (logo is null or logo = '' or (length(logo) < 150000 and logo ~ '^data:image/(png|webp|jpeg);base64,')),
  hours jsonb not null default '{"from":9,"to":21}', deposit jsonb, loyalty_pct int,
  created_on date not null default current_date,
  extra jsonb not null default '{}'
);

create table public.staff (
  tenant_id text not null references public.tenants(id) on delete cascade, id text not null default gen_random_uuid()::text,
  name text not null default '', role text, phone text, percent int, color text, active boolean,
  svcs text[], days int[], work_from int, work_to int,
  extra jsonb not null default '{}', primary key (tenant_id, id)
);

create table public.members (
  user_id uuid not null references auth.users(id) on delete cascade,
  tenant_id text not null references public.tenants(id) on delete cascade,
  role text not null check (role in ('owner','admin','master')),
  staff_id text, name text, phone text,
  created_at timestamptz not null default now(),
  primary key (user_id, tenant_id),
  foreign key (tenant_id, staff_id) references public.staff(tenant_id, id) on delete set null (staff_id)
);
create index members_tenant_staff on public.members (tenant_id, staff_id);

create table public.billing (
  id text primary key default gen_random_uuid()::text,
  tenant_id text not null references public.tenants(id) on delete cascade,
  amount int not null, date date not null default current_date, months int not null default 1 check (months between 1 and 24),
  note text, extra jsonb not null default '{}', created_at timestamptz not null default now()
);
create index billing_tenant on public.billing (tenant_id);

create table public.leads (
  id text primary key default gen_random_uuid()::text,
  name text not null default '', niche text, contact text, phone text, city text, source text, stage text not null default 'new',
  next_step text, next_date date, note text, tenant_id text references public.tenants(id) on delete set null,
  created_on date not null default current_date, extra jsonb not null default '{}'
);
create index leads_tenant on public.leads (tenant_id);

create table public.services (
  tenant_id text not null references public.tenants(id) on delete cascade, id text not null default gen_random_uuid()::text,
  cat text, name text not null default '', price int, dur int, repeat_days int, materials jsonb, active boolean,
  extra jsonb not null default '{}', primary key (tenant_id, id)
);

create table public.clients (
  tenant_id text not null references public.tenants(id) on delete cascade, id text not null default gen_random_uuid()::text,
  name text not null default '', phone text, birthday date, source text, tags text[], bonus int, note text, med jsonb,
  created_on date not null default current_date,
  anketa_token uuid not null default gen_random_uuid() unique,
  extra jsonb not null default '{}', primary key (tenant_id, id)
);
create index clients_phone on public.clients (tenant_id, phone);

create table public.appts (
  tenant_id text not null references public.tenants(id) on delete cascade, id text not null default gen_random_uuid()::text,
  date date not null, time text not null check (time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  start_min int generated always as (split_part(time, ':', 1)::int * 60 + split_part(time, ':', 2)::int) stored,
  dur int not null default 30, staff_id text, client_id text, service_id text,
  price int, deposit int, status text not null default 'booked' check (status in ('booked','came','paid','cancel','noshow')),
  source text, note text, extra jsonb not null default '{}', created_at timestamptz not null default now(),
  primary key (tenant_id, id),
  -- у одного мастера не может быть двух живых записей на одно время
  constraint appts_no_overlap exclude using gist (
    tenant_id with =, staff_id with =, date with =, int4range(start_min, start_min + greatest(dur, 1)) with &&
  ) where (status in ('booked','came') and staff_id is not null)
);
create index appts_tenant_date on public.appts (tenant_id, date);

create table public.payments (
  tenant_id text not null references public.tenants(id) on delete cascade, id text not null default gen_random_uuid()::text,
  date date not null default current_date, amount int not null default 0, method text,
  type text not null check (type in ('income','expense')),
  appt_id text, client_id text, staff_id text, service_id text, note text,
  extra jsonb not null default '{}', created_at timestamptz not null default now(), primary key (tenant_id, id)
);
create index payments_tenant_date on public.payments (tenant_id, date);

create table public.stock (
  tenant_id text not null references public.tenants(id) on delete cascade, id text not null default gen_random_uuid()::text,
  name text not null default '', unit text, qty numeric, min_qty numeric, cost int,
  extra jsonb not null default '{}', primary key (tenant_id, id)
);
create table public.certs (
  tenant_id text not null references public.tenants(id) on delete cascade, id text not null default gen_random_uuid()::text,
  code text not null, nominal int, balance int, buyer text, recipient text, expires date, status text,
  created_on date not null default current_date, extra jsonb not null default '{}', primary key (tenant_id, id)
);
create index certs_code on public.certs (tenant_id, lower(code));
create table public.subs (
  tenant_id text not null references public.tenants(id) on delete cascade, id text not null default gen_random_uuid()::text,
  client_id text, name text, visits int, visits_left int, price int, expires date,
  extra jsonb not null default '{}', primary key (tenant_id, id)
);
create table public.reviews (
  tenant_id text not null references public.tenants(id) on delete cascade, id text not null default gen_random_uuid()::text,
  client_name text, rating int, body text, date date, staff_id text,
  extra jsonb not null default '{}', primary key (tenant_id, id)
);
create table public.deals (
  tenant_id text not null references public.tenants(id) on delete cascade, id text not null default gen_random_uuid()::text,
  title text, client_name text, phone text, amount int, stage text, source text,
  created_on date not null default current_date, extra jsonb not null default '{}', primary key (tenant_id, id)
);
create table public.campaigns (
  tenant_id text not null references public.tenants(id) on delete cascade, id text not null default gen_random_uuid()::text,
  name text, seg text, body text, count int, date date,
  extra jsonb not null default '{}', primary key (tenant_id, id)
);
create table public.branches (
  tenant_id text not null references public.tenants(id) on delete cascade, id text not null default gen_random_uuid()::text,
  name text, address text, extra jsonb not null default '{}', primary key (tenant_id, id)
);

-- ---------- доступ ----------
create or replace function app.my_staff(level text) returns table (tenant_id text, staff_id text)
language sql stable security definer set search_path = '' as $$
  select m.tenant_id, m.staff_id from public.members m
  where m.user_id = auth.uid() and m.role = 'master' and m.staff_id is not null
    and case level when 'read' then app.rent_state(m.tenant_id) <> 'blocked'
                   else app.rent_state(m.tenant_id) = 'ok' end
$$;
revoke all on function app.my_staff(text) from public;
grant execute on function app.my_staff(text) to authenticated;

create or replace function app.tenants_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated','anon') and not app.is_platform_admin() and (
       new.id is distinct from old.id or new.niche is distinct from old.niche
    or new.plan is distinct from old.plan or new.setup is distinct from old.setup
    or new.status is distinct from old.status or new.modules is distinct from old.modules
    or new.discount is distinct from old.discount or new.custom_price is distinct from old.custom_price
    or new.setup_custom is distinct from old.setup_custom or new.paid_until is distinct from old.paid_until) then
    raise exception 'Тариф, модули и оплату меняет только AiBastau';
  end if;
  return new;
end $$;
create trigger tenants_guard before update on public.tenants for each row execute function app.tenants_guard();

create or replace function app.appts_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and not exists (
       select 1 from app.tenants_for(array['owner','admin'], 'write') x where x = new.tenant_id) and (
       new.tenant_id is distinct from old.tenant_id or new.id is distinct from old.id
    or new.client_id is distinct from old.client_id or new.staff_id is distinct from old.staff_id
    or new.service_id is distinct from old.service_id or new.date is distinct from old.date
    or new.time is distinct from old.time or new.dur is distinct from old.dur
    or new.price is distinct from old.price or new.deposit is distinct from old.deposit) then
    raise exception 'Мастер может менять только статус и заметку';
  end if;
  return new;
end $$;
create trigger appts_guard before update on public.appts for each row execute function app.appts_guard();

create or replace function app.billing_extend() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.tenants
     set paid_until = (greatest(coalesce(paid_until, new.date), new.date) + make_interval(months => new.months))::date,
         status = case when status = 'paused' then status else 'active' end
   where id = new.tenant_id;
  return new;
end $$;
revoke all on function app.billing_extend() from public, authenticated;
create trigger billing_extend after insert on public.billing for each row execute function app.billing_extend();

alter table public.platform_admins enable row level security;
create policy admins_self on public.platform_admins for select to authenticated using (user_id = (select auth.uid()));

alter table public.tenants enable row level security;
-- проверка админа идёт отдельно: новая строка ещё не видна внутри tenants_for, а RETURNING её проверяет
create policy tenants_select on public.tenants for select to authenticated
  using ((select app.is_platform_admin()) or id in (select app.tenants_for(array['owner','admin','master'], 'any')));
create policy tenants_update on public.tenants for update to authenticated
  using ((select app.is_platform_admin()) or id in (select app.tenants_for(array['owner'], 'write')))
  with check ((select app.is_platform_admin()) or id in (select app.tenants_for(array['owner'], 'write')));
create policy tenants_insert on public.tenants for insert to authenticated with check ((select app.is_platform_admin()));
create policy tenants_delete on public.tenants for delete to authenticated using ((select app.is_platform_admin()));

alter table public.members enable row level security;
create policy members_select on public.members for select to authenticated
  using (user_id = (select auth.uid()) or tenant_id in (select app.tenants_for(array['owner'], 'any')));
create policy members_update on public.members for update to authenticated
  using (tenant_id in (select app.tenants_for(array['owner'], 'write'))) with check (tenant_id in (select app.tenants_for(array['owner'], 'write')));
create policy members_delete on public.members for delete to authenticated
  using (tenant_id in (select app.tenants_for(array['owner'], 'write')));
-- новых участников добавляет только функция users (у неё служебный ключ)

alter table public.billing enable row level security;
create policy billing_select on public.billing for select to authenticated using (tenant_id in (select app.tenants_for(array['owner'], 'any')));
create policy billing_insert on public.billing for insert to authenticated with check ((select app.is_platform_admin()));
create policy billing_update on public.billing for update to authenticated using ((select app.is_platform_admin())) with check ((select app.is_platform_admin()));
create policy billing_delete on public.billing for delete to authenticated using ((select app.is_platform_admin()));

alter table public.leads enable row level security;
create policy leads_select on public.leads for select to authenticated using ((select app.is_platform_admin()));
create policy leads_insert on public.leads for insert to authenticated with check ((select app.is_platform_admin()));
create policy leads_update on public.leads for update to authenticated using ((select app.is_platform_admin())) with check ((select app.is_platform_admin()));
create policy leads_delete on public.leads for delete to authenticated using ((select app.is_platform_admin()));

do $$
declare tb text;
begin
  foreach tb in array array['staff','services','clients','stock','certs','subs','reviews','deals','campaigns','branches'] loop
    execute format('alter table public.%I enable row level security', tb);
    execute format($p$create policy %I on public.%I for select to authenticated
      using (tenant_id in (select app.tenants_for(array['owner','admin','master'], 'read')))$p$, tb || '_select', tb);
    execute format($p$create policy %I on public.%I for insert to authenticated
      with check (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')))$p$, tb || '_insert', tb);
    execute format($p$create policy %I on public.%I for update to authenticated
      using (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')))
      with check (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')))$p$, tb || '_update', tb);
    execute format($p$create policy %I on public.%I for delete to authenticated
      using (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')))$p$, tb || '_delete', tb);
  end loop;
end $$;

alter table public.appts enable row level security;
create policy appts_select on public.appts for select to authenticated using (
  tenant_id in (select app.tenants_for(array['owner','admin'], 'read'))
  or (tenant_id, staff_id) in (select ms.tenant_id, ms.staff_id from app.my_staff('read') ms));
create policy appts_insert on public.appts for insert to authenticated
  with check (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')));
create policy appts_update on public.appts for update to authenticated using (
  tenant_id in (select app.tenants_for(array['owner','admin'], 'write'))
  or (tenant_id, staff_id) in (select ms.tenant_id, ms.staff_id from app.my_staff('write') ms))
  with check (tenant_id in (select app.tenants_for(array['owner','admin'], 'write'))
  or (tenant_id, staff_id) in (select ms.tenant_id, ms.staff_id from app.my_staff('write') ms));
create policy appts_delete on public.appts for delete to authenticated
  using (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')));

alter table public.payments enable row level security;
create policy payments_select on public.payments for select to authenticated using (tenant_id in (select app.tenants_for(array['owner','admin'], 'read')));
create policy payments_insert on public.payments for insert to authenticated with check (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')));
create policy payments_update on public.payments for update to authenticated
  using (tenant_id in (select app.tenants_for(array['owner','admin'], 'write'))) with check (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')));
create policy payments_delete on public.payments for delete to authenticated using (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')));

alter publication supabase_realtime add table public.tenants, public.staff, public.services, public.clients, public.appts,
  public.payments, public.stock, public.certs, public.subs, public.reviews, public.deals, public.campaigns, public.branches,
  public.billing, public.leads;
