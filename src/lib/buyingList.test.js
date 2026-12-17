import { describe, expect, it } from 'vitest'
import { buildBuyingList } from './buyingList.js'

const vegetables = [
  { id: 'a', name_en: 'Tomato', name_ur: 'ٹماٹر' },
  { id: 'b', name_en: 'Coriander' },
  { id: 'gone', name_en: 'Deleted', deleted_at: 'yes' }
]
const orders = [
  { id: 'o1', status: 'sent', salesman_id: 's1' },
  { id: 'o2', status: 'accepted', salesman_id: 's2' },
  { id: 'draft', status: 'draft' },
  { id: 'deleted', status: 'sent', deleted_at: 'yes' }
]

describe('buying lists', () => {
  it('combines base quantities and distinct orders, and subtracts same-day purchases', () => {
    const rows = buildBuyingList({ orders, vegetables, date: '2026-12-20', orderItems: [
      { order_id: 'o1', vegetable_id: 'a', quantity: '2', unit: 'daari' },
      { order_id: 'o1', vegetable_id: 'a', quantity: 2, unit: 'kg' },
      { order_id: 'o2', vegetable_id: 'a', quantity: 1, unit: 'mann' },
      { order_id: 'o1', vegetable_id: 'b', quantity: 20, unit: 'bundle' },
      { order_id: 'draft', vegetable_id: 'a', quantity: 999, unit: 'kg' },
      { order_id: 'deleted', vegetable_id: 'a', quantity: 999, unit: 'kg' },
      { order_id: 'o1', vegetable_id: 'a', quantity: 999, deleted_at: 'yes' },
      { order_id: 'o1', vegetable_id: 'gone', quantity: 999 }
    ], purchases: [
      { vegetable_id: 'a', purchase_date: '2026-12-20', quantity: '1', unit: 'daari', base_unit: 'kg' },
      { vegetable_id: 'a', purchase_date: '2026-12-19', quantity: 999, unit: 'kg' },
      { vegetable_id: 'a', purchase_date: '2026-12-20', quantity: 999, unit: 'bundle', base_unit: 'bundle' },
      { vegetable_id: 'a', purchase_date: '2026-12-20', quantity: 999, unit: 'kg', deleted_at: 'yes' },
      { vegetable_id: 'b', purchase_date: '2026-12-20', quantity: 30, unit: 'bundle' }
    ] })
    expect(rows.map(row => row.vegetableId)).toEqual(['a', 'b'])
    expect(rows[0]).toMatchObject({ key: 'a:kg', baseUnit: 'kg', neededQuantity: 52, boughtQuantity: 5, remaining: 47, orderCount: 2 })
    expect(rows[0].sources[0]).toEqual({ orderId: 'o1', salesmanId: 's1', quantity: 2, unit: 'daari' })
    expect(rows[1]).toMatchObject({ neededQuantity: 20, boughtQuantity: 30, remaining: 0, orderCount: 1 })
  })

  it('converts known bags with settings and keeps unknown bags separate', () => {
    const orderItems = [
      { order_id: 'o1', vegetable_id: 'a', quantity: '2', unit: 'bag' },
      { order_id: 'o1', vegetable_id: 'a', quantity: 10, unit: 'kg' }
    ]
    const purchases = [{ vegetable_id: 'a', purchase_date: '2026-12-20', quantity: 1, unit: 'bag', kg_per_unit: 20, base_unit: 'kg' }]
    const known = buildBuyingList({ orders, vegetables, orderItems, purchases, date: '2026-12-20', vegetableSettings: [{ id: 'a', bag_kg: '25' }] })
    expect(known).toHaveLength(1)
    expect(known[0]).toMatchObject({ baseUnit: 'kg', neededQuantity: 60, boughtQuantity: 20, remaining: 40 })
    const unknown = buildBuyingList({ orders, vegetables, orderItems, purchases, date: '2026-12-20', vegetableSettings: [{ id: 'a', bag_kg: 25, deleted_at: 'yes' }] })
    expect(unknown.find(row => row.baseUnit === 'bag')).toMatchObject({ neededQuantity: 2, boughtQuantity: 0, remaining: 2 })
    expect(unknown.find(row => row.baseUnit === 'kg')).toMatchObject({ neededQuantity: 10, boughtQuantity: 20, remaining: 0 })
    const bagPurchase = buildBuyingList({ orders, vegetables, orderItems, purchases: [{ vegetable_id: 'a', purchase_date: '2026-12-20', quantity: 1, unit: 'bag' }], date: '2026-12-20' })
    expect(bagPurchase.find(row => row.baseUnit === 'bag').remaining).toBe(1)
  })

  it('sorts outstanding groups by name and handles empty lists', () => {
    expect(buildBuyingList({ date: '2026-12-20' })).toEqual([])
    const rows = buildBuyingList({ orders, vegetables, orderItems: ['a', 'b'].map(vegetable_id => ({ order_id: 'o1', vegetable_id, unit: 'piece', quantity: 1 })), date: '2026-12-20' })
    expect(rows.map(row => row.vegetableId)).toEqual(['b', 'a'])
  })
})
