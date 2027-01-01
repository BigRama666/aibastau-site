-- AiBastau CRM, миграция 13: команда AiBastau тоже может подключить Telegram к любому бизнесу.
create or replace function public.tg_link_code(p_tenant text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare c text; b text;
begin
  if auth.uid() is null
     or not (app.is_platform_admin()
             or exists (select 1 from public.members where user_id = auth.uid() and tenant_id = p_tenant))
     or not exists (select 1 from public.tenants where id = p_tenant) then
    raise exception 'Нет доступа';
  end if;
  select bot into b from public.tg_cfg where id = 1;
  if b is null then return jsonb_build_object('bot', null); end if;
  delete from public.tg_codes where (user_id = auth.uid() and tenant_id = p_tenant) or created_at < now() - interval '1 day';
  c := encode(extensions.gen_random_bytes(12), 'hex');
  insert into public.tg_codes (code, tenant_id, user_id) values (c, p_tenant, auth.uid());
  return jsonb_build_object('bot', b, 'code', c, 'url', 'https://t.me/' || b || '?start=t_' || c);
end $$;
