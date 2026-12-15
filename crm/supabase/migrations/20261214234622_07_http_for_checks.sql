-- Расширение http только для служебных проверок из SQL; закрыто от клиентов.
create extension if not exists http with schema extensions;
revoke all on all functions in schema extensions from public, anon, authenticated;
grant execute on all functions in schema extensions to postgres, service_role;
-- вернуть клиентам то, что нужно Supabase (pgcrypto, uuid, btree_gist не вызываются клиентами напрямую)
