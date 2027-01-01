-- Вернуть прежние права на функции расширений, закрыть только функции http.
grant execute on all functions in schema extensions to public, anon, authenticated;
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_depend d on d.objid = p.oid and d.deptype = 'e'
           join pg_extension e on e.oid = d.refobjid where e.extname = 'http' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
