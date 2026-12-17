import { computeLine, resolveMargin } from '@/lib/pricing'
import { getUnitSpec } from '@/lib/units'

export function prepareLine(vegetable, data, date, ordered = {}) {
  const preference = data.vegetableSettings.find(row => row.id === vegetable.id) || {}
  const unit = ordered.unit || vegetable.default_unit
  const kgPerUnit = String(preference.bag_kg || '')
  const spec = getUnitSpec(unit, kgPerUnit)
  const purchase = data.purchases.filter(row => row.vegetable_id === vegetable.id && row.purchase_date <= date && row.base_unit === spec.baseUnit).sort((a, b) => b.purchase_date.localeCompare(a.purchase_date) || String(b.created_at || '').localeCompare(String(a.created_at || '')))[0]
  return {
    vegetableId: vegetable.id, name_en: vegetable.name_en, name_ur: vegetable.name_ur,
    quantity: String(ordered.quantity || 1), unit, kgPerUnit,
    pricePerUnit: purchase ? String(purchase.unit === unit && (unit !== 'bag' || Number(purchase.kg_per_unit) === Number(kgPerUnit)) ? purchase.price_per_unit : purchase.cost_per_base * (spec.perUnit || 0)) : '',
    marginPercent: String(resolveMargin('invoice', preference, data.settings)), rateOverride: '', sourceDate: purchase?.purchase_date,
  }
}

/** A saved rate counts as typed by hand only when price and percentage do not already give it. Otherwise later price changes would do nothing. */
export function restoreLine(item, costs, settings) {
  const cost = costs.find(row => row.id === item.id)
  const line = { id: item.id, vegetableId: item.vegetable_id, name_en: item.name_en, name_ur: item.name_ur, quantity: String(item.quantity), unit: item.unit, kgPerUnit: String(item.kg_per_unit ?? ''), pricePerUnit: String(cost?.price_per_unit ?? ''), marginPercent: String(cost?.margin_percent ?? 0), rateOverride: '' }
  return calculateLine(line, settings).ratePerBase === Number(item.rate_per_base) ? line : { ...line, rateOverride: String(item.rate_per_base) }
}

export function calculateLine(line, settings) {
  return computeLine({ ...line, rateOverride: line.rateOverride === '' ? null : line.rateOverride, roundToFive: settings.round_to_five })
}
