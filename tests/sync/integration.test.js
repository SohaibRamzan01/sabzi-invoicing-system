import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeAll, beforeEach, afterAll, afterEach, describe, expect, it } from 'vitest'
import { createDevService } from '../../scripts/dev-service.mjs'
import { createDb, SYNC_TABLES } from '../../src/db/schema.js'
import { createRepo, ValidationError } from '../../src/db/repo.js'
import { createSync } from '../../src/db/sync.js'
import { RemoteError } from '../../src/db/remote/errors.js'

let service, admin, salesman
const phones = []
async function phone(email, password, role) {
  const base = service.remote()
  const session = await base.signIn({ email: email === 'admin' ? 'owner@example.com' : `${email}@sabzi.local`, password })
  const profile = await base.getProfile(session.userId)
  let offline = false
  const requested = []
  const remote = new Proxy(base, { get(target, key) {
    if (typeof target[key] !== 'function') return target[key]
    return (...args) => {
      if (key === 'pull') requested.push(args[0])
      if (offline && !['getSession', 'subscribe', 'onSignedOut'].includes(key)) return Promise.reject(new RemoteError('network', 'offline', 'Offline'))
      return target[key](...args)
    }
  } })
  const db = createDb(`${role}-${crypto.randomUUID()}`)
  const signedOut = []
  const sync = createSync({ db, remote, role, onSignedOut: reason => signedOut.push(reason) })
  const repo = createRepo({ db, user: { id: session.userId, role, salesmanId: profile.salesman_id } })
  const value = { db, remote, base, repo, sync, signedOut, requested, setOffline(value) { offline = value } }
  phones.push(value)
  await sync.syncNow()
  expect(sync.getState().state).toBe('synced')
  return value
}
const items = () => ['potato', 'onion', 'tomato', 'ginger', 'garlic'].map(vegetableId => ({ vegetableId, quantity: 5, unit: 'kg' }))
const invoiceDraft = extra => ({ salesmanId: 'ali', invoiceDate: '2026-12-17', dueDate: '2026-12-23', cashPaid: 100,
  lines: [{ vegetableId: 'potato', name_en: 'Potato', quantity: 5, unit: 'kg', pricePerUnit: 100, marginPercent: 12 }], send: true, ...extra })

beforeAll(async () => { service = await createDevService() })
beforeEach(async () => {
  await service.db.exec('truncate notifications, payments, invoice_costs, invoice_items, invoices, order_items, orders, purchases, rate_list_overrides, devices cascade')
  await service.db.exec("update profiles set is_active=true; update salesmen set login_active=true where id='ali'")
  admin = await phone('admin', 'admin1234', 'admin')
  salesman = await phone('ali', 'ali12345', 'salesman')
})
afterEach(async () => {
  for (const phone of phones.splice(0)) {
    phone.sync.stop()
    await phone.db.delete()
  }
})
afterAll(async () => { await service.db.close() })

describe('offline phones using real migrations and RLS', () => {
  it('delivers an offline five-item order and notification, never pulls private tables', async () => {
    salesman.setOffline(true)
    const order = await salesman.repo.createOrder({ items: items(), note: 'Morning' })
    await salesman.sync.syncNow()
    expect(salesman.sync.getState().state).toBe('offline')
    expect(await salesman.db.outbox.count()).toBe(6)
    salesman.setOffline(false)
    await salesman.sync.syncNow()
    await admin.sync.syncNow()
    expect((await admin.db.orders.get(order.id)).note).toBe('Morning')
    expect(await admin.db.order_items.where('order_id').equals(order.id).count()).toBe(5)
    expect(await admin.db.notifications.count()).toBe(1)
    for (const { name, roles } of SYNC_TABLES) if (!roles.includes('salesman')) expect(salesman.requested).not.toContain(name)
  })

  it('retries a committed request whose response was lost without duplicates', async () => {
    const order = await salesman.repo.createOrder({ items: items() })
    const original = salesman.base.upsert
    let lose = true
    salesman.base.upsert = async (...args) => {
      await original(...args)
      if (lose) {
        lose = false
        throw new RemoteError('network', 'lost', 'Response lost')
      }
    }
    await salesman.sync.syncNow()
    expect(await salesman.db.outbox.count()).toBe(6)
    await salesman.sync.syncNow()
    expect(await salesman.db.outbox.count()).toBe(0)
    expect((await service.db.query('select * from orders where id=$1', [order.id])).rows).toHaveLength(1)
    expect((await service.db.query('select * from notifications where entity_id=$1', [order.id])).rows).toHaveLength(1)
    expect((await service.db.query('select * from order_items where order_id=$1', [order.id])).rows).toHaveLength(5)
  })

  it('isolates forbidden offline edits, restores server rows and continues later writes', async () => {
    const order = await salesman.repo.createOrder({ items: items() })
    await salesman.sync.syncNow()
    await admin.sync.syncNow()
    salesman.setOffline(true)
    const oldItems = await salesman.db.order_items.where('order_id').equals(order.id).toArray()
    await salesman.repo.updateOrder(order.id, { items: oldItems.map(item => ({ ...item, quantity: 99 })), note: 'stale' })
    const later = await salesman.repo.createOrder({ items: items(), note: 'later' })
    await admin.repo.acceptOrder(order.id)
    await admin.sync.syncNow()
    salesman.setOffline(false)
    await salesman.sync.syncNow()
    expect(salesman.sync.getState().state).toBe('synced')
    expect((await salesman.db.orders.get(order.id)).status).toBe('accepted')
    expect((await salesman.db.order_items.get(oldItems[0].id)).quantity).toBe(5)
    expect(await salesman.db.sync_errors.count()).toBe(6)
    expect((await service.db.query('select note from orders where id=$1', [later.id])).rows[0].note).toBe('later')
    expect(await salesman.db.outbox.count()).toBe(0)
  })

  it('propagates tombstones', async () => {
    const payment = await admin.repo.savePayment({ salesman_id: 'ali', amount: 50 })
    await admin.sync.syncNow()
    await salesman.sync.syncNow()
    await admin.repo.deletePayment(payment.id)
    await admin.sync.syncNow()
    await salesman.sync.syncNow()
    expect((await salesman.db.payments.get(payment.id)).deleted_at).toBeTruthy()
  })

  it('sends correct public invoices and never stores costs on the salesman phone', async () => {
    const invoice = await admin.repo.saveInvoice(invoiceDraft())
    expect(invoice.previous_balance).toBe(2000)
    await admin.sync.syncNow()
    await salesman.sync.syncNow()
    const received = await salesman.db.invoices.get(invoice.id)
    expect(received).toMatchObject({ items_total: 560, due_date: '2026-12-23', cash_paid: 100, previous_balance: 2000 })
    expect(await salesman.db.invoice_costs.count()).toBe(0)
    for (const table of salesman.db.tables) {
      for (const row of await table.toArray()) expect(Object.keys(row).some(key => /cost|margin|profit/.test(key))).toBe(false)
    }
  })

  it('receives items when an old hidden draft becomes visible past the cursor', async () => {
    const draft = await admin.repo.saveInvoice(invoiceDraft({ send: false }))
    expect(draft.invoice_no).toBe('')
    await admin.sync.syncNow()
    // Make the hidden items older than the overlap, then advance the public item cursor.
    await service.db.exec('alter table invoice_items disable trigger set_updated_at')
    await service.db.query("update invoice_items set updated_at='2020-01-01' where invoice_id=$1", [draft.id])
    await service.db.exec('alter table invoice_items enable trigger set_updated_at')
    await admin.repo.saveInvoice(invoiceDraft())
    await admin.sync.syncNow()
    await salesman.sync.syncNow()
    expect(await salesman.db.invoices.get(draft.id)).toBeUndefined()
    await admin.repo.sendInvoice(draft.id)
    await admin.sync.syncNow()
    await salesman.sync.syncNow()
    expect((await salesman.db.invoices.get(draft.id)).status).toBe('sent')
    expect(await salesman.db.invoice_items.where('invoice_id').equals(draft.id).count()).toBe(1)
  })

  it('wipes a blocked salesman but retains offline unsent rows after network failure', async () => {
    salesman.setOffline(true)
    await salesman.repo.createOrder({ items: items() })
    await salesman.sync.syncNow()
    expect(salesman.signedOut).toEqual([])
    expect(await salesman.db.outbox.count()).toBe(6)
    salesman.setOffline(false)
    await admin.remote.manageSalesman({ action: 'block', salesmanId: 'ali' })
    await salesman.sync.syncNow()
    expect(salesman.signedOut).toEqual(['blocked'])
    expect(await Dexie.exists(salesman.db.name)).toBe(false)
  })

  it('keeps unsent admin bills when the login expires or the profile cannot be found', async () => {
    const draft = await admin.repo.saveInvoice(invoiceDraft())
    const waiting = await admin.db.outbox.count()
    const { upsert, getProfile } = admin.base
    admin.base.upsert = async () => { throw new RemoteError('auth', '42501', 'permission denied') }
    await admin.sync.syncNow()
    admin.base.upsert = upsert
    admin.base.getProfile = async () => null
    await admin.sync.syncNow()
    expect(admin.signedOut).toEqual(['signedOut', 'signedOut'])
    expect(await admin.db.outbox.count()).toBe(waiting)
    expect(await admin.db.sync_errors.count()).toBe(0)
    admin.base.getProfile = getProfile
    await admin.sync.syncNow()
    expect(await admin.db.outbox.count()).toBe(0)
    expect((await service.db.query('select status from invoices where id=$1', [draft.id])).rows[0].status).toBe('sent')
  })

  it('changes invoice cash only through its invoice', async () => {
    const draft = await admin.repo.saveInvoice(invoiceDraft())
    await expect(admin.repo.deletePayment(`cash:${draft.id}`)).rejects.toMatchObject({ code: 'linked_to_invoice' })
    expect((await admin.db.payments.get(`cash:${draft.id}`)).deleted_at).toBeFalsy()
  })

  it('keeps a local edit queued while its previous version is in flight', async () => {
    const row = await admin.repo.saveBusiness({ name_en: 'First' })
    const original = admin.base.upsert
    let release, entered
    const enteredPromise = new Promise(resolve => { entered = resolve })
    const gate = new Promise(resolve => { release = resolve })
    let once = true
    admin.base.upsert = async (...args) => {
      if (once) {
        once = false
        entered()
        await gate
      }
      return original(...args)
    }
    const syncing = admin.sync.syncNow()
    await enteredPromise
    await admin.repo.saveBusiness({ id: row.id, name_en: 'Second' })
    release()
    await syncing
    expect((await admin.db.business.get('main')).name_en).toBe('Second')
    expect(await admin.db.outbox.count()).toBe(1)
    await admin.sync.syncNow()
    expect((await service.db.query("select name_en from business where id='main'")).rows[0].name_en).toBe('Second')
  })

  it('numbers atomically, keeps sent numbers, maintains one cash row and restores voided orders', async () => {
    const order = await salesman.repo.createOrder({ items: items() })
    await salesman.sync.syncNow()
    await admin.sync.syncNow()
    await admin.repo.acceptOrder(order.id)
    const first = await admin.repo.saveInvoice(invoiceDraft({ orderId: order.id }))
    const [second, third] = await Promise.all([admin.repo.saveInvoice(invoiceDraft()), admin.repo.saveInvoice(invoiceDraft())])
    expect([first.invoice_no, second.invoice_no, third.invoice_no]).toEqual(['A-0001', 'A-0002', 'A-0003'])
    const lines = (await admin.db.invoice_items.where('invoice_id').equals(first.id).toArray()).map(row => ({ ...row, pricePerUnit: 100, marginPercent: 12 }))
    const edited = await admin.repo.saveInvoice(invoiceDraft({ id: first.id, lines, cashPaid: 250 }))
    // Two later bills exist by now. The first bill still shows the balance it was sent with.
    expect(edited.previous_balance).toBe(first.previous_balance)
    await admin.repo.saveInvoice(invoiceDraft({ id: first.id, lines, cashPaid: 300 }))
    expect(edited.invoice_no).toBe(first.invoice_no)
    expect(await admin.db.payments.where('invoice_id').equals(first.id).count()).toBe(1)
    await admin.sync.syncNow()
    expect(admin.sync.getState().state).toBe('synced')
    expect((await service.db.query('select amount from payments where invoice_id=$1', [first.id])).rows).toEqual([{ amount: '300' }])
    await admin.repo.saveInvoice(invoiceDraft({ id: first.id, lines, cashPaid: 0 }))
    expect((await admin.db.payments.get(`cash:${first.id}`)).deleted_at).toBeTruthy()
    await admin.repo.saveInvoice(invoiceDraft({ id: first.id, lines, cashPaid: 200 }))
    await admin.repo.voidInvoice(first.id)
    expect((await admin.db.orders.get(order.id))).toMatchObject({ status: 'accepted', invoice_id: null })
    await admin.sync.syncNow()
    await salesman.sync.syncNow()
    expect((await salesman.db.orders.get(order.id))).toMatchObject({ status: 'accepted', invoice_id: null })
    expect((await salesman.db.payments.get(`cash:${first.id}`)).deleted_at).toBeTruthy()
  })

  it('validates locally and rolls back all rows and queue entries', async () => {
    await expect(admin.repo.saveInvoice(invoiceDraft({ lines: [{ vegetableId: 'potato', quantity: -5, unit: 'kg' }] }))).rejects.toBeInstanceOf(ValidationError)
    expect(await admin.db.outbox.count()).toBe(0)
    expect(await admin.db.invoices.count()).toBe(0)
  })

  it('pages an initial pull beyond 500 rows and keeps stable snapshots', async () => {
    await service.db.query("insert into purchases(id,vegetable_id,purchase_date,quantity,unit,price_per_unit,base_unit,base_quantity,cost_per_base) select 'p'||n,'potato','2026-12-17',1,'kg',10,'kg',1,10 from generate_series(1,505) n")
    const old = admin.sync.getState()
    expect(admin.sync.getState()).toBe(old)
    const a = admin.sync.syncNow()
    const b = admin.sync.syncNow()
    expect(a).toBe(b)
    await a
    expect(await admin.db.purchases.count()).toBe(505)
    expect(admin.sync.getState()).toBe(admin.sync.getState())
  })
})
