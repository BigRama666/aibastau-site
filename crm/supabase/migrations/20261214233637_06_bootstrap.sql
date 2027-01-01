-- AiBastau CRM, миграция 6: код первого запуска (одноразовый: работает, пока нет ни одного администратора AiBastau).
-- В рабочей базе код задан вручную и уже не действует: администраторы AiBastau созданы.
-- На новой базе код случайный: посмотрите его запросом select code from app.bootstrap; и введите на экране «Первый запуск».
create table if not exists app.bootstrap (id int primary key default 1 check (id = 1), code text not null);
revoke all on app.bootstrap from public, anon, authenticated;
insert into app.bootstrap (id, code) values (1, upper(encode(extensions.gen_random_bytes(5), 'hex'))) on conflict (id) do nothing;
create or replace function public.bootstrap_code() returns text
language sql stable security definer set search_path = '' as $$
  select b.code from app.bootstrap b where not exists (select 1 from public.platform_admins)
$$;
revoke all on function public.bootstrap_code() from public, anon, authenticated;
grant execute on function public.bootstrap_code() to service_role;
