-- AiBastau CRM, миграция 1: таблицы.
-- Каждая строка бизнеса несёт tenant_id. Доступ режут политики RLS (миграция 2).
create extension if not exists btree_gist with schema extensions;

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.tenants (
  id text primary key default substr(md5(gen_random_uuid()::text), 1, 10) check (id ~ '^[a-z0-9-]{3,40}$'),
  name text not null,
  niche text not null,
  plan text not null default 'biz' check (plan in ('start','biz','pro')),
  setup text not null default 'basic',
  status text not null default 'active' check (status in ('trial','active','paused')),
  modules jsonb not null default '{}'::jsonb,
  discount int not null default 0 check (discount between 0 and 90),
  custom_price int check (custom_price >= 0),
  setup_custom int check (setup_custom >= 0),
  paid_until date,
  tz text not null default 'Asia/Atyrau',
  city text, phone text, owner_name text,
  color text not null default '#1f6feb',
  logo text check (logo is null or (length(logo) < 120000 and logo ~ '^data:image/(png|webp|jpeg);base64,')),
  hours jsonb not null default '{"from":9,"to":21}'::jsonb,
  deposit jsonb not null default '{"pct":0,"min":0}'::jsonb,
  loyalty_pct int not null default 5 check (loyalty_pct between 0 and 50),
  automations jsonb not null default '{}'::jsonb,
  wa_templates jsonb not null default '{}'::jsonb,
  onboarding jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  name text not null, role text, phone text,
  percent int not null default 40 check (percent between 0 and 100),
  color text,
  active boolean not null default true,
  work_days int[] not null default '{0,1,2,3,4,5,6}',
  work_from int check (work_from between 0 and 24),
  work_to int check (work_to between 0 and 24),
  service_ids uuid[] not null default '{}',
  unique (tenant_id, id)
);
create index staff_tenant on public.staff (tenant_id);

create table public.members (
  user_id uuid not null references auth.users(id) on delete cascade,
  tenant_id text not null references public.tenants(id) on delete cascade,
  role text not null check (role in ('owner','admin','master')),
  staff_id uuid,
  created_at timestamptz not null default now(),
  primary key (user_id, tenant_id),
  -- мастер привязывается только к сотруднику своего же бизнеса
  foreign key (tenant_id, staff_id) references public.staff(tenant_id, id) on delete set null (staff_id)
);
create index members_tenant_staff on public.members (tenant_id, staff_id);

create table public.billing (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  amount int not null check (amount > 0),
  paid_on date not null default current_date,
  months int not null default 1 check (months between 1 and 24),
  note text,
  created_at timestamptz not null default now()
);
create index billing_tenant on public.billing (tenant_id);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null, niche text, contact text, phone text, city text, source text,
  stage text not null default 'new' check (stage in ('new','demo','kp','won','lost')),
  next_step text, next_date date, note text,
  tenant_id text references public.tenants(id) on delete set null,
  created_at timestamptz not null default now()
);
create index leads_tenant on public.leads (tenant_id);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  category text, name text not null,
  price int not null default 0 check (price >= 0),
  duration_min int not null default 60 check (duration_min between 0 and 720),
  repeat_days int,
  materials jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  unique (tenant_id, id)
);
create index services_tenant on public.services (tenant_id);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  name text not null, phone text not null,
  birthday date, source text, tags text[] not null default '{}',
  bonus int not null default 0, note text,
  med jsonb,
  anketa_token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now(),
  unique (tenant_id, phone),
  unique (tenant_id, id)
);

create table public.appts (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  client_id uuid, staff_id uuid, service_id uuid,
  day date not null,
  start_min int not null check (start_min between 0 and 1439),
  duration_min int not null default 60 check (duration_min between 5 and 720),
  price int not null default 0, deposit_due int not null default 0, deposit_paid int not null default 0,
  status text not null default 'booked' check (status in ('booked','came','paid','cancel','noshow')),
  source text not null default 'admin', note text,
  created_at timestamptz not null default now(),
  -- ссылки только на клиентов, мастеров и услуги своего же бизнеса
  foreign key (tenant_id, client_id) references public.clients(tenant_id, id) on delete set null (client_id),
  foreign key (tenant_id, staff_id) references public.staff(tenant_id, id) on delete set null (staff_id),
  foreign key (tenant_id, service_id) references public.services(tenant_id, id) on delete set null (service_id),
  -- один мастер не может иметь две живые записи на одно время
  constraint appts_no_overlap exclude using gist (
    staff_id with =, day with =, int4range(start_min, start_min + duration_min) with &&
  ) where (status in ('booked','came') and staff_id is not null)
);
create index appts_tenant_day on public.appts (tenant_id, day);
create index appts_client on public.appts (tenant_id, client_id);
create index appts_service on public.appts (tenant_id, service_id);
create index appts_staff on public.appts (tenant_id, staff_id, day);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  day date not null default current_date,
  amount int not null check (amount >= 0),
  kind text not null check (kind in ('income','expense')),
  method text, appt_id uuid references public.appts(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  staff_id uuid references public.staff(id) on delete set null,
  service_id uuid references public.services(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index payments_tenant_day on public.payments (tenant_id, day);
create index payments_appt on public.payments (appt_id);
create index payments_client on public.payments (client_id);
create index payments_staff on public.payments (staff_id);
create index payments_service on public.payments (service_id);

create table public.stock (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  name text not null, unit text, qty numeric not null default 0, min_qty numeric not null default 0, cost int not null default 0
);
create index stock_tenant on public.stock (tenant_id);

create table public.certs (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  code text not null, nominal int not null, balance int not null,
  buyer text, recipient text, expires date,
  status text not null default 'active' check (status in ('active','used','expired')),
  created_at timestamptz not null default now(),
  unique (tenant_id, code)
);

create table public.subs (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  client_id uuid references public.clients(id) on delete cascade,
  name text, visits int not null, visits_left int not null, price int not null default 0, expires date
);
create index subs_tenant on public.subs (tenant_id);
create index subs_client on public.subs (client_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  client_name text, rating int check (rating between 1 and 5), body text,
  staff_id uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now()
);
create index reviews_tenant on public.reviews (tenant_id);
create index reviews_staff on public.reviews (staff_id);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null references public.tenants(id) on delete cascade,
  title text, client_name text, phone text, amount int not null default 0,
  stage text not null default 'new', source text,
  created_at timestamptz not null default now()
);
create index deals_tenant on public.deals (tenant_id);
