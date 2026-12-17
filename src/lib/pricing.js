import { getUnitSpec } from './units.js'

const number = value => Number.isFinite(Number(value)) ? Number(value) : 0
const round = (value, places = 2) => Math.round((value + Number.EPSILON * Math.max(1, Math.abs(value))) * 10 ** places) / 10 ** places
const active = rows => (rows ?? []).filter(row => !row.deleted_at)

export function costPerBase({ pricePerUnit, unit, kgPerUnit }) {
  const { perUnit } = getUnitSpec(unit, kgPerUnit)
  const price = Number(pricePerUnit)
  return perUnit && Number.isFinite(price) && price > 0 ? price / perUnit : null
}

export function sellingRate(cost, marginPercent, { roundToFive = false } = {}) {
  if (!Number.isFinite(Number(cost)) || Number(cost) <= 0) return 0
  const rate = round(Number(cost) * (1 + number(marginPercent) / 100), 0)
  return roundToFive ? Math.ceil(rate / 5) * 5 : rate
}

export function resolveMargin(kind, vegetableSettings = {}, settings = {}) {
  const key = kind === 'shop' ? 'shop_margin' : 'invoice_margin'
  for (const value of [vegetableSettings?.deleted_at ? null : vegetableSettings?.[key], settings?.[`default_${key}`]]) {
    if (value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))) return Number(value)
  }
  return 12
}

export function computeLine({ quantity, unit, kgPerUnit, pricePerUnit, marginPercent, roundToFive, rateOverride }) {
  const spec = getUnitSpec(unit, kgPerUnit)
  const cost = costPerBase({ pricePerUnit, unit, kgPerUnit })
  const baseQuantity = round(number(quantity) * (spec.perUnit ?? 0), 3)
  const ratePerBase = number(rateOverride) > 0 ? number(rateOverride) : sellingRate(cost, marginPercent, { roundToFive })
  const lineTotal = Math.round(baseQuantity * ratePerBase)
  const costTotal = round(baseQuantity * (cost ?? 0))
  return { unit: spec.unit, baseUnit: spec.baseUnit, kgPerUnit: spec.perUnit, baseQuantity, costPerBase: cost, marginPercent: number(marginPercent), ratePerBase, lineTotal, costTotal, profit: round(lineTotal - costTotal) }
}

export function computeInvoiceTotals(lines, { previousBalance = 0, cashPaid = 0 } = {}) {
  const rows = active(lines)
  const itemsTotal = rows.reduce((sum, row) => sum + Math.round(number(row.lineTotal ?? row.line_total)), 0)
  const costTotal = round(rows.reduce((sum, row) => sum + number(row.costTotal ?? row.cost_total), 0))
  const totalPayable = round(itemsTotal + number(previousBalance))
  return { itemsTotal, costTotal, profit: round(itemsTotal - costTotal), totalPayable, remaining: round(totalPayable - number(cashPaid)) }
}

export function buildRateList({ vegetables, purchases, settings = {}, vegetableSettings, overrides, date }) {
  const rows = []
  for (const vegetable of active(vegetables).filter(row => row.is_active)) {
    const preference = active(vegetableSettings).find(row => row.id === vegetable.id)
    const override = active(overrides).find(row => row.vegetable_id === vegetable.id && row.list_date === date)
    const isOverridden = override?.override_rate !== null && override?.override_rate !== undefined && override?.override_rate !== '' && Number.isFinite(Number(override?.override_rate))
    const candidates = active(purchases).filter(row => row.vegetable_id === vegetable.id && row.purchase_date <= date)
      .sort((a, b) => b.purchase_date.localeCompare(a.purchase_date) || String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')) || String(b.id ?? '').localeCompare(String(a.id ?? '')))
    const latest = candidates[0]
    if (!latest && !isOverridden) continue
    const sourceDate = latest?.purchase_date ?? date
    const baseUnit = latest?.base_unit ?? getUnitSpec(latest?.unit ?? vegetable.default_unit).baseUnit
    let weighted = 0
    let quantity = 0
    for (const purchase of candidates.filter(row => row.purchase_date === sourceDate && (row.base_unit ?? getUnitSpec(row.unit).baseUnit) === baseUnit)) {
      const spec = getUnitSpec(purchase.unit, purchase.kg_per_unit)
      const amount = number(purchase.quantity) * (spec.perUnit ?? 0)
      const cost = purchase.cost_per_base != null && purchase.cost_per_base !== '' ? Number(purchase.cost_per_base) : costPerBase({ pricePerUnit: purchase.price_per_unit, unit: purchase.unit, kgPerUnit: purchase.kg_per_unit })
      if (amount > 0 && Number.isFinite(cost) && cost > 0) {
        weighted += amount * cost
        quantity += amount
      }
    }
    const cost = quantity > 0 ? weighted / quantity : null
    const marginPercent = resolveMargin('shop', preference, settings)
    rows.push({ vegetableId: vegetable.id, name_en: vegetable.name_en, name_ur: vegetable.name_ur, baseUnit, rate: isOverridden ? Number(override.override_rate) : sellingRate(cost, marginPercent, { roundToFive: settings.round_to_five }), sourceDate, isStale: sourceDate !== date, isOverridden, hidden: Boolean(override?.hidden), costPerBase: cost, marginPercent, sortOrder: number(vegetable.sort_order) })
  }
  return rows.sort((a, b) => a.sortOrder - b.sortOrder || String(a.name_en).localeCompare(String(b.name_en))).map(({ sortOrder: _sortOrder, ...row }) => row)
}

export function toPublicRateRows(rows) {
  return active(rows).filter(row => !row.hidden).map(({ vegetableId, name_en, name_ur, baseUnit, rate, sourceDate, isStale }) => ({ vegetableId, name_en, name_ur, baseUnit, rate, sourceDate, isStale }))
}
