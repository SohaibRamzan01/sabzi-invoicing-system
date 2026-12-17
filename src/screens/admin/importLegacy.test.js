import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { convertLegacy, hasLegacyData } from './importLegacy'
import { computeLedger } from '@/lib/ledger'
import { createDb } from '@/db/schema'
import { createRepo } from '@/db/repo'
import { createDevService } from '../../../scripts/dev-service.mjs'
import { createSync } from '@/db/sync'

const item = extra => ({ vegetableId: 'potato', quantity: 2, unit: 'kg', mandiRate: 80, sellingRate: 100, marginPercent: 25, ...extra })
const bill = extra => ({ id: 'first', shopkeeperName: 'Ali', invoiceDate: '2026-12-16', previousBalance: 1000, cashPaid: 50, items: [item()], ...extra })
const source = (bills, extra = {}) => ({ sabzi_saved_invoices_history: JSON.stringify(bills), ...extra })
const ledger = (payload, salesman = payload.tables.salesmen[0]) => computeLedger({ openingBalance: salesman.opening_balance, invoices: payload.tables.invoices.filter(row => row.salesman_id === salesman.id), payments: payload.tables.payments.filter(row => row.salesman_id === salesman.id) })
const databases = []
afterEach(async () => { for (const db of databases.splice(0)) await db.delete() })
const phone = role => {
  const db = createDb(`admin-import-${crypto.randomUUID()}`)
  databases.push(db)
  return { db, repo: createRepo({ db, user: { role } }) }
}

describe('legacy converter', () => {
  it('adjusts opening balance once instead of repeating every typed previous balance', () => {
    const result = convertLegacy(source([bill({ id: 'last', invoiceDate: '2026-12-17', previousBalance: 1150, cashPaid: 100, items: [item({ quantity: 3 })] }), bill()]))
    expect(result.tables.salesmen[0].opening_balance).toBe(1000)
    expect(ledger(result).balance).toBe(1350)
    expect(result.balances[0].balance).toBe(1350)
    expect(result.tables.invoices.map(row => row.previous_balance)).toEqual([1000, 1150])
  })

  it('preserves the latest old bill snapshot including credit and inconsistent hand-typed carry', () => {
    const result = convertLegacy(source([bill(), bill({ id: 'last', invoiceDate: '2026-12-17', previousBalance: 0, cashPaid: 500, totals: { remainingBalance: -300 } })]))
    expect(ledger(result).balance).toBe(-300)
    expect(result.balances[0].balance).toBe(-300)
  })

  it.each([['daari', 5], ['Daari 5kg', 5], ['mann', 40], ['Bundle', 1], ['bundle', 1], ['bag', 25]])('converts full-unit prices for %s', (unit, perUnit) => {
    const result = convertLegacy(source([bill({ items: [item({ unit, mandiRate: 500, sellingRate: 560, kgPerUnit: 25 })] })]))
    const row = result.tables.invoice_items[0]
    expect(row.base_quantity).toBe(2 * perUnit)
    expect(row.rate_per_base).toBe(560 / perUnit)
    expect(row.line_total).toBe(1120)
    expect(result.tables.invoice_costs[0].cost_total).toBe(1000)
  })

  it('skips sample shopkeepers unless a saved bill uses one', () => {
    const shops = ['خان صاحب سبزی فروش', 'خان صاحب سبزی فروش (Khan Sabzi)', 'ملک علی کریانہ اینڈ سبزی (Malik Store)', 'Real Shop']
    expect(convertLegacy(source([], { sabzi_saved_shopkeepers: JSON.stringify(shops) })).tables.salesmen.map(row => row.name_en)).toEqual(['Real Shop'])
    const used = convertLegacy(source([bill({ shopkeeperName: shops[0] })], { sabzi_saved_shopkeepers: JSON.stringify(shops) }))
    expect(used.tables.salesmen).toHaveLength(2)
    expect(used.tables.salesmen.every(row => !row.login_username)).toBe(true)
  })

  it('keeps separate shopkeeper ledgers and custom sabzi', () => {
    const result = convertLegacy(source([bill(), bill({ id: 'second', shopkeeperName: 'Bashir', previousBalance: 80, cashPaid: 0, items: [item({ vegetableId: 'custom', unit: 'Bundle' })] })], { sabzi_custom_vegetables: JSON.stringify([{ id: 'custom', en: 'Saag', ur: 'ساگ', defaultUnit: 'Bundle' }]) }))
    expect(result.tables.salesmen).toHaveLength(2)
    expect(result.tables.vegetables.find(row => row.name_en === 'Saag')).toMatchObject({ id: 'legacy:vegetable:custom', default_unit: 'bundle' })
    expect(result.balances.map(row => row.balance)).toEqual([1150, 280])
  })

  it('is deterministic, removes duplicate bills, and never modifies the source', () => {
    const input = source([bill(), bill(), bill({ id: undefined })])
    const copy = JSON.stringify(input)
    const first = convertLegacy(input)
    expect(convertLegacy(input)).toEqual(first)
    expect(first.tables.invoices).toHaveLength(2)
    expect(first.tables.invoices.every(row => row.id.startsWith('legacy:'))).toBe(true)
    expect(JSON.stringify(input)).toBe(copy)
  })

  it('reports broken data and skips a whole invalid bill instead of importing a partial one', () => {
    const result = convertLegacy(source([bill({ invoiceDate: '2026-02-30' }), bill({ id: 'bag', items: [item(), item({ unit: 'bag' })] })], { sabzi_saved_shopkeepers: '{broken' }))
    expect(result.tables.invoices).toHaveLength(0)
    expect(result.tables.invoice_items).toHaveLength(0)
    expect(result.issues.map(row => row.code)).toEqual(expect.arrayContaining(['damaged_data', 'invalid_date', 'invalid_item']))
    expect(() => convertLegacy({ sabzi_custom_vegetables: 'null', sabzi_saved_invoices_history: '{}' })).not.toThrow()
  })

  it('recognizes completion without clearing old keys', () => {
    const input = source([bill()])
    expect(hasLegacyData(input)).toBe(true)
    expect(hasLegacyData({ ...input, sabzi_import_done: 'true' })).toBe(false)
    expect(hasLegacyData({})).toBe(false)
  })
})

describe('repository import', () => {
  it('commits the batch once and does not overwrite subsequent edits', async () => {
    const { db, repo } = phone('admin')
    await db.settings.put({ id: 'main', default_invoice_margin: 12 })
    const payload = convertLegacy(source([bill()], { sabzi_default_margin: '18' }))
    const first = await repo.importLegacy(payload)
    expect(first.imported).toBeGreaterThan(0)
    const count = await db.outbox.count()
    await db.settings.update('main', { default_invoice_margin: 30 })
    expect(await repo.importLegacy(payload)).toEqual({ imported: 0 })
    expect(await db.invoices.count()).toBe(1)
    expect(await db.payments.count()).toBe(1)
    expect(await db.outbox.count()).toBe(count)
    expect((await db.settings.get('main')).default_invoice_margin).toBe(30)
  })

  it('rolls back the whole batch if any row fails validation', async () => {
    const { db, repo } = phone('admin')
    const payload = convertLegacy(source([bill()]))
    payload.tables.invoices[0].id = 'invalid'
    await expect(repo.importLegacy(payload)).rejects.toMatchObject({ code: 'invalid_id' })
    expect(await db.salesmen.count()).toBe(0)
    expect(await db.outbox.count()).toBe(0)
    expect(await db.sync_state.get('legacyImportDone')).toBeUndefined()
  })

  it('only clears the selected refused-entry warning', async () => {
    const { db, repo } = phone('admin')
    await db.salesmen.put({ id: 's1', name_en: 'Ali' })
    const id = await db.sync_errors.add({ table: 'salesmen', row_id: 's1', code: 'forbidden' })
    await db.sync_errors.add({ table: 'payments', row_id: 'p1', code: 'other' })
    await repo.dismissSyncError(id)
    expect(await db.sync_errors.count()).toBe(1)
    expect(await db.salesmen.get('s1')).toMatchObject({ name_en: 'Ali' })
    expect(await db.outbox.count()).toBe(0)
  })

  it('rejects import for a salesman', async () => {
    const { repo } = phone('salesman')
    await expect(repo.importLegacy(convertLegacy(source([bill()])))).rejects.toMatchObject({ code: 'forbidden' })
  })

  it('sends imported invoices, costs and khata through the real development service', async () => {
    const service = await createDevService()
    const { db, repo } = phone('admin')
    try {
      const remote = service.remote()
      await remote.signIn({ email: 'admin@sabzi.local', password: 'admin1234' })
      const sync = createSync({ db, remote, role: 'admin' })
      await sync.syncNow()
      const payload = convertLegacy(source([bill()]))
      await repo.importLegacy(payload)
      expect((await sync.syncNow()).state).toBe('synced')
      expect(await db.sync_errors.count()).toBe(0)
      expect(await db.outbox.count()).toBe(0)
      const stored = await service.db.query('select * from invoices where id=$1', [payload.tables.invoices[0].id])
      expect(stored.rows).toHaveLength(1)
      expect(Number(stored.rows[0].items_total)).toBe(200)
      sync.stop()
    } finally { await service.db.close() }
  })
})
