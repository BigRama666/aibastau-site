-- AiBastau CRM, миграция 9: счётчик запросов к ИИ на бизнес в сутки (для лимита в функции ai).
create table if not exists public.ai_usage (
  tenant_id text not null references public.tenants(id) on delete cascade,
  day date not null,
  calls integer not null default 0,
  primary key (tenant_id, day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- +1 к счётчику и вернуть новое значение. Вызывает только функция ai (service role).
create or replace function public.ai_count(p_tenant text, p_day date)
returns integer language sql security definer set search_path = public as $$
  insert into public.ai_usage as u (tenant_id, day, calls) values (p_tenant, p_day, 1)
  on conflict (tenant_id, day) do update set calls = u.calls + 1
  returning calls;
$$;
revoke all on function public.ai_count(text, date) from public, anon, authenticated;
