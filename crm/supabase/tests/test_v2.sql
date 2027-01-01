-- Проверка доступов и страницы клиента (модель v2). Всё откатывается: итог приходит текстом "RESULT".
do $$
declare
  r text[] := '{}';
  u0 uuid := gen_random_uuid(); ua uuid := gen_random_uuid(); um uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  n int; today date := (now() at time zone 'Asia/Atyrau')::date; res jsonb; v text; tok uuid; ok boolean;
begin
  insert into auth.users (id, aud, role, email) values
    (u0,'authenticated','authenticated','t0@u.test'),(ua,'authenticated','authenticated','ta@u.test'),
    (um,'authenticated','authenticated','tm@u.test'),(ub,'authenticated','authenticated','tb@u.test');
  insert into public.platform_admins values (u0);
  insert into public.tenants (id,name,niche,modules,deposit,paid_until,status) values
    ('relax','Релакс','massage','{"online":true,"certs":true,"calendar":true}','{"pct":30,"min":5000}', today + 20, 'active'),
    ('other','Другой','beauty','{"online":true}','{"pct":0}', today + 20, 'active');
  insert into public.staff (tenant_id,id,name,svcs) values ('relax','s1','Мастер 1','{v1}'),('relax','s2','Мастер 2',null),('other','s1','Чужой',null);
  insert into public.services (tenant_id,id,name,price,dur) values ('relax','v1','Массаж спины',10000,60),('other','v1','Стрижка',5000,30);
  insert into public.clients (tenant_id,id,name,phone) values ('relax','c1','Клиент А','+77010000001'),('other','c1','Клиент Б','+77010000002');
  insert into public.members (user_id,tenant_id,role,staff_id) values (ua,'relax','owner',null),(um,'relax','master','s1'),(ub,'other','owner',null);
  insert into public.appts (tenant_id,id,client_id,staff_id,service_id,date,time,dur,price) values
    ('relax','a1','c1','s1','v1',today+1,'10:00',60,10000),('relax','a2','c1','s2','v1',today+1,'10:00',60,10000),
    ('other','a1','c1','s1','v1',today+1,'10:00',30,5000);
  insert into public.payments (tenant_id,id,amount,type) values ('relax','p1',10000,'income');
  insert into public.certs (tenant_id,id,code,nominal,balance,status) values ('relax','g1','AB-1111-2222',20000,20000,'active');

  begin insert into public.appts (tenant_id,id,staff_id,date,time,dur) values ('relax','x1','s1',today+1,'10:30',60); r := r || 'FAIL overlap allowed'::text;
  exception when exclusion_violation then r := r || 'ok overlap blocked'::text; end;
  begin insert into public.members (user_id,tenant_id,role,staff_id) values (ub,'relax','master','zz'); r := r || 'FAIL member with unknown staff'::text;
  exception when foreign_key_violation then r := r || 'ok member staff checked'::text; end;

  perform set_config('request.jwt.claims', json_build_object('sub',ua,'role','authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.tenants; r := r || ('owner tenants=' || n);
  select count(*) into n from public.clients; r := r || ('owner clients=' || n);
  select count(*) into n from public.appts; r := r || ('owner appts=' || n);
  begin insert into public.clients (tenant_id,id,name,phone) values ('other','x','X','1'); r := r || 'FAIL owner wrote other tenant'::text;
  exception when others then r := r || 'ok owner cannot write other tenant'::text; end;
  begin update public.tenants set modules = '{"online":true,"ai":true}' where id='relax'; r := r || 'FAIL owner changed modules'::text;
  exception when others then r := r || 'ok owner cannot change modules'::text; end;
  begin update public.tenants set paid_until = today + 400 where id='relax'; r := r || 'FAIL owner extended rent'::text;
  exception when others then r := r || 'ok owner cannot extend rent'::text; end;
  update public.tenants set name = 'Релакс SPA', extra = '{"onbHide":true}' where id='relax'; get diagnostics n = row_count; r := r || ('owner rename rows=' || n);
  insert into public.clients (tenant_id,id,name,phone,extra) values ('relax','c2','Новый','+77010000003','{"vip":1}'); r := r || 'owner add client ok'::text;
  begin insert into public.members (user_id,tenant_id,role) values (ub,'relax','admin'); r := r || 'FAIL owner inserted member directly'::text;
  exception when others then r := r || 'ok members only via function'::text; end;

  perform set_config('request.jwt.claims', json_build_object('sub',um,'role','authenticated')::text, true);
  select count(*) into n from public.appts; r := r || ('master appts=' || n);
  select count(*) into n from public.payments; r := r || ('master payments=' || n);
  update public.appts set status = 'came' where tenant_id='relax' and id = 'a1'; get diagnostics n = row_count; r := r || ('master status rows=' || n);
  update public.appts set status = 'came' where tenant_id='relax' and id = 'a2'; get diagnostics n = row_count; r := r || ('master other appt rows=' || n);
  update public.appts set status = 'came' where tenant_id='other' and id = 'a1'; get diagnostics n = row_count; r := r || ('master other tenant same staff id rows=' || n);
  begin update public.appts set price = 1 where tenant_id='relax' and id = 'a1'; r := r || 'FAIL master changed price'::text;
  exception when others then r := r || 'ok master cannot change price'::text; end;

  perform set_config('request.jwt.claims', json_build_object('sub',ub,'role','authenticated')::text, true);
  select count(*) into n from public.clients where tenant_id = 'relax'; r := r || ('other owner sees relax clients=' || n);

  execute 'reset role';
  update public.tenants set paid_until = today - 2 where id = 'relax';
  perform set_config('request.jwt.claims', json_build_object('sub',ua,'role','authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.clients; r := r || ('readonly clients=' || n);
  begin insert into public.clients (tenant_id,id,name) values ('relax','x2','X'); r := r || 'FAIL readonly insert'::text;
  exception when others then r := r || 'ok readonly insert blocked'::text; end;
  execute 'reset role';
  update public.tenants set paid_until = today - 5 where id = 'relax';
  execute 'set local role authenticated';
  select count(*) into n from public.clients; r := r || ('blocked clients=' || n);
  select count(*) into n from public.tenants; r := r || ('blocked tenants visible=' || n);
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  res := public.public_tenant('relax'); r := r || ('blocked public page=' || coalesce(res::text, 'null'));
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub',u0,'role','authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.billing (tenant_id, amount, months) values ('relax', 49000, 1);
  select paid_until::text into v from public.tenants where id = 'relax'; r := r || ('paid until=' || v);
  execute 'reset role';

  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  select count(*) into n from public.clients; r := r || ('anon clients=' || n);
  res := public.public_tenant('relax'); r := r || ('public services=' || jsonb_array_length(res->'services') || ' staff=' || jsonb_array_length(res->'staff'));
  res := public.public_busy('relax', today, today + 7); r := r || ('busy=' || jsonb_array_length(res));
  res := public.public_catalog(); r := r || ('catalog=' || jsonb_array_length(res));
  begin res := public.book_online('relax', 'v1', 'any', today + 1, '10:00', 'Анна', '8 701 555 12 34'); r := r || ('FAIL booked busy 10:00 ' || res::text);
  exception when others then r := r || ('ok 10:00 busy: ' || sqlerrm); end;
  res := public.book_online('relax', 'v1', 'any', today + 1, '11:00', 'Анна', '8 701 555 12 34');
  r := r || ('booked 11:00 staff=' || (res->>'staff_id') || ' deposit=' || (res->>'deposit') || ' signed=' || (res->>'signed'));
  tok := (res->>'token')::uuid;
  begin res := public.book_online('relax', 'v1', 's1', today + 1, '11:00', 'Пётр', '87015551235'); r := r || ('second 11:00 s1 staff=' || (res->>'staff_id'));
  exception when others then r := r || ('ok s1 11:00 taken: ' || sqlerrm); end;
  begin res := public.book_online('relax', 'v1', 's2', today + 1, '11:00', 'Пётр', '87015551235'); r := r || ('s2 11:00 staff=' || (res->>'staff_id'));
  exception when others then r := r || ('s2 11:00 err: ' || sqlerrm); end;
  begin res := public.book_online('relax', 'v1', 's1', today + 1, '10:15', 'Пётр', '87015551235'); r := r || 'FAIL off-grid booking'::text;
  exception when others then r := r || 'ok off-grid refused'::text; end;
  res := public.anketa_get(tok); r := r || ('anketa for=' || (res->'client'->>'name') || ' signed=' || (res->>'signed'));
  begin ok := public.anketa_submit(tok, '{"allergy":"Нет"}'); r := r || 'FAIL anketa without signature'::text;
  exception when others then r := r || 'ok signature required'::text; end;
  ok := public.anketa_submit(tok, '{"allergy":"Нет","contra":"Нет","sig":"data:image/png;base64,AAAA"}'); r := r || ('anketa saved=' || ok);
  res := public.anketa_get(tok); r := r || ('anketa signed=' || (res->>'signed'));
  res := public.public_cert('relax', ' ab-1111-2222 '); r := r || ('cert balance=' || coalesce(res->>'balance','none'));
  res := public.public_cert('other', 'AB-1111-2222'); r := r || ('cert other tenant=' || coalesce(res::text,'null'));
  ok := public.public_order('relax', 'v1', 'Гость', '87015550000', 'Маме'); r := r || ('order=' || ok);
  begin res := public.book_online('relax', 'v1', 'any', today + 2, '12:00', 'Анна', '87015551234');
    res := public.book_online('relax', 'v1', 'any', today + 2, '13:00', 'Анна', '87015551234');
    res := public.book_online('relax', 'v1', 'any', today + 2, '14:00', 'Анна', '87015551234'); r := r || 'FAIL rate limit'::text;
  exception when others then r := r || ('ok rate limit: ' || sqlerrm); end;
  execute 'reset role';
  select count(*) into n from public.clients where tenant_id = 'relax'; r := r || ('relax clients now=' || n);
  select count(*) into n from public.appts where tenant_id = 'relax' and source = 'online'; r := r || ('online appts=' || n);
  raise exception 'RESULT %', array_to_string(r, ' | ');
end $$;
