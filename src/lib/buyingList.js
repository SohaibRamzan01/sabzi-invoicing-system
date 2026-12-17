import { getUnitSpec } from './units.js'

const active = rows => (rows ?? []).filter(row => !row.deleted_at)
const rounded = value => Math.round((value + Number.EPSILON) * 1000) / 1000

export function buildBuyingList({ orders, orderItems, vegetables, vegetableSettings, purchases, date }) {
  const eligible = new Map(active(orders).filter(row => ['sent', 'accepted'].includes(row.status)).map(row => [row.id, row]))
  const names = new Map(active(vegetables).map(row => [row.id, row]))
  const preferences = new Map(active(vegetableSettings).map(row => [row.id, row]))
  const groups = new Map()
  const specFor = (row, purchase = false) => {
    const spec = getUnitSpec(row.unit, purchase ? row.kg_per_unit ?? preferences.get(row.vegetable_id)?.bag_kg : preferences.get(row.vegetable_id)?.bag_kg)
    return { baseUnit: spec.perUnit === null ? 'bag' : spec.baseUnit, perUnit: spec.perUnit ?? 1 }
  }
  for (const item of active(orderItems)) {
    const order = eligible.get(item.order_id)
    const vegetable = names.get(item.vegetable_id)
    if (!order || !vegetable) continue
    const quantity = Number(item.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) continue
    const spec = specFor(item)
    const key = `${item.vegetable_id}:${spec.baseUnit}`
    if (!groups.has(key)) groups.set(key, { key, vegetableId: item.vegetable_id, name_en: vegetable.name_en, name_ur: vegetable.name_ur, baseUnit: spec.baseUnit, neededQuantity: 0, boughtQuantity: 0, sources: [], orderIds: new Set() })
    const group = groups.get(key)
    group.neededQuantity += quantity * spec.perUnit
    group.orderIds.add(order.id)
    group.sources.push({ orderId: order.id, salesmanId: order.salesman_id, quantity, unit: getUnitSpec(item.unit).unit })
  }
  for (const purchase of active(purchases).filter(row => row.purchase_date === date)) {
    const spec = specFor(purchase, true)
    const baseUnit = spec.baseUnit === 'bag' ? 'bag' : purchase.base_unit ?? spec.baseUnit
    const group = groups.get(`${purchase.vegetable_id}:${baseUnit}`)
    const quantity = Number(purchase.quantity)
    if (group && Number.isFinite(quantity) && quantity > 0) group.boughtQuantity += quantity * spec.perUnit
  }
  return [...groups.values()].map(({ orderIds, ...group }) => ({ ...group, neededQuantity: rounded(group.neededQuantity), boughtQuantity: rounded(group.boughtQuantity), remaining: rounded(Math.max(0, group.neededQuantity - group.boughtQuantity)), orderCount: orderIds.size }))
    .sort((a, b) => Number(b.remaining > 0) - Number(a.remaining > 0) || String(a.name_en).localeCompare(String(b.name_en)) || a.key.localeCompare(b.key))
}
