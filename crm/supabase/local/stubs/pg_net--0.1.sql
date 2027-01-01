-- Заглушки расширений Supabase для локальной копии базы: pg_net пишет вызовы в таблицу net._calls, http пустой.
create schema if not exists net;
create table net._calls (id bigserial primary key, url text, body jsonb, headers jsonb, at timestamptz default now());
create function net.http_post(url text, body jsonb default '{}'::jsonb, params jsonb default '{}'::jsonb,
  headers jsonb default '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds int default 5000)
returns bigint language sql as $$ insert into net._calls(url, body, headers) values (url, body, headers) returning id $$;
