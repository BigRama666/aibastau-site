-- Готова ли система: есть ли главный администратор. Нужна экрану входа, чтобы на пустой системе сразу показать «Первый запуск».
create or replace function public.system_ready() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins)
$$;
revoke all on function public.system_ready() from public;
grant execute on function public.system_ready() to anon, authenticated;
