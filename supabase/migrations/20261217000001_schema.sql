-- Client-generated ids and server-owned sync clocks. Tombstones are retained for sync.
create table public.salesmen (
  id text primary key,
  name_en text not null default '', name_ur text not null default '',
  shop_name text, phone text, address text,
  opening_balance numeric not null default 0,
  login_username text, login_active boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  check (length(trim(name_en)) > 0 or length(trim(name_ur)) > 0)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'salesman')),
  username text not null unique check (username = lower(username) and username ~ '^[a-z0-9._-]{3,30}$'),
  display_name text not null,
  salesman_id text references public.salesmen(id),
  is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  check ((role = 'admin' and salesman_id is null) or (role = 'salesman' and salesman_id is not null))
);
create unique index profiles_one_admin on public.profiles (role) where role = 'admin';
create unique index profiles_one_salesman on public.profiles (salesman_id) where salesman_id is not null;

create table public.vegetables (
  id text primary key, name_en text not null default '', name_ur text not null default '',
  default_unit text not null check (default_unit in ('kg','daari','mann','bag','bundle','dozen','piece')),
  sort_order int not null default 0 check (sort_order >= 0), is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  check (length(trim(name_en)) > 0 or length(trim(name_ur)) > 0)
);
create table public.vegetable_settings (
  id text primary key references public.vegetables(id),
  invoice_margin numeric check (invoice_margin >= 0), shop_margin numeric check (shop_margin >= 0), bag_kg numeric check (bag_kg > 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table public.business (
  id text primary key check (id = 'main'), name_en text not null default '', name_ur text not null default '', phone text, address text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table public.settings (
  id text primary key check (id = 'main'),
  default_invoice_margin numeric not null default 12 check (default_invoice_margin >= 0),
  default_shop_margin numeric not null default 12 check (default_shop_margin >= 0),
  default_due_days int not null default 5 check (default_due_days between 0 and 365),
  round_to_five boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table public.devices (
  id text primary key, code text not null unique check (code ~ '^[A-Z]+$'),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table public.purchases (
  id text primary key, purchase_date date not null, vegetable_id text not null references public.vegetables(id),
  quantity numeric not null check (quantity > 0), unit text not null check (unit in ('kg','daari','mann','bag','bundle','dozen','piece')),
  kg_per_unit numeric check (kg_per_unit > 0), price_per_unit numeric not null check (price_per_unit > 0),
  base_unit text not null check (base_unit in ('kg','bundle','dozen','piece')),
  base_quantity numeric not null check (base_quantity > 0), cost_per_base numeric not null check (cost_per_base >= 0), note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table public.orders (
  id text primary key, salesman_id text not null references public.salesmen(id), order_date date not null,
  status text not null default 'sent' check (status in ('sent','accepted','billed','cancelled')), note text, invoice_id text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (id, salesman_id)
);
create table public.order_items (
  id text primary key, order_id text not null, salesman_id text not null references public.salesmen(id),
  vegetable_id text not null references public.vegetables(id), name_en text not null default '', name_ur text not null default '',
  quantity numeric not null check (quantity > 0), unit text not null check (unit in ('kg','daari','mann','bag','bundle','dozen','piece')),
  sort_order int not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  foreign key (order_id, salesman_id) references public.orders(id, salesman_id)
);
create table public.invoices (
  id text primary key, invoice_no text not null, salesman_id text not null references public.salesmen(id), order_id text,
  invoice_date date not null, due_date date, status text not null default 'draft' check (status in ('draft','sent','void')),
  items_total numeric not null default 0 check (items_total >= 0), previous_balance numeric not null default 0,
  cash_paid numeric not null default 0 check (cash_paid >= 0), note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (id, salesman_id),
  foreign key (order_id, salesman_id) references public.orders(id, salesman_id) deferrable initially immediate
);
alter table public.orders add constraint orders_invoice_owner_fk foreign key (invoice_id, salesman_id)
  references public.invoices(id, salesman_id) deferrable initially immediate;
create table public.invoice_items (
  id text primary key, invoice_id text not null, salesman_id text not null references public.salesmen(id),
  vegetable_id text not null references public.vegetables(id), name_en text not null default '', name_ur text not null default '',
  quantity numeric not null check (quantity > 0), unit text not null check (unit in ('kg','daari','mann','bag','bundle','dozen','piece')),
  kg_per_unit numeric check (kg_per_unit > 0), base_unit text not null check (base_unit in ('kg','bundle','dozen','piece')),
  base_quantity numeric not null check (base_quantity > 0), rate_per_base numeric not null check (rate_per_base >= 0),
  line_total numeric not null check (line_total >= 0), sort_order int not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (id, invoice_id), foreign key (invoice_id, salesman_id) references public.invoices(id, salesman_id)
);
create table public.invoice_costs (
  id text primary key, invoice_id text not null references public.invoices(id),
  price_per_unit numeric check (price_per_unit >= 0), cost_per_base numeric check (cost_per_base >= 0),
  margin_percent numeric check (margin_percent >= 0), cost_total numeric not null check (cost_total >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  foreign key (id, invoice_id) references public.invoice_items(id, invoice_id)
);
create table public.payments (
  id text primary key, salesman_id text not null references public.salesmen(id), invoice_id text,
  amount numeric not null check (amount > 0), payment_date date not null, method text not null default 'cash', note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  foreign key (invoice_id, salesman_id) references public.invoices(id, salesman_id)
);
create table public.rate_list_overrides (
  id text primary key, list_date date not null, vegetable_id text not null references public.vegetables(id),
  override_rate numeric check (override_rate >= 0), hidden boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table public.notifications (
  id text primary key, recipient text not null check (recipient in ('admin','salesman')),
  salesman_id text references public.salesmen(id), type text not null, entity_id text not null,
  data jsonb not null default '{}', read_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  check ((recipient = 'admin' and salesman_id is null) or (recipient = 'salesman' and salesman_id is not null))
);

create schema private;
revoke all on schema private from public, anon;
create function private.set_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function private.set_updated_at() from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['profiles','salesmen','vegetables','vegetable_settings','business','settings','devices','purchases','orders','order_items','invoices','invoice_items','invoice_costs','payments','rate_list_overrides','notifications'] loop
    execute format('create trigger set_updated_at before insert or update on public.%I for each row execute function private.set_updated_at()', t);
    execute format('create index %I on public.%I (updated_at)', t || '_updated_at_idx', t);
  end loop;
end;
$$;
create index orders_salesman_idx on public.orders (salesman_id);
create index order_items_parent_idx on public.order_items (order_id, salesman_id);
create index invoices_salesman_idx on public.invoices (salesman_id);
create index invoice_items_parent_idx on public.invoice_items (invoice_id, salesman_id);
create index payments_salesman_idx on public.payments (salesman_id);
create index notifications_recipient_idx on public.notifications (salesman_id, recipient);
