-- AiBastau CRM, миграция 11: журнал действий для владельца.
-- Кто создал, изменил или удалил записи, оплаты, клиентов, сертификаты, абонементы, склад, услуги и сотрудников.
-- Пишет только триггер (security definer); читать может владелец бизнеса и AiBastau. Менять журнал не может никто.
create table if not exists public.audit (
  id bigint generated always as identity primary key,
  tenant_id text not null,
  at timestamptz not null default now(),
  user_id uuid, who text,
  tbl text not null, row_id text, action text not null,
  data jsonb not null default '{}'
);
create index if not exists audit_tenant_at on public.audit (tenant_id, at desc);
alter table public.audit enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'audit' and policyname = 'audit_select') then
    create policy audit_select on public.audit for select to authenticated
      using ((select app.is_platform_admin()) or tenant_id in (select app.tenants_for(array['owner'], 'any')));
  end if;
end $$;
revoke insert, update, delete, truncate on public.audit from anon, authenticated;
grant select on public.audit to authenticated;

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
        d := d || jsonb_build_object(k, jsonb_build_array(o->k, n->k));
      end if;
    end loop;
    if d = '{}'::jsonb then return null; end if;
  elsif TG_OP = 'DELETE' then d := o - 'extra' - 'med' - 'logo';
  else d := n - 'extra' - 'med' - 'logo'; end if;
  if uid is not null then
    select coalesce(nullif(m.name, ''), m.phone, m.role) into nm from public.members m where m.user_id = uid and m.tenant_id = tid;
    if nm is null and app.is_platform_admin() then nm := 'AiBastau'; end if;
  end if;
  insert into public.audit (tenant_id, user_id, who, tbl, row_id, action, data)
  values (tid, uid, coalesce(nm, case when uid is null then 'Клиент онлайн' else 'Сотрудник' end), TG_TABLE_NAME, rid, lower(TG_OP), d);
  return null;
end $$;
revoke all on function app.audit_row() from public, anon, authenticated;

do $$
declare tb text;
begin
  foreach tb in array array['appts', 'payments', 'certs', 'subs'] loop
    if not exists (select 1 from pg_trigger where tgname = 'audit_' || tb and tgrelid = ('public.' || tb)::regclass) then
      execute format('create trigger audit_%1$s after insert or update or delete on public.%1$I for each row execute function app.audit_row()', tb);
    end if;
  end loop;
  foreach tb in array array['clients', 'services', 'staff', 'stock'] loop
    if not exists (select 1 from pg_trigger where tgname = 'audit_' || tb and tgrelid = ('public.' || tb)::regclass) then
      execute format('create trigger audit_%1$s after update or delete on public.%1$I for each row execute function app.audit_row()', tb);
    end if;
  end loop;
end $$;
