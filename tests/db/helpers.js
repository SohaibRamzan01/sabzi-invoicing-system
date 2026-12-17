import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

export const TABLES = [
  'profiles', 'salesmen', 'vegetables', 'vegetable_settings', 'business', 'settings',
  'devices', 'purchases', 'orders', 'order_items', 'invoices', 'invoice_items',
  'invoice_costs', 'payments', 'rate_list_overrides', 'notifications',
]
export const USERS = {
  admin: '00000000-0000-0000-0000-000000000001',
  one: '00000000-0000-0000-0000-000000000002',
  two: '00000000-0000-0000-0000-000000000003',
  outsider: '00000000-0000-0000-0000-000000000004',
}

export async function bootDatabase() {
  const db = new PGlite()
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$
      select (nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub')::uuid;
    $$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    create publication supabase_realtime;
  `)
  for (const file of ['20261217000001_schema.sql', '20261217000002_security.sql', '20261217000003_seed.sql', '20261218000001_owner_username.sql']) {
    await db.exec(await readFile(join(import.meta.dirname, '../../supabase/migrations', file), 'utf8'))
  }
  // Transaction-local identity prevents role/claim leakage, including after errors.
  const asRole = (role, userId, fn) => db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`)
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(userId ? { sub: userId } : {})])
    return fn(tx)
  })
  return {
    db,
    asUser: (userId, fn) => asRole('authenticated', userId, fn),
    asAnon: (fn) => asRole('anon', null, fn),
    asService: (fn) => asRole('service_role', null, fn),
  }
}

export async function seedAccounts(db) {
  for (const [name, id] of Object.entries(USERS)) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${name}@sabzi.local`])
  }
  await db.exec(`
    insert into public.salesmen (id, name_en, name_ur) values ('s1','First','اول'), ('s2','Second','دوم');
    insert into public.profiles (id, role, username, display_name, salesman_id) values
      ('${USERS.admin}', 'admin', 'admin', 'Admin', null),
      ('${USERS.one}', 'salesman', 'first', 'First', 's1'),
      ('${USERS.two}', 'salesman', 'second', 'Second', 's2');
  `)
}
