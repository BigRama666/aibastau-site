-- AiBastau CRM, миграция 2: кто что видит.
-- Владелец и администратор: весь бизнес. Мастер: свои записи. Команда AiBastau: всё.
-- Аренда: 1-3 дня после paid_until только чтение, с 4-го дня доступа к данным нет.
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated;

create or replace function app.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid())
$$;

create or replace function app.rent_state(t text) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when tn.status = 'paused' then 'blocked'
    when tn.status = 'trial' or tn.paid_until is null then 'ok'
    when (now() at time zone tn.tz)::date - tn.paid_until >= 4 then 'blocked'
    when (now() at time zone tn.tz)::date - tn.paid_until >= 1 then 'readonly'
    else 'ok' end
  from public.tenants tn where tn.id = t
$$;

-- level: any = любой член бизнеса, даже при блокировке (видит экран оплаты)
--        read = может читать данные; write = может менять данные
create or replace function app.tenants_for(roles text[], level text) returns setof text
language sql stable security definer set search_path = '' as $$
  select t.id from public.tenants t where app.is_platform_admin()
  union
  select m.tenant_id from public.members m
  where m.user_id = auth.uid() and m.role = any(roles)
    and case level when 'any' then true
                   when 'read' then app.rent_state(m.tenant_id) <> 'blocked'
                   else app.rent_state(m.tenant_id) = 'ok' end
$$;

create or replace function app.my_staff(level text) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.staff_id from public.members m
  join public.staff s on s.id = m.staff_id and s.tenant_id = m.tenant_id
  where m.user_id = auth.uid() and m.role = 'master' and m.staff_id is not null
    and case level when 'read' then app.rent_state(m.tenant_id) <> 'blocked'
                   else app.rent_state(m.tenant_id) = 'ok' end
$$;

revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated;

-- Владелец не может сам менять тариф, модули, скидку и дату оплаты.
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

-- Мастер у своей записи меняет только статус и заметку.
create or replace function app.appts_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and not exists (
       select 1 from app.tenants_for(array['owner','admin'], 'write') x where x = new.tenant_id) and (
       new.tenant_id is distinct from old.tenant_id or new.client_id is distinct from old.client_id
    or new.staff_id is distinct from old.staff_id or new.service_id is distinct from old.service_id
    or new.day is distinct from old.day or new.start_min is distinct from old.start_min
    or new.duration_min is distinct from old.duration_min or new.price is distinct from old.price
    or new.deposit_due is distinct from old.deposit_due or new.deposit_paid is distinct from old.deposit_paid) then
    raise exception 'Мастер может менять только статус и заметку';
  end if;
  return new;
end $$;
create trigger appts_guard before update on public.appts for each row execute function app.appts_guard();

-- Оплата аренды продлевает доступ: от большей из дат (сегодня, текущий paid_until).
create or replace function app.billing_extend() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.tenants
     set paid_until = (greatest(coalesce(paid_until, new.paid_on), new.paid_on) + make_interval(months => new.months))::date,
         status = case when status = 'paused' then status else 'active' end
   where id = new.tenant_id;
  return new;
end $$;
revoke all on function app.billing_extend() from public, authenticated;
create trigger billing_extend after insert on public.billing for each row execute function app.billing_extend();

-- ---------- политики ----------
alter table public.platform_admins enable row level security;
create policy admins_self on public.platform_admins for select to authenticated
  using (user_id = (select auth.uid()));

alter table public.tenants enable row level security;
create policy tenants_select on public.tenants for select to authenticated
  using (id in (select app.tenants_for(array['owner','admin','master'], 'any')));
create policy tenants_update on public.tenants for update to authenticated
  using (id in (select app.tenants_for(array['owner'], 'write')))
  with check (id in (select app.tenants_for(array['owner'], 'write')));
create policy tenants_insert on public.tenants for insert to authenticated with check ((select app.is_platform_admin()));
create policy tenants_delete on public.tenants for delete to authenticated using ((select app.is_platform_admin()));

alter table public.members enable row level security;
create policy members_select on public.members for select to authenticated
  using (user_id = (select auth.uid()) or tenant_id in (select app.tenants_for(array['owner'], 'any')));
create policy members_insert on public.members for insert to authenticated
  with check (tenant_id in (select app.tenants_for(array['owner'], 'write')));
create policy members_update on public.members for update to authenticated
  using (tenant_id in (select app.tenants_for(array['owner'], 'write')))
  with check (tenant_id in (select app.tenants_for(array['owner'], 'write')));
create policy members_delete on public.members for delete to authenticated
  using (tenant_id in (select app.tenants_for(array['owner'], 'write')));

alter table public.billing enable row level security;
create policy billing_select on public.billing for select to authenticated
  using (tenant_id in (select app.tenants_for(array['owner'], 'any')));
create policy billing_insert on public.billing for insert to authenticated with check ((select app.is_platform_admin()));
create policy billing_update on public.billing for update to authenticated using ((select app.is_platform_admin())) with check ((select app.is_platform_admin()));
create policy billing_delete on public.billing for delete to authenticated using ((select app.is_platform_admin()));

alter table public.leads enable row level security;
create policy leads_select on public.leads for select to authenticated using ((select app.is_platform_admin()));
create policy leads_insert on public.leads for insert to authenticated with check ((select app.is_platform_admin()));
create policy leads_update on public.leads for update to authenticated using ((select app.is_platform_admin())) with check ((select app.is_platform_admin()));
create policy leads_delete on public.leads for delete to authenticated using ((select app.is_platform_admin()));

-- Справочники и данные бизнеса: читают все роли, меняют владелец и администратор.
do $$
declare tb text;
begin
  foreach tb in array array['staff','services','clients','stock','certs','subs','reviews','deals'] loop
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
  or staff_id in (select app.my_staff('read')));
create policy appts_insert on public.appts for insert to authenticated
  with check (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')));
create policy appts_update on public.appts for update to authenticated using (
  tenant_id in (select app.tenants_for(array['owner','admin'], 'write'))
  or staff_id in (select app.my_staff('write')))
  with check (tenant_id in (select app.tenants_for(array['owner','admin'], 'write'))
  or staff_id in (select app.my_staff('write')));
create policy appts_delete on public.appts for delete to authenticated
  using (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')));

alter table public.payments enable row level security;
create policy payments_select on public.payments for select to authenticated
  using (tenant_id in (select app.tenants_for(array['owner','admin'], 'read')));
create policy payments_insert on public.payments for insert to authenticated
  with check (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')));
create policy payments_update on public.payments for update to authenticated
  using (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')))
  with check (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')));
create policy payments_delete on public.payments for delete to authenticated
  using (tenant_id in (select app.tenants_for(array['owner','admin'], 'write')));

-- Живые обновления в панели (календарь, касса) с учётом тех же правил.
alter publication supabase_realtime add table public.tenants, public.staff, public.services, public.clients, public.appts, public.payments, public.reviews;
