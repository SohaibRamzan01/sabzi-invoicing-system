import { cleanRow } from './schema.js'
import { computeLine, computeInvoiceTotals, costPerBase, resolveMargin } from '../lib/pricing.js'
import { getUnitSpec, UNITS } from '../lib/units.js'
import { balanceBefore } from '../lib/ledger.js'
import { todayString, isValidDate, addDays } from '../lib/dates.js'

export class ValidationError extends Error {
  constructor(code, field) {
    super(`${code}: ${field}`)
    this.name = 'ValidationError'
    this.code = code
    this.field = field
  }
}
export function newId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID()
  const bytes = new Uint8Array(16)
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(bytes)
  else for (let index = 0; index < bytes.length; index++) bytes[index] = Math.floor(Math.random() * 256)
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
const check = (condition, field, code = 'required') => { if (!condition) throw new ValidationError(code, field) }
const numeric = (value, field, minimum = 0, exclusive = false) => {
  check(value !== '' && value != null && Number.isFinite(Number(value)) && (exclusive ? Number(value) > minimum : Number(value) >= minimum), field, 'invalid_number')
  return Number(value)
}
const date = (value, field) => {
  check(isValidDate(value), field, 'invalid_date')
  return value
}
const unitFor = (unit, kgPerUnit, bagRequired = true) => {
  check(UNITS.some(row => row.id === unit), 'unit', 'invalid_unit')
  const spec = getUnitSpec(unit, kgPerUnit)
  if (bagRequired) check(spec.perUnit > 0, 'kgPerUnit', 'invalid_number')
  return spec
}

export function createRepo({ db, user, requestSync = () => {} }) {
  const role = expected => check(user.role === expected, 'role', 'forbidden')
  async function write(table, input) {
    const id = input.id || newId()
    const old = await db[table].get(id)
    const now = new Date().toISOString()
    const row = { ...old, ...cleanRow(table, { ...input, id }), created_at: old?.created_at || now, updated_at: now }
    await db[table].put(row)
    await db.outbox.add({ table, row_id: id, kind: 'upsert', row })
    return row
  }
  async function existing(table, id) {
    check(typeof id === 'string' && id.length > 0, table, 'required')
    const row = await db[table].get(id)
    check(row && !row.deleted_at, table, 'not_found')
    return row
  }
  async function tombstone(table, id) {
    const row = await db[table].get(id)
    if (row && !row.deleted_at) return write(table, { ...row, deleted_at: new Date().toISOString() })
  }
  function transaction(fn) {
    return async (...args) => {
      const result = await db.transaction('rw', db.tables, async () => await fn(...args))
      requestSync()
      return result
    }
  }
  const adminSave = (table, validate = () => {}, defaults = {}) => transaction(async input => {
    role('admin')
    const old = input.id || defaults.id ? await db[table].get(input.id || defaults.id) : null
    const row = { ...defaults, ...old, ...input }
    await validate(row)
    return write(table, row)
  })
  const adminDelete = table => transaction(async id => {
    role('admin')
    return tombstone(table, id)
  })
  const validateName = row => check(String(row.name_en || '').trim() || String(row.name_ur || '').trim(), 'name_en')
  const validateItems = items => {
    check(Array.isArray(items) && items.length > 0, 'items')
    check(new Set(items.filter(item => item?.id).map(item => item.id)).size === items.filter(item => item?.id).length, 'items', 'duplicate_id')
    for (const item of items) {
      check(item && typeof item === 'object', 'items', 'invalid_item')
      check(item.vegetableId || item.vegetable_id, 'vegetableId')
      numeric(item.quantity, 'quantity', 0, true)
      unitFor(item.unit, item.kgPerUnit ?? item.kg_per_unit, false)
    }
  }
  async function saveInvoice(draft) {
    role('admin')
    const old = draft.id ? await existing('invoices', draft.id) : null
    check(!old || old.status !== 'void', 'status', 'not_editable')
    const salesmanId = draft.salesmanId || old?.salesman_id
    const salesman = await existing('salesmen', salesmanId)
    check(!old || old.salesman_id === salesmanId, 'salesmanId', 'immutable')
    const invoiceDate = date(draft.invoiceDate || old?.invoice_date || todayString(), 'invoiceDate')
    const settings = await db.settings.get('main') || {}
    const dueDate = draft.dueDate === null ? null : date(draft.dueDate || old?.due_date || addDays(invoiceDate, settings.default_due_days ?? 5), 'dueDate')
    const cashPaid = numeric(draft.cashPaid ?? old?.cash_paid ?? 0, 'cashPaid')
    validateItems(draft.lines)
    const id = old?.id || newId()
    const orderId = draft.orderId ?? old?.order_id ?? null
    check(!old?.order_id || old.order_id === orderId, 'orderId', 'immutable')
    if (orderId) {
      const order = await existing('orders', orderId)
      check(order.salesman_id === salesmanId && ['accepted', 'billed'].includes(order.status) && (!order.invoice_id || order.invoice_id === id), 'orderId', 'not_editable')
    }
    const status = draft.send || old?.status === 'sent' ? 'sent' : 'draft'
    let invoiceNo = old?.invoice_no || ''
    if (status === 'sent' && !invoiceNo) {
      const code = (await db.sync_state.get('deviceCode'))?.value
      check(code, 'deviceCode', 'device_not_registered')
      const numbers = (await db.invoices.toArray()).map(row => row.invoice_no?.startsWith(`${code}-`) ? Number(row.invoice_no.slice(code.length + 1)) || 0 : 0)
      invoiceNo = `${code}-${String(Math.max(0, ...numbers) + 1).padStart(4, '0')}`
    }
    // A sent bill keeps the balance it was issued with, so later bills and payments never enter an old one.
    const previousBalance = old?.status === 'sent' ? Number(old.previous_balance) : balanceBefore({ openingBalance: salesman.opening_balance,
      invoices: await db.invoices.where('salesman_id').equals(salesmanId).toArray(),
      payments: await db.payments.where('salesman_id').equals(salesmanId).toArray(), excludeInvoiceId: id })
    const lines = []
    for (const [index, line] of draft.lines.entries()) {
      const vegetableId = line.vegetableId || line.vegetable_id
      await existing('vegetables', vegetableId)
      const preference = await db.vegetable_settings.get(vegetableId)
      const kgPerUnit = line.kgPerUnit ?? line.kg_per_unit ?? preference?.bag_kg
      unitFor(line.unit, kgPerUnit)
      const pricePerUnit = numeric(line.pricePerUnit ?? line.price_per_unit ?? 0, 'pricePerUnit')
      const marginPercent = numeric(line.marginPercent ?? resolveMargin('invoice', preference, settings), 'marginPercent')
      if (line.rateOverride != null) numeric(line.rateOverride, 'rateOverride')
      check(pricePerUnit > 0 || Number(line.rateOverride) > 0, 'pricePerUnit', 'invalid_number')
      const calculated = computeLine({ ...line, kgPerUnit, pricePerUnit, marginPercent, roundToFive: settings.round_to_five })
      const lineId = line.id || newId()
      const previous = await db.invoice_items.get(lineId)
      check(!previous || previous.invoice_id === id, 'lines', 'immutable')
      lines.push({ item: { id: lineId, invoice_id: id, salesman_id: salesmanId, vegetable_id: vegetableId,
        name_en: line.name_en || '', name_ur: line.name_ur || '', quantity: Number(line.quantity), unit: calculated.unit,
        kg_per_unit: calculated.kgPerUnit, base_unit: calculated.baseUnit, base_quantity: calculated.baseQuantity,
        rate_per_base: calculated.ratePerBase, line_total: calculated.lineTotal, sort_order: index, deleted_at: null },
      cost: { id: lineId, invoice_id: id, price_per_unit: pricePerUnit, cost_per_base: calculated.costPerBase,
        margin_percent: marginPercent, cost_total: calculated.costTotal, deleted_at: null } })
    }
    const totals = computeInvoiceTotals(lines.map(line => line.item), { previousBalance, cashPaid })
    const invoice = await write('invoices', { id, invoice_no: invoiceNo, salesman_id: salesmanId, order_id: orderId,
      invoice_date: invoiceDate, due_date: dueDate, cash_paid: cashPaid, previous_balance: previousBalance,
      items_total: totals.itemsTotal, status, note: draft.note ?? old?.note ?? null })
    for (const line of lines) await write('invoice_items', line.item)
    for (const line of lines) await write('invoice_costs', line.cost)
    const keep = new Set(lines.map(line => line.item.id))
    for (const line of await db.invoice_items.where('invoice_id').equals(id).toArray()) {
      if (!keep.has(line.id)) {
        await tombstone('invoice_items', line.id)
        await tombstone('invoice_costs', line.id)
      }
    }
    if (status === 'sent') {
      if (orderId) await write('orders', { id: orderId, status: 'billed', invoice_id: id })
      if (cashPaid > 0) await write('payments', { id: `cash:${id}`, salesman_id: salesmanId, invoice_id: id, amount: cashPaid, payment_date: invoiceDate, method: 'cash', deleted_at: null })
      else await tombstone('payments', `cash:${id}`)
    }
    return invoice
  }
  async function saveOrder(input, id) {
    role('salesman')
    validateItems(input.items)
    const old = id ? await existing('orders', id) : null
    check(!old || (old.salesman_id === user.salesmanId && old.status === 'sent'), 'status', 'not_editable')
    const order = await write('orders', { id: old?.id || newId(), salesman_id: user.salesmanId, order_date: old?.order_date || todayString(), status: 'sent', invoice_id: null, note: input.note ?? old?.note ?? null })
    const keep = new Set()
    for (const [index, item] of input.items.entries()) {
      await existing('vegetables', item.vegetableId || item.vegetable_id)
      const itemId = item.id || newId()
      const previous = await db.order_items.get(itemId)
      check(!previous || previous.order_id === order.id, 'items', 'immutable')
      keep.add(itemId)
      await write('order_items', { id: itemId, order_id: order.id, salesman_id: user.salesmanId,
        vegetable_id: item.vegetableId || item.vegetable_id, name_en: item.name_en || '', name_ur: item.name_ur || '',
        quantity: Number(item.quantity), unit: item.unit, sort_order: index, deleted_at: null })
    }
    for (const item of await db.order_items.where('order_id').equals(order.id).toArray()) if (!keep.has(item.id)) await tombstone('order_items', item.id)
    return order
  }
  async function importLegacy(payload) {
    role('admin')
    check(payload.tables && typeof payload.tables === 'object', 'import')
    if ((await db.sync_state.get('legacyImportDone'))?.value) return { imported: 0 }
    const allowed = ['business', 'settings', 'salesmen', 'vegetables', 'invoices', 'invoice_items', 'invoice_costs', 'payments']
    check(Object.keys(payload.tables).every(table => allowed.includes(table)), 'import', 'invalid_item')
    let imported = 0
    for (const table of allowed) {
      const rows = payload.tables[table] || []
      check(Array.isArray(rows), 'import', 'invalid_item')
      for (const row of rows) {
        check(row && typeof row.id === 'string' && row.id.length > 0, 'import', 'required')
        if (['business', 'settings'].includes(table)) check(row.id === 'main', 'import', 'invalid_id')
        if (['salesmen', 'invoices', 'invoice_items', 'invoice_costs'].includes(table)) check(row.id.startsWith('legacy:'), 'import', 'invalid_id')
        if (!['business', 'settings'].includes(table) && await db[table].get(row.id)) continue
        await write(table, row)
        imported++
      }
    }
    await db.sync_state.put({ key: 'legacyImportDone', value: true })
    return { imported }
  }
  return {
    importLegacy: transaction(importLegacy),
    saveVegetable: adminSave('vegetables', row => {
      validateName(row)
      unitFor(row.default_unit, 1)
      if (row.sort_order != null) check(Number.isInteger(Number(row.sort_order)) && row.sort_order >= 0, 'sort_order', 'invalid_number')
    }, { sort_order: 0, is_active: true }),
    saveVegetableSettings: adminSave('vegetable_settings', async row => {
      await existing('vegetables', row.id)
      for (const field of ['invoice_margin', 'shop_margin', 'bag_kg']) if (row[field] != null) numeric(row[field], field, 0, field === 'bag_kg')
    }),
    saveBusiness: adminSave('business', row => check(row.id === 'main', 'id', 'invalid_id'), { id: 'main' }),
    saveSettings: adminSave('settings', row => {
      check(row.id === 'main', 'id', 'invalid_id')
      for (const field of ['default_invoice_margin', 'default_shop_margin', 'default_due_days']) if (row[field] != null) numeric(row[field], field)
      if (row.default_due_days != null) check(Number.isInteger(Number(row.default_due_days)) && row.default_due_days <= 365, 'default_due_days', 'invalid_number')
    }, { id: 'main' }),
    saveSalesman: transaction(async input => {
      role('admin')
      const old = input.id ? await db.salesmen.get(input.id) : null
      const row = { ...old, opening_balance: 0, ...input }
      if (old && input.opening_balance == null) row.opening_balance = old.opening_balance
      validateName(row)
      check(Number.isFinite(Number(row.opening_balance)), 'opening_balance', 'invalid_number')
      return write('salesmen', row)
    }),
    archiveSalesman: transaction(async id => {
      role('admin')
      await existing('salesmen', id)
      return write('salesmen', { id, is_archived: true })
    }),
    savePurchase: transaction(async input => {
      role('admin')
      const vegetableId = input.vegetableId || input.vegetable_id
      const kgPerUnit = input.kgPerUnit ?? input.kg_per_unit
      const pricePerUnit = numeric(input.pricePerUnit ?? input.price_per_unit, 'pricePerUnit', 0, true)
      const quantity = numeric(input.quantity, 'quantity', 0, true)
      const spec = unitFor(input.unit, kgPerUnit)
      await existing('vegetables', vegetableId)
      const row = await write('purchases', { ...input, vegetable_id: vegetableId,
        purchase_date: date(input.purchaseDate || input.purchase_date || todayString(), 'purchaseDate'),
        quantity, kg_per_unit: spec.perUnit, price_per_unit: pricePerUnit, base_unit: spec.baseUnit,
        base_quantity: quantity * spec.perUnit, cost_per_base: costPerBase({ pricePerUnit, unit: input.unit, kgPerUnit }) })
      if (input.unit === 'bag') await write('vegetable_settings', { id: vegetableId, bag_kg: Number(kgPerUnit) })
      return row
    }),
    deletePurchase: adminDelete('purchases'),
    acceptOrder: transaction(async id => {
      role('admin')
      const row = await existing('orders', id)
      check(row.status === 'sent', 'status', 'not_editable')
      return write('orders', { id, status: 'accepted' })
    }),
    cancelOrder: transaction(async id => {
      role('admin')
      const row = await existing('orders', id)
      check(['sent', 'accepted'].includes(row.status), 'status', 'not_editable')
      return write('orders', { id, status: 'cancelled' })
    }),
    saveInvoice: transaction(saveInvoice),
    sendInvoice: transaction(async id => {
      role('admin')
      const row = await existing('invoices', id)
      const items = (await db.invoice_items.where('invoice_id').equals(id).toArray()).filter(row => !row.deleted_at)
      const lines = []
      for (const item of items) {
        const cost = await db.invoice_costs.get(item.id)
        lines.push({ ...item, vegetableId: item.vegetable_id, kgPerUnit: item.kg_per_unit, pricePerUnit: cost?.price_per_unit, marginPercent: cost?.margin_percent, rateOverride: item.rate_per_base })
      }
      return saveInvoice({ id, salesmanId: row.salesman_id, invoiceDate: row.invoice_date, dueDate: row.due_date, cashPaid: row.cash_paid, lines, send: true })
    }),
    voidInvoice: transaction(async id => {
      role('admin')
      const row = await existing('invoices', id)
      check(row.status === 'sent', 'status', 'not_editable')
      const invoice = await write('invoices', { id, status: 'void' })
      await tombstone('payments', `cash:${id}`)
      if (row.order_id) await write('orders', { id: row.order_id, status: 'accepted', invoice_id: null })
      return invoice
    }),
    deleteDraftInvoice: transaction(async id => {
      role('admin')
      const row = await existing('invoices', id)
      check(row.status === 'draft', 'status', 'not_editable')
      await tombstone('invoices', id)
      for (const item of await db.invoice_items.where('invoice_id').equals(id).toArray()) {
        await tombstone('invoice_items', item.id)
        await tombstone('invoice_costs', item.id)
      }
    }),
    savePayment: transaction(async input => {
      role('admin')
      check(!String(input.id || '').startsWith('cash:'), 'id', 'linked_to_invoice')
      const old = input.id ? await db.payments.get(input.id) : null
      const row = { method: 'cash', ...old, ...input,
        salesman_id: input.salesmanId || input.salesman_id || old?.salesman_id,
        payment_date: input.paymentDate || input.payment_date || old?.payment_date || todayString() }
      check(row.salesman_id, 'salesman_id')
      row.amount = numeric(row.amount, 'amount', 0, true)
      date(row.payment_date, 'payment_date')
      return write('payments', row)
    }),
    deletePayment: transaction(async id => {
      role('admin')
      // Cash typed on an invoice is changed on that invoice, otherwise the two would disagree.
      check(!String(id).startsWith('cash:'), 'id', 'linked_to_invoice')
      return tombstone('payments', id)
    }),
    saveRateOverride: transaction(async ({ date: listDate, vegetableId, rate, hidden = false }) => {
      role('admin')
      date(listDate, 'date')
      if (rate != null) numeric(rate, 'rate')
      return write('rate_list_overrides', { id: `${listDate}:${vegetableId}`, list_date: listDate, vegetable_id: vegetableId, override_rate: rate == null ? null : Number(rate), hidden: Boolean(hidden), deleted_at: null })
    }),
    clearRateOverride: transaction(async input => {
      role('admin')
      return tombstone('rate_list_overrides', typeof input === 'string' ? input : `${input.date}:${input.vegetableId}`)
    }),
    createOrder: transaction(input => saveOrder(input)),
    updateOrder: transaction((id, input) => typeof id === 'object' ? saveOrder(id, id.id) : saveOrder(input, id)),
    cancelOwnOrder: transaction(async id => {
      role('salesman')
      const row = await existing('orders', id)
      check(row.salesman_id === user.salesmanId && row.status === 'sent', 'status', 'not_editable')
      return write('orders', { id, status: 'cancelled' })
    }),
    dismissSyncError: transaction(id => db.sync_errors.delete(id)),
    markNotificationsRead: transaction(async ids => {
      const now = new Date().toISOString()
      for (const id of ids) await db.notifications.update(id, { read_at: now, updated_at: now })
      for (const id of ids) await db.outbox.add({ table: 'notifications', row_id: id, kind: 'rpc', name: 'mark_notifications_read', args: { p_ids: [id] } })
    })
  }
}
