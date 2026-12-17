create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_active and deleted_at is null);
$$;
create function private.my_salesman_id() returns text
language sql stable security definer set search_path = '' as $$
  select salesman_id from public.profiles where id = auth.uid() and role = 'salesman' and is_active and deleted_at is null;
$$;
grant usage on schema private to authenticated, service_role;
revoke all on function private.is_admin(), private.my_salesman_id() from public, anon;
grant execute on function private.is_admin(), private.my_salesman_id() to authenticated, service_role;

-- Explicit grants override Supabase's broad default privileges. RLS also gates reads
-- of private business tables so an offline client receives an empty result set.
do $$
declare t text;
begin
  foreach t in array array['profiles','salesmen','vegetables','vegetable_settings','business','settings','devices','purchases','orders','order_items','invoices','invoice_items','invoice_costs','payments','rate_list_overrides','notifications'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
    execute format('grant select on table public.%I to authenticated', t);
    execute format('create policy admin_read on public.%I for select to authenticated using ((select private.is_admin()))', t);
    if t not in ('profiles','notifications','devices') then
      execute format('grant insert, update on table public.%I to authenticated', t);
      execute format('create policy admin_insert on public.%I for insert to authenticated with check ((select private.is_admin()))', t);
      execute format('create policy admin_update on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
    end if;
  end loop;
end;
$$;
grant usage on schema public to authenticated, service_role;

create policy salesman_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) and (select private.my_salesman_id()) is not null);
create policy salesman_read on public.salesmen for select to authenticated
  using (id = (select private.my_salesman_id()));
create policy salesman_read on public.vegetables for select to authenticated
  using ((select private.my_salesman_id()) is not null);
create policy salesman_read on public.business for select to authenticated
  using ((select private.my_salesman_id()) is not null);
create policy salesman_read on public.orders for select to authenticated
  using (salesman_id = (select private.my_salesman_id()));
create policy salesman_read on public.order_items for select to authenticated
  using (salesman_id = (select private.my_salesman_id()));
create policy salesman_read on public.invoices for select to authenticated
  using (salesman_id = (select private.my_salesman_id()) and status <> 'draft');
create policy salesman_read on public.invoice_items for select to authenticated
  using (salesman_id = (select private.my_salesman_id()) and exists (
    select 1 from public.invoices i where i.id = invoice_id and i.salesman_id = (select private.my_salesman_id()) and i.status <> 'draft'
  ));
create policy salesman_read on public.payments for select to authenticated
  using (salesman_id = (select private.my_salesman_id()));
create policy salesman_read on public.notifications for select to authenticated
  using (recipient = 'salesman' and salesman_id = (select private.my_salesman_id()));

create policy salesman_insert on public.orders for insert to authenticated
  with check (salesman_id = (select private.my_salesman_id()) and status in ('sent','cancelled') and invoice_id is null);
create policy salesman_update on public.orders for update to authenticated
  using (salesman_id = (select private.my_salesman_id()) and status = 'sent' and invoice_id is null)
  with check (salesman_id = (select private.my_salesman_id()) and status in ('sent','cancelled') and invoice_id is null);
create policy salesman_insert on public.order_items for insert to authenticated
  with check (salesman_id = (select private.my_salesman_id()) and exists (
    select 1 from public.orders o where o.id = order_id and o.salesman_id = (select private.my_salesman_id()) and o.status = 'sent'
  ));
create policy salesman_update on public.order_items for update to authenticated
  using (salesman_id = (select private.my_salesman_id()) and exists (
    select 1 from public.orders o where o.id = order_id and o.salesman_id = (select private.my_salesman_id()) and o.status = 'sent'
  ))
  with check (salesman_id = (select private.my_salesman_id()) and exists (
    select 1 from public.orders o where o.id = order_id and o.salesman_id = (select private.my_salesman_id()) and o.status = 'sent'
  ));

-- RLS cannot compare OLD with NEW. Also lock the parent while editing an item,
-- so concurrent order acceptance and item writes cannot cross each other.
create function private.guard_salesman_order_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not (select private.is_admin()) then
    if tg_op = 'UPDATE' then
      if new.id is distinct from old.id or new.salesman_id is distinct from old.salesman_id then
        raise exception 'Order ownership and id are immutable' using errcode = '42501';
      end if;
      if tg_table_name = 'order_items' then
        if new.order_id is distinct from old.order_id then
          raise exception 'Cannot re-parent an order item' using errcode = '42501';
        end if;
      end if;
    end if;
    if tg_table_name = 'order_items' then
      perform 1 from public.orders o where o.id = new.order_id
        and o.salesman_id = (select private.my_salesman_id()) and o.status = 'sent' and o.invoice_id is null for update;
      if not found then
        raise exception 'Parent order is not editable' using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_salesman_order_write() from public, anon, authenticated;
create trigger guard_salesman_write before insert or update on public.orders
  for each row execute function private.guard_salesman_order_write();
create trigger guard_salesman_write before insert or update on public.order_items
  for each row execute function private.guard_salesman_order_write();

create function public.register_device(p_device_id text) returns text
language plpgsql security definer set search_path = '' as $$
declare existing_code text; next_number bigint := 0; n bigint; letter text; next_code text := '';
begin
  if not (select private.is_admin()) then
    raise exception 'Admin required' using errcode = '42501';
  end if;
  if p_device_id is null or length(trim(p_device_id)) = 0 then
    raise exception 'Device id required' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(170001);
  select code into existing_code from public.devices where id = p_device_id;
  if found then return existing_code; end if;
  select code into existing_code from public.devices order by length(code) desc, code collate "C" desc limit 1;
  if existing_code is not null then
    foreach letter in array regexp_split_to_array(existing_code, '') loop
      next_number := next_number * 26 + ascii(letter) - ascii('A') + 1;
    end loop;
  end if;
  n := next_number + 1;
  while n > 0 loop
    next_code := chr(65 + ((n - 1) % 26)::int) || next_code;
    n := (n - 1) / 26;
  end loop;
  insert into public.devices (id, code) values (p_device_id, next_code);
  return next_code;
end;
$$;

create function public.mark_notifications_read(p_ids text[]) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = clock_timestamp()
  where id = any(p_ids) and (
    (recipient = 'admin' and (select private.is_admin())) or
    (recipient = 'salesman' and salesman_id = (select private.my_salesman_id()))
  );
$$;
revoke all on function public.register_device(text), public.mark_notifications_read(text[]) from public, anon;
grant execute on function public.register_device(text), public.mark_notifications_read(text[]) to authenticated, service_role;

create function private.notify_order() returns trigger
language plpgsql security definer set search_path = '' as $$
declare kind text; target text; target_salesman text; payload jsonb;
begin
  payload := jsonb_build_object('order_id', new.id);
  if tg_op = 'INSERT' then
    if new.status = 'sent' then
      kind := 'order_new'; target := 'admin';
      select payload || jsonb_build_object('name_en', s.name_en, 'name_ur', s.name_ur)
        into payload from public.salesmen s where s.id = new.salesman_id;
    end if;
  elsif new.status is distinct from old.status then
    if new.status = 'accepted' then
      kind := 'order_accepted'; target := 'salesman'; target_salesman := new.salesman_id;
    elsif new.status = 'cancelled' then
      kind := 'order_cancelled';
      if (select private.my_salesman_id()) = new.salesman_id then target := 'admin';
      else target := 'salesman'; target_salesman := new.salesman_id;
      end if;
    end if;
  end if;
  if kind is not null then
    insert into public.notifications (id, recipient, salesman_id, type, entity_id, data)
      values (kind || ':' || new.id, target, target_salesman, kind, new.id, payload) on conflict (id) do nothing;
  end if;
  return new;
end;
$$;
create function private.notify_invoice() returns trigger
language plpgsql security definer set search_path = '' as $$
declare kind text;
begin
  if tg_op = 'INSERT' then
    if new.status = 'sent' then kind := 'invoice_new'; end if;
  elsif new.status is distinct from old.status then
    -- Touch even tombstones so the client's incremental cursor sees the visibility change.
    update public.invoice_items set updated_at = clock_timestamp() where invoice_id = new.id;
    if new.status = 'sent' then kind := 'invoice_new';
    elsif new.status = 'void' and old.status = 'sent' then kind := 'invoice_void';
    end if;
  elsif new.status = 'sent' and (new.items_total, new.cash_paid, new.due_date)
      is distinct from (old.items_total, old.cash_paid, old.due_date) then
    -- A bill he already has was corrected. Each correction is its own alert; a repeated sync changes nothing.
    kind := 'invoice_updated';
  end if;
  if kind is not null then
    insert into public.notifications (id, recipient, salesman_id, type, entity_id, data)
      values (kind || ':' || new.id || case when kind = 'invoice_updated' then ':' || (extract(epoch from clock_timestamp()) * 1000)::bigint else '' end,
        'salesman', new.salesman_id, kind, new.id,
        jsonb_build_object('invoice_id', new.id, 'invoice_no', new.invoice_no,
          'total', new.items_total + new.previous_balance - new.cash_paid, 'due_date', new.due_date))
      on conflict (id) do nothing;
  end if;
  return new;
end;
$$;
create function private.notify_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.invoice_id is null then
    insert into public.notifications (id, recipient, salesman_id, type, entity_id, data)
      values ('payment_received:' || new.id, 'salesman', new.salesman_id, 'payment_received', new.id,
        jsonb_build_object('amount', new.amount)) on conflict (id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function private.notify_order(), private.notify_invoice(), private.notify_payment() from public, anon, authenticated;
create trigger notify_order after insert or update on public.orders for each row execute function private.notify_order();
create trigger notify_invoice after insert or update on public.invoices for each row execute function private.notify_invoice();
create trigger notify_payment after insert on public.payments for each row execute function private.notify_payment();

-- The publication is created by Supabase (and by the test harness).
alter publication supabase_realtime add table public.profiles, public.salesmen,
  public.vegetables, public.vegetable_settings, public.business, public.settings,
  public.devices, public.purchases, public.orders, public.order_items, public.invoices,
  public.invoice_items, public.invoice_costs, public.payments, public.rate_list_overrides,
  public.notifications;

/* First admin bootstrap (run as the database owner):
   1. Create the owner's user in Authentication.
   2. Replace the email below and run:
   insert into public.profiles (id, role, username, display_name)
   select id, 'admin', 'admin', 'Admin' from auth.users where email = 'owner@example.com';
*/
