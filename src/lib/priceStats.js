import { addDays } from './dates.js'
import { costPerBase } from './pricing.js'
import { getUnitSpec } from './units.js'

export function getPriceStats({ purchases = [], vegetableId, baseUnit, today, days = 7 }) {
  const daily = new Map()
  for (const purchase of purchases) {
    if (purchase.deleted_at || purchase.vegetable_id !== vegetableId) continue
    const spec = getUnitSpec(purchase.unit, purchase.kg_per_unit)
    if ((purchase.base_unit ?? spec.baseUnit) !== baseUnit) continue
    const quantity = Number(purchase.quantity) * (spec.perUnit ?? 0)
    const cost = purchase.cost_per_base != null && purchase.cost_per_base !== '' ? Number(purchase.cost_per_base) : costPerBase({ pricePerUnit: purchase.price_per_unit, unit: purchase.unit, kgPerUnit: purchase.kg_per_unit })
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(cost) || cost <= 0) continue
    const previous = daily.get(purchase.purchase_date) ?? { quantity: 0, total: 0 }
    daily.set(purchase.purchase_date, { quantity: previous.quantity + quantity, total: previous.total + quantity * cost })
  }
  const allPoints = [...daily].map(([date, { quantity, total }]) => ({ date, cost: total / quantity })).sort((a, b) => a.date.localeCompare(b.date))
  const start = addDays(today, -Math.max(0, Number(days) || 0))
  const points = allPoints.filter(point => point.date >= start && point.date < today)
  const previous = allPoints.filter(point => point.date < today)
  const costs = points.map(point => point.cost)
  return {
    average: costs.length ? costs.reduce((sum, cost) => sum + cost, 0) / costs.length : null,
    min: costs.length ? Math.min(...costs) : null,
    max: costs.length ? Math.max(...costs) : null,
    last: previous.at(-1) ?? null,
    todayCost: allPoints.find(point => point.date === today)?.cost ?? null,
    points,
    daysWithData: points.length
  }
}

export function compareToAverage(quoteCost, stats) {
  const quote = Number(quoteCost)
  const average = Number(stats?.average)
  if (!Number.isFinite(quote) || quote <= 0 || !Number.isFinite(average) || average <= 0) return null
  const percent = Math.round((quote - average) / average * 100) || 0
  return { percent, direction: percent > 0 ? 'above' : percent < 0 ? 'below' : 'same' }
}
