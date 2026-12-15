-- Проверка исправлений миграции 16. Всё откатывается: итог приходит текстом "RESULT".
-- Запуск: bash crm/supabase/local/run-tests.sh (чистая база, все миграции, затем этот тест).
do $$
declare
  r text[] := '{}';
  u0 uuid := gen_random_uuid(); ua uuid := gen_random_uuid(); um uuid := gen_random_uuid(); ub uuid := gen_random_uuid();
  n int; today date := (now() at time zone 'Asia/Atyrau')::date; res jsonb; v text; ok boolean;
  full_tok uuid; key uuid; key_appt text; new_tok uuid; tm text; cnt int;
begin
  insert into auth.users (id, aud, role, email) values
    (u0,'authenticated','authenticated','s0@u.test'),(ua,'authenticated','authenticated','sa@u.test'),
    (um,'authenticated','authenticated','sm@u.test'),(ub,'authenticated','authenticated','sb@u.test');
  insert into public.platform_admins values (u0);
  insert into public.tenants (id,name,niche,modules,paid_until,status) values
    ('relax','Релакс','massage','{"online":true,"certs":true,"shop":true,"medcard":true}', today + 20, 'active'),
    ('other','Другой','beauty','{"online":true}', today + 20, 'active');
  insert into public.staff (tenant_id,id,name) values ('relax','s1','Мастер 1'),('relax','s2','Мастер 2'),('other','s1','Чужой');
  insert into public.services (tenant_id,id,name,price,dur) values ('relax','v1','Массаж спины',10000,60),('other','v1','Стрижка',5000,30);
  insert into public.clients (tenant_id,id,name,phone,bonus,med) values
    ('relax','c1','Клиент А','+77010000001',700,'{"allergy":"пенициллин","signedAt":"2026-12-01","sig":"data:image/png;base64,AAAA"}');
  insert into public.members (user_id,tenant_id,role,staff_id) values (ua,'relax','owner',null),(um,'relax','master','s1'),(ub,'other','owner',null);
  insert into public.appts (tenant_id,id,client_id,staff_id,service_id,date,time,dur,price) values
    ('relax','a1','c1','s1','v1',today+2,'10:00',60,10000),('relax','a2','c1','s2','v1',today+2,'12:00',60,10000);
  select anketa_token into full_tok from public.clients where tenant_id = 'relax' and id = 'c1';

  -- 1. онлайн-запись на номер, который уже есть в базе: только разовый ключ
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.headers', '{"cf-connecting-ip":"10.0.0.1"}', true);
  execute 'set local role anon';
  res := public.book_online('relax', 'v1', 'any', today + 3, '15:00', 'Злоумышленник', '8 701 000 00 01');
  key := (res->>'token')::uuid; key_appt := res->>'id';
  r := r || ('existing phone: limited=' || (res->>'limited') || ' same_token=' || (key = full_tok)::text
             || ' client_id=' || coalesce(res->>'client_id', 'null') || ' signed=' || (res->>'signed'));
  res := public.client_appts(key);
  r := r || ('key view: name=' || (res->>'name') || ' bonus=' || (res->>'bonus') || ' appts=' || jsonb_array_length(res->'appts')
             || ' own=' || ((res->'appts'->0->>'id') = key_appt)::text || ' client_id=' || coalesce(res->>'client_id', 'null'));
  res := public.anketa_get(key); r := r || ('key anketa_get=' || coalesce(res::text, 'null'));
  ok := public.anketa_submit(key, '{"allergy":"нет","sig":"data:image/png;base64,BBBB"}'); r := r || ('key anketa_submit=' || ok);
  begin ok := public.client_cancel(key, 'a1'); r := r || 'FAIL key cancelled чужую запись'::text;
  exception when others then r := r || ('ok key cannot cancel a1: ' || sqlerrm); end;
  res := public.client_appts(full_tok);
  r := r || ('full view appts=' || jsonb_array_length(res->'appts') || ' hides key appt='
             || (not (res->'appts' @> jsonb_build_array(jsonb_build_object('id', key_appt))))::text || ' name=' || (res->>'name'));
  begin ok := public.client_cancel(full_tok, key_appt); r := r || 'FAIL full token cancelled key appt'::text;
  exception when others then r := r || 'ok full token cannot cancel key appt'::text; end;
  ok := public.client_cancel(key, key_appt); r := r || ('key cancels own=' || ok);
  res := public.client_appts(key); r := r || ('key after cancel appts=' || jsonb_array_length(res->'appts'));

  -- 2. новый номер: постоянный ключ, как раньше (анкета работает)
  res := public.book_online('relax', 'v1', 's2', today + 3, '16:00', 'Новая Клиентка', '87019998877');
  new_tok := (res->>'token')::uuid;
  r := r || ('new phone: limited=' || (res->>'limited') || ' has client_id=' || (res->>'client_id' is not null)::text || ' signed=' || (res->>'signed'));
  res := public.anketa_get(new_tok); r := r || ('new anketa_get name=' || (res->'client'->>'name'));
  ok := public.anketa_submit(new_tok, jsonb_build_object('allergy','Нет','contra','Нет','wish','мягко','evil','<script>','sig','data:image/png;base64,QUJD'));
  r := r || ('new anketa_submit=' || ok);
  execute 'reset role';
  select med::text into v from public.clients where anketa_token = new_tok;
  r := r || ('anketa whitelist: evil kept=' || (v like '%evil%')::text || ' allergy kept=' || (v like '%Нет%')::text || ' signed=' || (v like '%signedAt%')::text);
  select count(*) into n from public.audit where tbl = 'clients' and data::text like '%QUJD%'; r := r || ('audit keeps signature=' || n);
  execute 'set local role anon';
  begin ok := public.anketa_submit(new_tok, jsonb_build_object('sig', 'data:image/png;base64,' || repeat('A', 160000)));
    r := r || 'FAIL huge signature accepted'::text;
  exception when others then r := r || 'ok huge signature refused'::text; end;
  begin ok := public.anketa_submit(new_tok, '{"sig":"data:image/png;base64,QUJD\"><script>"}'); r := r || 'FAIL bad signature accepted'::text;
  exception when others then r := r || 'ok bad signature refused'::text; end;
  cnt := 1;   -- одна отправка уже была выше
  begin
    for i in 1..5 loop ok := public.anketa_submit(new_tok, '{"allergy":"Нет","sig":"data:image/png;base64,QUJD"}'); cnt := cnt + 1; end loop;
    r := r || 'FAIL anketa rate limit'::text;
  exception when others then r := r || ('ok anketa rate limit after ' || cnt || ': ' || sqlerrm); end;

  -- 3. лимит записей с одного адреса и подмена x-forwarded-for
  perform set_config('request.headers', '{"cf-connecting-ip":"10.0.0.2"}', true);
  cnt := 0;
  begin
    for i in 1..11 loop
      tm := lpad((8 + i)::text, 2, '0') || ':00';
      res := public.book_online('relax', 'v1', 'any', today + 4, tm, 'Гость ' || i, '8702000' || lpad(i::text, 4, '0'));
      cnt := cnt + 1;
    end loop;
    r := r || 'FAIL ip rate limit'::text;
  exception when others then r := r || ('ok ip rate limit after ' || cnt || ': ' || sqlerrm); end;
  perform set_config('request.headers', '{"cf-connecting-ip":"10.0.0.3"}', true);
  res := public.book_online('relax', 'v1', 'any', today + 5, '10:00', 'Другой адрес', '87030000001'); r := r || 'other ip can book'::text;
  execute 'reset role';
  perform set_config('request.headers', '{"x-forwarded-for":"6.6.6.6, 203.0.113.7"}', true);
  r := r || ('xff ip=' || app.client_ip());
  perform set_config('request.headers', '{"x-forwarded-for":"6.6.6.6, 203.0.113.7","cf-connecting-ip":"198.51.100.9"}', true);
  r := r || ('cf ip=' || app.client_ip());
  perform set_config('request.headers', '', true);
  r := r || ('no headers ip=' || app.client_ip());

  -- 4. сертификаты: стойкий номер, лимит проверок
  execute 'set local role anon';
  perform set_config('request.headers', '{"cf-connecting-ip":"10.0.0.4"}', true);
  res := public.cert_order('relax', 20000, 'Покупатель', '87040000001', 'Маме', 'С днём рождения');
  execute 'reset role';
  select code into v from public.certs where tenant_id = 'relax' and extra->>'token' = res->>'token';
  r := r || ('cert code strong=' || (v ~ '^AB-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$')::text);
  select count(distinct app.cert_code()) into n from generate_series(1, 2000); r := r || ('distinct codes of 2000=' || n);
  insert into public.certs (tenant_id,id,code,nominal,balance,status) values ('relax','g1','AB-1111-2222',20000,20000,'active');
  execute 'set local role anon';
  res := public.public_cert('relax', ' ab-1111-2222 '); r := r || ('old code still found balance=' || coalesce(res->>'balance', 'none'));
  cnt := 1;   -- одна проверка уже была выше
  begin
    for i in 1..30 loop res := public.public_cert('relax', 'AB-0000-' || lpad(i::text, 4, '0')); cnt := cnt + 1; end loop;
    r := r || 'FAIL cert check rate limit'::text;
  exception when others then r := r || ('ok cert check limit after ' || cnt || ': ' || sqlerrm); end;

  -- 5. занятость: прошлое не отдаётся
  res := public.public_busy('relax', today - 400, today + 400); r := r || ('busy past rows=' || (select count(*) from jsonb_array_elements(res) e where (e->>'date')::date < current_date - 1));

  -- 6. закрытые таблицы
  begin perform count(*) from app.client_keys; r := r || 'FAIL anon reads client_keys'::text;
  exception when others then r := r || 'ok anon cannot read client_keys'::text; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub',ua,'role','authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform count(*) from app.client_keys; r := r || 'FAIL owner reads client_keys'::text;
  exception when others then r := r || 'ok owner cannot read client_keys'::text; end;
  begin perform count(*) from app.rate; r := r || 'FAIL owner reads rate'::text;
  exception when others then r := r || 'ok owner cannot read rate'::text; end;

  -- 7. владелец и members
  begin update public.members set user_id = ub where tenant_id = 'relax' and user_id = um; r := r || 'FAIL owner moved member to other account'::text;
  exception when others then r := r || 'ok member account locked'::text; end;
  begin update public.members set role = 'owner' where tenant_id = 'relax' and user_id = um; r := r || 'FAIL owner promoted to owner'::text;
  exception when others then r := r || 'ok owner role locked'::text; end;
  begin delete from public.members where tenant_id = 'relax' and user_id = ua; r := r || 'FAIL owner deleted owner row'::text;
  exception when others then r := r || 'ok owner row cannot be deleted'::text; end;
  update public.members set name = 'Мастер Айгерим' where tenant_id = 'relax' and user_id = um; get diagnostics n = row_count; r := r || ('owner renames member rows=' || n);
  update public.members set role = 'admin' where tenant_id = 'relax' and user_id = um; get diagnostics n = row_count; r := r || ('owner master->admin rows=' || n);

  -- 8. настройки бизнеса: скрипт через цвет, часы, пояс, Kaspi
  begin update public.tenants set color = '#fff"><img src=x onerror=alert(1)>' where id = 'relax'; r := r || 'FAIL bad color saved'::text;
  exception when others then r := r || 'ok bad color refused'::text; end;
  begin update public.tenants set hours = '{"from":"9\"><img src=x onerror=alert(1)>","to":21}' where id = 'relax'; r := r || 'FAIL bad hours saved'::text;
  exception when others then r := r || 'ok bad hours refused'::text; end;
  begin update public.tenants set tz = 'Mars/Base' where id = 'relax'; r := r || 'FAIL bad tz saved'::text;
  exception when others then r := r || 'ok bad tz refused'::text; end;
  begin update public.tenants set extra = extra || '{"kaspiLink":"javascript:alert(1)"}' where id = 'relax'; r := r || 'FAIL javascript link saved'::text;
  exception when others then r := r || 'ok javascript link refused'::text; end;
  begin update public.tenants set extra = extra || '{"kaspiLink":"https://pay.kaspi.kz/pay/x\"onmouseover=alert(1)"}' where id = 'relax'; r := r || 'FAIL quoted link saved'::text;
  exception when others then r := r || 'ok quoted link refused'::text; end;
  begin update public.tenants set extra = extra || '{"cancelHours":"abc"}' where id = 'relax'; r := r || 'FAIL bad cancelHours saved'::text;
  exception when others then r := r || 'ok bad cancelHours refused'::text; end;
  begin update public.tenants set deposit = '{"pct":"<b>"}' where id = 'relax'; r := r || 'FAIL bad deposit saved'::text;
  exception when others then r := r || 'ok bad deposit refused'::text; end;
  begin update public.staff set color = 'red;background:url(//x)' where tenant_id = 'relax' and id = 's1'; r := r || 'FAIL bad staff color saved'::text;
  exception when others then r := r || 'ok bad staff color refused'::text; end;
  update public.tenants set color = '#0b7a83', hours = '{"from":8,"to":20}', deposit = '{"pct":30,"min":5000}',
    extra = extra || '{"kaspiLink":"https://pay.kaspi.kz/pay/abc123","cancelHours":4,"certNoms":[10000,20000],"certDays":180}' where id = 'relax';
  get diagnostics n = row_count; r := r || ('valid settings saved rows=' || n);

  -- 9. журнал не хранит медкарту
  update public.clients set med = '{"allergy":"СЕКРЕТ-аллергия"}' where tenant_id = 'relax' and id = 'c1';
  execute 'reset role';
  select count(*) into n from public.audit where tbl = 'clients' and data::text like '%СЕКРЕТ%'; r := r || ('audit keeps med text=' || n);
  select count(*) into n from public.audit where tbl = 'clients' and row_id = 'c1' and data ? 'med'; r := r || ('audit notes med change=' || n);

  -- 10. удаление записи убирает её разовый ключ (каскад срабатывает и у владельца без прав на ключи)
  perform set_config('request.jwt.claims', json_build_object('sub',ua,'role','authenticated')::text, true);
  execute 'set local role authenticated';
  delete from public.appts where tenant_id = 'relax' and id = key_appt; get diagnostics n = row_count; r := r || ('owner deleted key appt rows=' || n);
  execute 'reset role';
  select count(*) into n from app.client_keys where appt_id = key_appt; r := r || ('key rows after delete=' || n);
  execute 'set local role anon';
  res := public.client_appts(key); r := r || ('key after delete=' || coalesce(res::text, 'null'));
  execute 'reset role';

  -- 11. AiBastau может менять роли
  perform set_config('request.jwt.claims', json_build_object('sub',u0,'role','authenticated')::text, true);
  execute 'set local role authenticated';
  update public.members set role = 'owner', staff_id = null where tenant_id = 'relax' and user_id = um; get diagnostics n = row_count; r := r || ('platform admin sets owner rows=' || n);
  execute 'reset role';

  raise exception 'RESULT %', array_to_string(r, ' | ');
end $$;
