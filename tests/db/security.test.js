import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { readFile } from 'node:fs/promises'
import { INITIAL_VEGETABLES } from '../../src/data/dictionary.js'
import { bootDatabase, seedAccounts, TABLES, USERS } from './helpers.js'

let db, asUser, asAnon, asService
const rows = async (client, sql, params = []) => (await client.query(sql, params)).rows
const ids = async (client, table) => (await rows(client, `select id from public.${table} order by id`)).map((r) => r.id)
const orderUpsert = (client, { id = 'editable', salesman = 's1', status = 'sent', note = 'new', invoice = null } = {}) => client.query(`
  insert into public.orders (id, salesman_id, order_date, status, note, invoice_id, updated_at)
  values ($1, $2, '2026-12-17', $3, $4, $5, '2000-01-01')
  on conflict (id) do update set salesman_id = excluded.salesman_id, order_date = excluded.order_date,
    status = excluded.status, note = excluded.note, invoice_id = excluded.invoice_id, updated_at = excluded.updated_at
  returning *`, [id, salesman, status, note, invoice])
const itemUpsert = (client, { id = 'editable-item', order = 'editable', salesman = 's1', quantity = 2 } = {}) => client.query(`
  insert into public.order_items (id, order_id, salesman_id, vegetable_id, name_en, name_ur, quantity, unit, sort_order, updated_at)
  values ($1, $2, $3, 'potato', 'Potato', '', $4, 'kg', 0, '2000-01-01')
  on conflict (id) do update set order_id = excluded.order_id, salesman_id = excluded.salesman_id,
    vegetable_id = excluded.vegetable_id, name_en = excluded.name_en, name_ur = excluded.name_ur,
    quantity = excluded.quantity, unit = excluded.unit, sort_order = excluded.sort_order, updated_at = excluded.updated_at
  returning *`, [id, order, salesman, quantity])

beforeAll(async () => {
  ;({ db, asUser, asAnon, asService } = await bootDatabase())
})
afterAll(async () => { await db?.close() })
beforeEach(async () => {
  await db.exec(`truncate ${TABLES.map((t) => `public.${t}`).join(', ')}, auth.users cascade`)
  await db.exec(await readFile(new URL('../../supabase/migrations/20261217000003_seed.sql', import.meta.url), 'utf8'))
  await seedAccounts(db)
  await db.exec(`
    insert into public.vegetable_settings (id, invoice_margin) values ('potato', 12);
    insert into public.devices (id, code) values ('fixture-device', 'A');
    insert into public.purchases (id, purchase_date, vegetable_id, quantity, unit, price_per_unit, base_unit, base_quantity, cost_per_base)
      values ('purchase', '2026-12-17', 'potato', 10, 'kg', 20, 'kg', 10, 20);
    insert into public.rate_list_overrides (id, list_date, vegetable_id, override_rate)
      values ('override', '2026-12-17', 'potato', 22);
    insert into public.orders (id, salesman_id, order_date, status) values
      ('a-order', 's1', '2026-12-17', 'sent'), ('b-order', 's2', '2026-12-17', 'sent');
    insert into public.order_items (id, order_id, salesman_id, vegetable_id, quantity, unit) values
      ('a-item', 'a-order', 's1', 'potato', 2, 'kg'), ('b-item', 'b-order', 's2', 'potato', 2, 'kg');
    insert into public.invoices (id, invoice_no, salesman_id, invoice_date, due_date, status, items_total, previous_balance, cash_paid) values
      ('a-invoice', 'A-1', 's1', '2026-12-17', '2026-12-22', 'sent', 100, -10, 20),
      ('b-invoice', 'A-2', 's2', '2026-12-17', null, 'sent', 100, 0, 0),
      ('draft', 'A-3', 's1', '2026-12-17', null, 'draft', 100, 0, 0);
    insert into public.invoice_items (id, invoice_id, salesman_id, vegetable_id, quantity, unit, base_unit, base_quantity, rate_per_base, line_total) values
      ('a-line', 'a-invoice', 's1', 'potato', 2, 'kg', 'kg', 2, 50, 100),
      ('b-line', 'b-invoice', 's2', 'potato', 2, 'kg', 'kg', 2, 50, 100),
      ('draft-line', 'draft', 's1', 'potato', 2, 'kg', 'kg', 2, 50, 100);
    insert into public.invoice_costs (id, invoice_id, cost_total) values ('a-line', 'a-invoice', 40);
    insert into public.payments (id, salesman_id, amount, payment_date) values
      ('a-payment', 's1', 5, '2026-12-17'), ('b-payment', 's2', 5, '2026-12-17');
  `)
})

describe('read isolation', () => {
  it('exposes only the salesman’s rows and shared catalog/business, in both directions', async () => {
    for (const [user, prefix, salesman] of [[USERS.one, 'a', 's1'], [USERS.two, 'b', 's2']]) {
      await asUser(user, async (client) => {
        expect(await ids(client, 'profiles')).toEqual([user])
        expect(await ids(client, 'salesmen')).toEqual([salesman])
        for (const [table, suffix] of [['orders', 'order'], ['order_items', 'item'], ['invoices', 'invoice'], ['invoice_items', 'line'], ['payments', 'payment']]) {
          expect(await ids(client, table)).toEqual([`${prefix}-${suffix}`])
        }
        expect(await ids(client, 'notifications')).toEqual([`invoice_new:${prefix}-invoice`, `payment_received:${prefix}-payment`])
        expect(await ids(client, 'vegetables')).toHaveLength(29)
        expect(await ids(client, 'business')).toEqual(['main'])
      })
    }
  })

  it('returns zero rows from every admin-only table', async () => {
    await asUser(USERS.one, async (client) => {
      for (const table of ['purchases', 'invoice_costs', 'settings', 'vegetable_settings', 'rate_list_overrides', 'devices']) {
        expect(await ids(client, table), table).toEqual([])
      }
    })
  })

  it('hides a draft and its items, then sends the touched items past the previous sync cursor', async () => {
    const [before] = await rows(db, "select updated_at::text as cursor from public.invoice_items where id = 'draft-line'")
    await asUser(USERS.one, async (client) => {
      expect(await rows(client, "select id from public.invoices where id = 'draft'")).toEqual([])
      expect(await rows(client, "select id from public.invoice_items where id = 'draft-line'")).toEqual([])
    })
    await asUser(USERS.admin, (client) => client.exec("update public.invoices set status = 'sent' where id = 'draft'"))
    await asUser(USERS.one, async (client) => {
      expect(await rows(client, "select id from public.invoices where id = 'draft'")).toHaveLength(1)
      expect(await rows(client, "select id from public.invoice_items where id = 'draft-line' and updated_at > $1::timestamptz", [before.cursor]))
        .toEqual([{ id: 'draft-line' }])
    })
    const [sent] = await rows(db, "select updated_at::text as cursor from public.invoice_items where id = 'draft-line'")
    await asUser(USERS.admin, (client) => client.exec("update public.invoices set status = 'void' where id = 'draft'"))
    expect(await rows(db, "select id from public.invoice_items where id = 'draft-line' and updated_at > $1::timestamptz", [sent.cursor])).toHaveLength(1)
  })

  it('removes all reads and writes immediately when a salesman is blocked, even with an old JWT', async () => {
    await db.exec(`update public.profiles set is_active = false where id = '${USERS.one}'`)
    await asUser(USERS.one, async (client) => {
      for (const table of TABLES) expect(await ids(client, table), table).toEqual([])
    })
    await expect(asUser(USERS.one, (client) => orderUpsert(client))).rejects.toThrow()
    await asUser(USERS.one, (client) => client.query('select public.mark_notifications_read($1::text[])', [['invoice_new:a-invoice']]))
    expect((await rows(db, "select read_at from public.notifications where id = 'invoice_new:a-invoice'"))[0].read_at).toBeNull()
  })

  it('gives no access to an authenticated user without a profile or with a deleted profile', async () => {
    for (const user of [USERS.outsider, USERS.one]) {
      if (user === USERS.one) await db.exec(`update public.profiles set deleted_at = now() where id = '${user}'`)
      await asUser(user, async (client) => {
        for (const table of TABLES) expect(await ids(client, table), table).toEqual([])
      })
    }
  })

  it('denies anon every table and every exposed RPC', async () => {
    for (const table of TABLES) {
      await expect(asAnon((client) => ids(client, table))).rejects.toThrow(/permission denied/)
    }
    await expect(asAnon((client) => client.query("select public.register_device('anon')"))).rejects.toThrow(/permission denied/)
    await expect(asAnon((client) => client.query("select public.mark_notifications_read(array['invoice_new:a-invoice'])"))).rejects.toThrow(/permission denied/)
    await expect(asAnon((client) => client.query('select private.is_admin()'))).rejects.toThrow(/permission denied/)
  })
})

describe('salesman write boundaries', () => {
  it('upserts whole orders and items while sent, using server timestamps', async () => {
    await asUser(USERS.one, async (client) => {
      await orderUpsert(client)
      await itemUpsert(client)
      const order = (await orderUpsert(client, { note: 'changed' })).rows[0]
      const item = (await itemUpsert(client, { quantity: 5 })).rows[0]
      expect(order.note).toBe('changed')
      expect(item.quantity).toBe('5')
      expect(new Date(order.updated_at).getFullYear()).toBeGreaterThan(2000)
      expect(new Date(item.updated_at).getFullYear()).toBeGreaterThan(2000)
      await client.exec("update public.order_items set deleted_at = now() where id = 'editable-item'")
    })
    expect((await rows(db, "select deleted_at from public.order_items where id = 'editable-item'"))[0].deleted_at).not.toBeNull()
  })

  it('cannot update or upsert an accepted order or its items', async () => {
    await asUser(USERS.admin, (client) => client.exec("update public.orders set status = 'accepted' where id = 'a-order'"))
    await asUser(USERS.one, async (client) => {
      expect(await rows(client, "update public.orders set note = 'forbidden' where id = 'a-order' returning id")).toEqual([])
      expect(await rows(client, "update public.order_items set quantity = 99 where id = 'a-item' returning id")).toEqual([])
    })
    await expect(asUser(USERS.one, (client) => orderUpsert(client, { id: 'a-order' }))).rejects.toThrow()
    await expect(asUser(USERS.one, (client) => itemUpsert(client, { id: 'a-item', order: 'a-order' }))).rejects.toThrow()
    await expect(asUser(USERS.one, (client) => itemUpsert(client, { order: 'a-order' }))).rejects.toThrow()
  })

  it('cannot assign accepted/billed status, including on upsert or insert', async () => {
    for (const status of ['accepted', 'billed']) {
      await expect(asUser(USERS.one, (client) => orderUpsert(client, { status }))).rejects.toThrow()
      await expect(asUser(USERS.one, (client) => orderUpsert(client, { id: 'a-order', status }))).rejects.toThrow()
      await expect(asUser(USERS.one, (client) => client.query('update public.orders set status = $1 where id = $2', [status, 'a-order']))).rejects.toThrow()
    }
  })

  it('allows cancellation but makes cancelled rows and their items immutable to the salesman', async () => {
    await asUser(USERS.one, (client) => orderUpsert(client, { id: 'a-order', status: 'cancelled' }))
    await expect(asUser(USERS.one, (client) => orderUpsert(client, { id: 'a-order' }))).rejects.toThrow()
    await expect(asUser(USERS.one, (client) => itemUpsert(client, { id: 'a-item', order: 'a-order' }))).rejects.toThrow()
    await asUser(USERS.one, (client) => orderUpsert(client, { id: 'cancelled-on-insert', status: 'cancelled' }))
  })

  it('cannot write for another salesman, claim another row, assign an invoice or change ownership', async () => {
    await expect(asUser(USERS.one, (client) => orderUpsert(client, { salesman: 's2' }))).rejects.toThrow()
    await expect(asUser(USERS.one, (client) => orderUpsert(client, { id: 'b-order' }))).rejects.toThrow()
    await expect(asUser(USERS.one, (client) => orderUpsert(client, { id: 'a-order', salesman: 's2' }))).rejects.toThrow()
    await expect(asUser(USERS.one, (client) => orderUpsert(client, { invoice: 'a-invoice' }))).rejects.toThrow()
    await expect(asUser(USERS.one, (client) => orderUpsert(client, { id: 'a-order', invoice: 'a-invoice' }))).rejects.toThrow()
    await expect(asUser(USERS.one, (client) => itemUpsert(client, { order: 'b-order', salesman: 's2' }))).rejects.toThrow()
    await expect(asUser(USERS.one, (client) => itemUpsert(client, { order: 'b-order' }))).rejects.toThrow()
    await expect(asUser(USERS.one, (client) => itemUpsert(client, { id: 'b-item', order: 'a-order' }))).rejects.toThrow()
    await expect(asUser(USERS.one, (client) => itemUpsert(client, { id: 'a-item', order: 'b-order', salesman: 's2' }))).rejects.toThrow()
    await expect(asUser(USERS.one, (client) => client.exec("update public.orders set id = 'renamed' where id = 'a-order'"))).rejects.toThrow()
    await asUser(USERS.one, async (client) => {
      expect(await rows(client, "update public.orders set note = 'forbidden' where id = 'b-order' returning id")).toEqual([])
    })
  })

  it('cannot re-parent an item even between two of his own editable orders', async () => {
    await asUser(USERS.one, (client) => orderUpsert(client))
    await expect(asUser(USERS.one, (client) => itemUpsert(client, { id: 'a-item' }))).rejects.toThrow(/re-parent/)
    await expect(asUser(USERS.one, (client) => client.exec("update public.order_items set order_id = 'editable' where id = 'a-item'"))).rejects.toThrow(/re-parent/)
    expect((await rows(db, "select order_id from public.order_items where id = 'a-item'"))[0].order_id).toBe('a-order')
  })

  it('cannot insert protected rows, change invoice/payment/catalog rows, or escalate his profile', async () => {
    const forbiddenInserts = [
      "insert into public.invoices (id, invoice_no, salesman_id, invoice_date) values ('bad', 'BAD', 's1', current_date)",
      "insert into public.payments (id, salesman_id, amount, payment_date) values ('bad', 's1', 1, current_date)",
      "insert into public.vegetables (id, name_en, default_unit) values ('bad', 'Bad', 'kg')",
      "insert into public.notifications (id, recipient, salesman_id, type, entity_id) values ('bad', 'salesman', 's1', 'fake', 'bad')",
      "insert into public.profiles (id, role, username, display_name) values ('00000000-0000-0000-0000-000000000004', 'admin', 'bad', 'Bad')",
    ]
    for (const sql of forbiddenInserts) await expect(asUser(USERS.one, (client) => client.exec(sql))).rejects.toThrow()
    await asUser(USERS.one, async (client) => {
      for (const sql of [
        "update public.invoices set items_total = 0 where id = 'a-invoice' returning id",
        "update public.invoice_items set line_total = 0 where id = 'a-line' returning id",
        "update public.payments set amount = 999 where id = 'a-payment' returning id",
        "update public.vegetables set name_en = 'bad' where id = 'potato' returning id",
        "update public.salesmen set opening_balance = 0 where id = 's1' returning id",
      ]) expect(await rows(client, sql)).toEqual([])
    })
    await expect(asUser(USERS.one, (client) => client.exec(`update public.profiles set role = 'admin', salesman_id = null where id = '${USERS.one}'`))).rejects.toThrow(/permission denied/)
    await expect(asUser(USERS.one, (client) => client.exec("update public.notifications set read_at = now()"))).rejects.toThrow(/permission denied/)
  })
})

describe('server notifications and RPCs', () => {
  it('creates each event once and routes new, accepted and cancelled orders correctly', async () => {
    await asUser(USERS.one, (client) => orderUpsert(client))
    await asUser(USERS.one, (client) => orderUpsert(client, { note: 'retry' }))
    await asUser(USERS.admin, (client) => client.exec("update public.orders set status = 'accepted' where id = 'editable'"))
    await asUser(USERS.admin, (client) => client.exec("update public.orders set status = 'accepted' where id = 'editable'"))
    await asUser(USERS.one, (client) => client.exec("update public.orders set status = 'cancelled' where id = 'a-order'"))
    await asUser(USERS.admin, (client) => client.exec("update public.orders set status = 'cancelled' where id = 'b-order'"))
    const events = await rows(db, "select id, recipient, salesman_id, data from public.notifications where entity_id in ('editable','a-order','b-order') order by id")
    expect(events).toContainEqual({ id: 'order_new:editable', recipient: 'admin', salesman_id: null, data: { order_id: 'editable', name_en: 'First', name_ur: 'اول' } })
    expect(events.filter((n) => n.id === 'order_new:editable')).toHaveLength(1)
    expect(events.filter((n) => n.id === 'order_accepted:editable')).toEqual([{ id: 'order_accepted:editable', recipient: 'salesman', salesman_id: 's1', data: { order_id: 'editable' } }])
    expect(events.find((n) => n.id === 'order_cancelled:a-order')).toMatchObject({ recipient: 'admin', salesman_id: null })
    expect(events.find((n) => n.id === 'order_cancelled:b-order')).toMatchObject({ recipient: 'salesman', salesman_id: 's2' })
    // Re-entering a state does not duplicate its deterministic event id.
    await asUser(USERS.admin, (client) => client.exec("update public.orders set status = 'sent' where id = 'editable'; update public.orders set status = 'accepted' where id = 'editable'"))
    expect(await rows(db, "select id from public.notifications where id = 'order_accepted:editable'")).toHaveLength(1)
  })

  it('tells the salesman when a sent bill is corrected, but not when the same bill is synced again', async () => {
    const changed = () => rows(db, "select recipient, salesman_id, data->>'due_date' as due from public.notifications where type = 'invoice_updated' and entity_id = 'a-invoice'")
    await asUser(USERS.admin, (client) => client.exec("update public.invoices set note = note where id = 'a-invoice'"))
    expect(await changed()).toEqual([])
    await asUser(USERS.admin, (client) => client.exec("update public.invoices set due_date = '2026-12-30' where id = 'a-invoice'"))
    expect(await changed()).toEqual([{ recipient: 'salesman', salesman_id: 's1', due: '2026-12-30' }])
  })

  it('notifies when an invoice is first sent, voided, and paid separately, with no duplicate invoice cash notification', async () => {
    expect((await rows(db, "select data from public.notifications where id = 'invoice_new:a-invoice'"))[0].data)
      .toEqual({ invoice_id: 'a-invoice', invoice_no: 'A-1', total: 70, due_date: '2026-12-22' })
    expect(await rows(db, "select id from public.notifications where entity_id = 'draft'")).toEqual([])
    await asUser(USERS.admin, (client) => client.exec(`
      update public.invoices set status = 'sent' where id = 'draft';
      update public.invoices set status = 'sent' where id = 'draft';
      update public.invoices set status = 'void' where id = 'draft';
      update public.invoices set status = 'void' where id = 'draft';
      insert into public.payments (id, salesman_id, invoice_id, amount, payment_date)
        values ('invoice-cash', 's1', 'a-invoice', 20, current_date);
      insert into public.payments (id, salesman_id, amount, payment_date)
        values ('standalone', 's1', 25, current_date) on conflict (id) do nothing;
      insert into public.payments (id, salesman_id, amount, payment_date)
        values ('standalone', 's1', 25, current_date) on conflict (id) do nothing;
    `))
    expect(await rows(db, "select type, recipient, salesman_id from public.notifications where entity_id = 'draft' order by type"))
      .toEqual([{ type: 'invoice_new', recipient: 'salesman', salesman_id: 's1' }, { type: 'invoice_void', recipient: 'salesman', salesman_id: 's1' }])
    expect(await rows(db, "select id from public.notifications where entity_id = 'invoice-cash'")).toEqual([])
    expect(await rows(db, "select data from public.notifications where entity_id = 'standalone'")).toEqual([{ data: { amount: 25 } }])
  })

  it('marks only the caller’s notifications and touches their sync clocks', async () => {
    const all = (await rows(db, 'select id from public.notifications')).map((n) => n.id)
    const [before] = await rows(db, "select updated_at::text as cursor from public.notifications where id = 'invoice_new:a-invoice'")
    await asUser(USERS.one, (client) => client.query('select public.mark_notifications_read($1::text[])', [all]))
    expect(await rows(db, "select id from public.notifications where read_at is not null order by id"))
      .toEqual([{ id: 'invoice_new:a-invoice' }, { id: 'payment_received:a-payment' }])
    expect(await rows(db, "select id from public.notifications where id = 'invoice_new:a-invoice' and updated_at > $1::timestamptz", [before.cursor])).toHaveLength(1)
    await asUser(USERS.admin, (client) => client.query('select public.mark_notifications_read($1::text[])', [all]))
    expect(await rows(db, "select id from public.notifications where recipient = 'admin' and read_at is null")).toEqual([])
    expect(await rows(db, "select id from public.notifications where salesman_id = 's2' and read_at is not null")).toEqual([])
  })

  it('registers devices as A, B, ... Z, AA and preserves an existing assignment', async () => {
    await db.exec('delete from public.devices')
    await asUser(USERS.admin, async (client) => {
      for (let n = 0; n < 28; n++) {
        const expected = n < 26 ? String.fromCharCode(65 + n) : `A${String.fromCharCode(65 + n - 26)}`
        expect((await rows(client, 'select public.register_device($1) as code', [`device-${n}`]))[0].code).toBe(expected)
      }
      expect((await rows(client, "select public.register_device('device-0') as code"))[0].code).toBe('A')
    })
    await expect(asUser(USERS.one, (client) => client.query("select public.register_device('bad')"))).rejects.toThrow(/Admin required/)
    await expect(asUser(USERS.admin, (client) => client.query("select public.register_device('')"))).rejects.toThrow(/Device id required/)
  })
})

describe('schema invariants and privileges', () => {
  it('allows one admin, requires the right salesman link and disallows duplicate salesman profiles', async () => {
    await expect(db.exec(`insert into public.profiles (id, role, username, display_name) values ('${USERS.outsider}', 'admin', 'admin2', 'Admin 2')`)).rejects.toThrow(/unique/)
    await expect(db.exec(`insert into public.profiles (id, role, username, display_name) values ('${USERS.outsider}', 'salesman', 'missing', 'Missing')`)).rejects.toThrow(/check constraint/)
    await expect(db.exec(`insert into public.profiles (id, role, username, display_name, salesman_id) values ('${USERS.outsider}', 'salesman', 'duplicate', 'Duplicate', 's1')`)).rejects.toThrow(/unique/)
    await expect(db.exec(`update public.profiles set username = 'UPPER' where id = '${USERS.one}'`)).rejects.toThrow(/check constraint/)
  })

  it('enables RLS, indexes updated_at and publishes every public table', async () => {
    const tables = await rows(db, `select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' order by c.relname`)
    expect(tables.map((t) => t.relname)).toEqual([...TABLES].sort())
    expect(tables.every((t) => t.relrowsecurity)).toBe(true)
    const indexes = await rows(db, "select tablename from pg_indexes where schemaname = 'public' and indexdef like '%(updated_at)%'")
    expect(indexes.map((i) => i.tablename).sort()).toEqual([...TABLES].sort())
    const published = await rows(db, "select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'")
    expect(published.map((p) => p.tablename).sort()).toEqual([...TABLES].sort())
  })

  it('has no authenticated DELETE privilege and restricts profiles, devices and notifications to SELECT', async () => {
    for (const table of TABLES) {
      const [privilege] = await rows(db, "select has_table_privilege('authenticated', $1, 'DELETE') as allowed", [`public.${table}`])
      expect(privilege.allowed, table).toBe(false)
    }
    for (const table of ['profiles', 'devices', 'notifications']) {
      for (const privilege of ['INSERT', 'UPDATE']) {
        expect((await rows(db, 'select has_table_privilege(\'authenticated\', $1, $2) as allowed', [`public.${table}`, privilege]))[0].allowed).toBe(false)
      }
    }
    await expect(asUser(USERS.admin, (client) => client.exec("delete from public.orders where id = 'a-order'"))).rejects.toThrow(/permission denied/)
  })

  it('grants explicit service role access and denies a blocked admin', async () => {
    await asService(async (client) => {
      for (const table of TABLES) expect((await ids(client, table)).length, table).toBeGreaterThan(0)
      await client.exec("update public.profiles set is_active = false where role = 'admin'")
    })
    await asUser(USERS.admin, async (client) => {
      for (const table of TABLES) expect(await ids(client, table), table).toEqual([])
    })
    await expect(asUser(USERS.admin, (client) => client.query("select public.register_device('blocked')"))).rejects.toThrow(/Admin required/)
  })

  it('uses the server clock for every synced table on both insert and update', async () => {
    for (const table of TABLES) {
      expect(await rows(db, `select id from public.${table} where updated_at is null`)).toEqual([])
      // Setting even a far-future client timestamp must never poison a sync cursor.
      await db.exec(`update public.${table} set updated_at = '2999-01-01'`)
      expect(await rows(db, `select id from public.${table} where updated_at >= '2999-01-01'`)).toEqual([])
    }
    await asUser(USERS.one, async (client) => {
      const inserted = (await orderUpsert(client)).rows[0]
      const updated = (await orderUpsert(client, { note: 'next' })).rows[0]
      expect(new Date(inserted.updated_at).getFullYear()).toBeGreaterThan(2000)
      expect(new Date(updated.updated_at).getTime()).toBeGreaterThanOrEqual(new Date(inserted.updated_at).getTime())
    })
  })

  it('retains tombstones in incremental reads and preserves financial rows after deleting a login', async () => {
    await db.exec("update public.orders set deleted_at = now() where id = 'a-order'")
    await asUser(USERS.one, async (client) => {
      const [order] = await rows(client, "select deleted_at from public.orders where id = 'a-order'")
      expect(order.deleted_at).not.toBeNull()
    })
    // Supabase Auth deletes auth.users with its own database authority.
    await db.exec(`delete from auth.users where id = '${USERS.one}'`)
    expect(await rows(db, "select id from public.profiles where salesman_id = 's1'")).toEqual([])
    expect(await rows(db, "select id from public.salesmen where id = 's1'")).toHaveLength(1)
    expect(await rows(db, "select id from public.invoices where id = 'a-invoice'")).toHaveLength(1)
    expect(await rows(db, "select id from public.payments where id = 'a-payment'")).toHaveLength(1)
  })

  it('checks units, quantities, money, singleton ids and parent ownership', async () => {
    for (const sql of [
      "update public.order_items set quantity = 0 where id = 'a-item'",
      "update public.invoice_items set unit = 'tonne' where id = 'a-line'",
      "update public.invoice_items set base_unit = 'bag' where id = 'a-line'",
      "update public.invoice_items set line_total = -1 where id = 'a-line'",
      "update public.payments set amount = 0 where id = 'a-payment'",
      "update public.settings set default_due_days = 366",
      "update public.vegetable_settings set bag_kg = -1",
      "insert into public.settings (id) values ('other')",
      "insert into public.business (id) values ('other')",
      "update public.salesmen set name_en = '', name_ur = ' ' where id = 's1'",
    ]) await expect(db.exec(sql)).rejects.toThrow(/check constraint/)
    for (const sql of [
      "update public.order_items set salesman_id = 's2' where id = 'a-item'",
      "update public.invoice_items set salesman_id = 's2' where id = 'a-line'",
      "update public.payments set invoice_id = 'b-invoice' where id = 'a-payment'",
      "update public.invoice_costs set invoice_id = 'b-invoice' where id = 'a-line'",
    ]) await expect(db.exec(sql)).rejects.toThrow(/foreign key/)
    await db.exec("update public.salesmen set opening_balance = -100 where id = 's1'; update public.invoices set previous_balance = -100 where id = 'a-invoice'")
  })

  it('seeds exactly the dictionary, in order, and reruns without duplicating rows', async () => {
    const expected = INITIAL_VEGETABLES.map((v, i) => ({ id: v.id, name_en: v.en, name_ur: v.ur, default_unit: v.defaultUnit.toLowerCase(), sort_order: i }))
    expect(await rows(db, 'select id, name_en, name_ur, default_unit, sort_order from public.vegetables order by sort_order')).toEqual(expected)
    await db.exec(await readFile(new URL('../../supabase/migrations/20261217000003_seed.sql', import.meta.url), 'utf8'))
    expect(await ids(db, 'vegetables')).toHaveLength(29)
    expect((await rows(db, "select name_ur, name_en from public.business where id = 'main'"))[0])
      .toEqual({ name_ur: 'ہول سیل سبزی سپلائی', name_en: 'Wholesale Sabzi Supply' })
    expect((await rows(db, "select default_invoice_margin, default_shop_margin, default_due_days, round_to_five from public.settings where id = 'main'"))[0])
      .toEqual({ default_invoice_margin: '12', default_shop_margin: '12', default_due_days: 5, round_to_five: false })
  })
})

describe('owner username', () => {
  const rename = (client, name) => rows(client, 'select public.set_owner_username($1) as value', [name])
  it('lets only the owner change only their own username', async () => {
    await expect(asAnon(client => rename(client, 'boss'))).rejects.toThrow(/permission denied/)
    await expect(asUser(USERS.one, client => rename(client, 'boss'))).rejects.toMatchObject({ code: '42501' })
    expect(await asUser(USERS.admin, client => rename(client, ' Boss '))).toEqual([{ value: 'boss' }])
    expect((await db.query('select username from public.profiles order by username')).rows.map(row => row.username)).toEqual(['boss', 'first', 'second'])
  })
  it('refuses invalid names and names a salesman uses', async () => {
    await expect(asUser(USERS.admin, client => rename(client, 'a b'))).rejects.toMatchObject({ code: '22023' })
    await expect(asUser(USERS.admin, client => rename(client, null))).rejects.toMatchObject({ code: '22023' })
    await expect(asUser(USERS.admin, client => rename(client, 'first'))).rejects.toMatchObject({ code: '23505' })
  })
})
