-- The application connects as the database owner. Row level security is enabled
-- without policies, so Supabase's public API cannot read or write these tables.

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  role text not null default 'EMPLOYEE' check (role in ('ADMIN', 'EMPLOYEE')),
  created_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name <> ''),
  phone_number text not null check (phone_number <> ''),
  email text,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  base_price numeric(10, 2) check (base_price >= 0),
  description text,
  active boolean not null default true,
  sort_order int not null default 0
);

create table public.order_counters (
  year int primary key,
  last_number int not null
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  version int not null default 1,
  status text not null default 'CREATED'
    check (status in ('CREATED', 'IN_PROGRESS', 'READY', 'COLLECTED', 'DELIVERED', 'CANCELED')),
  fulfilment_type text not null check (fulfilment_type in ('PICKUP', 'DELIVERY')),
  due_date date not null,
  time_slot text check (time_slot in ('MORNING', 'AFTERNOON')),
  customer_id uuid not null references public.customers (id),
  delivery_address text,
  recipient_name text,
  recipient_phone text,
  total_price numeric(10, 2) check (total_price >= 0),
  notes text,
  -- Together they make repeated submissions of the same form safe.
  idempotency_key uuid not null unique,
  request_hash text not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (fulfilment_type = 'PICKUP' or delivery_address <> ''),
  check (fulfilment_type = 'PICKUP' or delivery_address is not null),
  check (status <> 'COLLECTED' or fulfilment_type = 'PICKUP'),
  check (status <> 'DELIVERED' or fulfilment_type = 'DELIVERY')
);

create table public.order_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  position int not null,
  product_id uuid not null references public.products (id),
  quantity int not null check (quantity > 0),
  description text,
  size text check (size in ('SMALL', 'MEDIUM', 'LARGE')),
  niche_position text,
  container_source text not null default 'SHOP' check (container_source in ('SHOP', 'CUSTOMER')),
  container_received boolean not null default false,
  unit_price numeric(10, 2) check (unit_price >= 0),
  unique (order_id, position)
);

create index orders_due_date_idx on public.orders (due_date, status);
create index orders_customer_id_idx on public.orders (customer_id);
create index customers_phone_number_idx on public.customers (phone_number);

-- Search ignores case and accents: "maria" finds "María".
create function public.search_text(value text) returns text
language sql immutable parallel safe
set search_path = ''
as $$
  select translate(lower(coalesce(value, '')), 'áàäâéèëêíìïîóòöôúùüûñç', 'aaaaeeeeiiiioooouuuunc')
$$;

alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.order_counters enable row level security;
alter table public.orders enable row level security;
alter table public.order_lines enable row level security;

insert into public.products (name, sort_order) values
  ('Jardinera', 1),
  ('Centro', 2),
  ('Ramo', 3),
  ('Corona', 4),
  ('Planta', 5),
  ('Otro', 6);
