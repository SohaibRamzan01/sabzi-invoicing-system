import { INITIAL_VEGETABLES } from '@/data/dictionary'
import { calculateInvoiceTotals, calculateSellingRate } from '@/utils/calculations'
import { computeLine, computeInvoiceTotals } from '@/lib/pricing'
import { computeLedger } from '@/lib/ledger'
import { getUnitSpec, normalizeUnit } from '@/lib/units'
import { isValidDate } from '@/lib/dates'

export const LEGACY_KEYS = ['sabzi_company_name', 'sabzi_saved_shopkeepers', 'sabzi_default_margin', 'sabzi_round_to_five', 'sabzi_custom_vegetables', 'sabzi_saved_invoices_history']
const examples = ['خان صاحب سبزی فروش', 'ملک علی کریانہ اینڈ سبزی', 'حاجی بشیر سبزی شاپ', 'مدینہ ویجیٹیبلز', 'چوہدری اکرم شاپ', 'بسم اللہ سبزی کارنر']
const text = value => String(value ?? '').trim().replace(/\s+/g, ' ')
const identity = value => text(value).toLowerCase()
const baseName = value => identity(value).replace(/\s*\([^)]*\)/g, '').trim()
const finite = value => value !== '' && value != null && Number.isFinite(Number(value))
const read = (source, key) => typeof source.getItem === 'function' ? source.getItem(key) : source[key]
const digest = value => {
  let a = 2166136261
  let b = 5381
  for (const letter of String(value)) { a = Math.imul(a ^ letter.charCodeAt(0), 16777619); b = Math.imul(b, 33) ^ letter.charCodeAt(0) }
  return `${(a >>> 0).toString(16)}${(b >>> 0).toString(16)}`
}
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])])) : value
const billName = bill => text(bill.shopkeeperName || bill.shopkeeper || bill.customerName || bill.salesmanName || bill.customer?.name)
const names = value => ({ name_en: text(value).match(/\(([^)]+)\)/)?.[1] || text(value), name_ur: text(value).replace(/\s*\([^)]*\)/g, '') })

export function hasLegacyData(source) {
  if (read(source, 'sabzi_import_done') === 'true' || !LEGACY_KEYS.some(key => read(source, key) != null)) return false
  // The old app saved empty lists and example names by itself. Those are not records worth offering.
  const { tables, issues } = convertLegacy(source)
  return issues.length > 0 || [tables.salesmen, tables.vegetables, tables.invoices].some(rows => rows.length > 0)
}

/** Pure: no clock, random IDs, storage writes or network. Monetary snapshots keep old bills intact. */
export function convertLegacy(source) {
  const issues = []
  const parse = (key, fallback) => {
    const value = read(source, key)
    if (value == null || value === '') return fallback
    if (typeof value !== 'string') return value
    try { return JSON.parse(value) } catch { issues.push({ code: 'damaged_data', key }); return fallback }
  }
  const list = key => { const value = parse(key, []); if (Array.isArray(value)) return value; issues.push({ code: 'damaged_data', key }); return [] }
  const rawBills = list('sabzi_saved_invoices_history')
  const custom = list('sabzi_custom_vegetables')
  const shops = list('sabzi_saved_shopkeepers')
  const tables = { business: [], settings: [], salesmen: [], vegetables: [], invoices: [], invoice_items: [], invoice_costs: [], payments: [] }
  const company = read(source, 'sabzi_company_name')
  if (company) tables.business.push({ id: 'main', ...names(company) })
  const margin = read(source, 'sabzi_default_margin')
  const round = read(source, 'sabzi_round_to_five')
  if (margin != null || round != null) tables.settings.push({ id: 'main', ...(finite(margin) && Number(margin) >= 0 ? { default_invoice_margin: Number(margin), default_shop_margin: Number(margin) } : {}), ...(round != null ? { round_to_five: round === true || round === 'true' } : {}) })
  const vegetableMap = new Map()
  for (const [index, item] of [...INITIAL_VEGETABLES, ...custom].entries()) {
    if (!item || typeof item !== 'object') continue
    const builtin = INITIAL_VEGETABLES.find(row => row.id === item.id)
    const key = text(item.id || item.en || item.name_en || item.ur || item.name_ur)
    if (!key) continue
    const row = { id: builtin ? builtin.id : `legacy:vegetable:${encodeURIComponent(key)}`, name_en: text(item.en || item.name_en || item.name || item.ur), name_ur: text(item.ur || item.name_ur || item.name || item.en), default_unit: normalizeUnit(item.defaultUnit || item.default_unit), is_active: true, sort_order: index }
    vegetableMap.set(key, row)
  }
  const salesmanMap = new Map()
  const addSalesman = (value, used = false) => {
    const rawName = typeof value === 'string' ? value : value?.name || value?.name_ur || value?.name_en
    const name = text(rawName)
    if (!name || !used && examples.includes(baseName(name))) return null
    const key = baseName(name)
    if (!salesmanMap.has(key)) salesmanMap.set(key, { id: `legacy:salesman:${encodeURIComponent(key)}`, ...names(name), phone: typeof value === 'object' ? text(value.phone) : '', address: typeof value === 'object' ? text(value.address) : '', shop_name: typeof value === 'object' ? text(value.shop_name || value.shopName) : '', opening_balance: 0, is_archived: false })
    return salesmanMap.get(key)
  }
  // Bills authorize example names too. Empty/example-only saved suggestions do not become customers.
  for (const bill of rawBills) if (bill && typeof bill === 'object') addSalesman(billName(bill), true)
  for (const shop of shops) addSalesman(shop)
  const usedVegetables = new Map()
  for (const item of custom) { const row = vegetableMap.get(text(item?.id || item?.en || item?.name_en || item?.ur || item?.name_ur)); if (row) usedVegetables.set(row.id, row) }
  const seen = new Set()
  const latest = new Map()
  const bills = rawBills.filter(bill => bill && typeof bill === 'object').sort((a, b) => String(a.invoiceDate || a.date || '').localeCompare(String(b.invoiceDate || b.date || '')) || String(a.savedAt || '').localeCompare(String(b.savedAt || '')) || String(a.id || '').localeCompare(String(b.id || '')))
  for (const bill of bills) {
    const id = `legacy:invoice:${encodeURIComponent(String(bill.id || digest(JSON.stringify(stable(bill)))))}`
    if (seen.has(id)) continue
    seen.add(id)
    const salesman = addSalesman(billName(bill), true)
    const date = bill.invoiceDate || bill.date
    if (!salesman || !Array.isArray(bill.items) || !bill.items.length) { issues.push({ code: 'invalid_bill', id }); continue }
    if (!isValidDate(date)) { issues.push({ code: 'invalid_date', id }); continue }
    const items = []
    const costs = []
    const oldItems = []
    let invalid = false
    for (const [index, item] of bill.items.entries()) {
      if (!item || typeof item !== 'object' || !finite(item.quantity) || Number(item.quantity) <= 0) { invalid = true; break }
      const raw = item.vegetable || item.veg || item
      const key = text(item.vegetableId || item.vegetable_id || item.vegId || raw.id)
      let vegetable = vegetableMap.get(key) || [...vegetableMap.values()].find(row => identity(row.name_en) === identity(raw.en || raw.name_en || raw.nameEn || raw.name) || identity(row.name_ur) === identity(raw.ur || raw.name_ur || raw.nameUr || raw.name))
      if (!vegetable) {
        const label = text(raw.name_en || raw.nameEn || raw.en || raw.name || item.vegetableName || raw.name_ur || raw.nameUr || raw.ur)
        if (!label) { invalid = true; break }
        vegetable = { id: `legacy:vegetable:${encodeURIComponent(key || identity(label))}`, name_en: text(raw.en || raw.name_en || raw.nameEn || label), name_ur: text(raw.ur || raw.name_ur || raw.nameUr || label), default_unit: normalizeUnit(item.unit), is_active: true, sort_order: usedVegetables.size }
        vegetableMap.set(key || identity(label), vegetable)
      }
      const unit = normalizeUnit(item.unit || vegetable.default_unit)
      const spec = getUnitSpec(unit, item.kgPerUnit || item.kg_per_unit || item.bagWeight || item.bagKg)
      if (!spec.perUnit) { invalid = true; break }
      const pricePerUnit = finite(item.mandiRate) ? Number(item.mandiRate) : 0
      const marginPercent = finite(item.marginPercent) ? Number(item.marginPercent) : finite(margin) ? Number(margin) : 12
      const oldRate = finite(item.sellingRate) ? Number(item.sellingRate) : calculateSellingRate(pricePerUnit, marginPercent, bill.roundToFive ?? (round === 'true'))
      if (oldRate < 0 || pricePerUnit < 0) { invalid = true; break }
      const calculated = computeLine({ quantity: item.quantity, unit, kgPerUnit: spec.perUnit, pricePerUnit, marginPercent, rateOverride: oldRate / spec.perUnit })
      const lineId = `${id}:item:${index}`
      items.push({ id: lineId, invoice_id: id, salesman_id: salesman.id, vegetable_id: vegetable.id, name_en: vegetable.name_en, name_ur: vegetable.name_ur, quantity: Number(item.quantity), unit, kg_per_unit: spec.perUnit, base_unit: spec.baseUnit, base_quantity: calculated.baseQuantity, rate_per_base: oldRate / spec.perUnit, line_total: calculated.lineTotal, sort_order: index })
      costs.push({ id: lineId, invoice_id: id, price_per_unit: pricePerUnit, cost_per_base: calculated.costPerBase || 0, margin_percent: marginPercent, cost_total: calculated.costTotal })
      oldItems.push({ quantity: Number(item.quantity), mandiRate: pricePerUnit, sellingRate: oldRate })
      usedVegetables.set(vegetable.id, vegetable)
    }
    if (invalid) { issues.push({ code: 'invalid_item', id }); continue }
    const cash = Math.max(0, Number(bill.cashPaid) || 0)
    const previous = Number(bill.previousBalance) || 0
    const oldTotals = calculateInvoiceTotals(oldItems, previous, cash)
    const totals = computeInvoiceTotals(items)
    const remaining = finite(bill.totals?.remainingBalance) ? Number(bill.totals.remainingBalance) : oldTotals.remainingBalance
    const invoice = { id, invoice_no: bill.invoice_no || bill.invoiceNumber || `legacy-${bill.id || digest(id)}`, salesman_id: salesman.id, order_id: null, invoice_date: date, due_date: isValidDate(bill.dueDate) ? bill.dueDate : null, status: 'sent', items_total: totals.itemsTotal, previous_balance: previous, cash_paid: cash, note: text(bill.note) || null }
    tables.invoices.push(invoice)
    tables.invoice_items.push(...items)
    tables.invoice_costs.push(...costs)
    if (cash > 0) tables.payments.push({ id: `cash:${id}`, salesman_id: salesman.id, invoice_id: id, amount: cash, payment_date: date, method: 'cash', note: null })
    latest.set(salesman.id, { remaining, date, id })
  }
  for (const salesman of salesmanMap.values()) {
    const last = latest.get(salesman.id)
    if (last) salesman.opening_balance = last.remaining - computeLedger({ invoices: tables.invoices.filter(row => row.salesman_id === salesman.id), payments: tables.payments.filter(row => row.salesman_id === salesman.id) }).balance
    tables.salesmen.push(salesman)
  }
  tables.vegetables = [...usedVegetables.values()]
  const balances = tables.salesmen.map(salesman => ({ ...salesman, balance: computeLedger({ openingBalance: salesman.opening_balance, invoices: tables.invoices.filter(row => row.salesman_id === salesman.id), payments: tables.payments.filter(row => row.salesman_id === salesman.id) }).balance, latestDate: latest.get(salesman.id)?.date }))
  return { tables, balances, issues }
}
