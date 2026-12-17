import { describe, expect, it } from 'vitest'
import { buildRateList, computeInvoiceTotals, computeLine, costPerBase, resolveMargin, sellingRate, toPublicRateRows } from './pricing.js'

describe('pricing', () => {
  it.each([
    ['daari', 2, 500, 10, 112, 1120],
    ['mann', 1, 4000, 40, 112, 4480],
    ['bundle', 20, 30, 20, 34, 680]
  ])('prices %s in its base unit', (unit, quantity, pricePerUnit, baseQuantity, rate, total) => {
    const line = computeLine({ unit, quantity: String(quantity), pricePerUnit: String(pricePerUnit), marginPercent: '12' })
    expect(line).toMatchObject({ baseQuantity, ratePerBase: rate, lineTotal: total })
    expect(line.profit).toBe(total - quantity * pricePerUnit)
  })

  it('sums rounded line totals rather than rounding the unrounded invoice', () => {
    const line = computeLine({ quantity: 2.5, unit: 'kg', pricePerUnit: 100, marginPercent: 15 })
    expect(line.lineTotal).toBe(288)
    expect(computeInvoiceTotals([line, line], { previousBalance: '-100', cashPaid: '76' })).toEqual({ itemsTotal: 576, costTotal: 500, profit: 76, totalPayable: 476, remaining: 400 })
    expect(computeInvoiceTotals([{ line_total: '288', cost_total: '250' }, { line_total: 999, deleted_at: 'yes' }]).itemsTotal).toBe(288)
  })

  it('supports zero margins, floating point rounding, overrides and round to five', () => {
    expect(sellingRate(100, 0)).toBe(100)
    expect(sellingRate(100, 0.5)).toBe(101)
    expect(sellingRate(100, 12, { roundToFive: true })).toBe(115)
    expect(sellingRate(100, 15, { roundToFive: true })).toBe(115)
    expect(resolveMargin('invoice', { invoice_margin: '0' }, { default_invoice_margin: 20 })).toBe(0)
    expect(resolveMargin('shop', { shop_margin: '' }, { default_shop_margin: '0' })).toBe(0)
    expect(resolveMargin('invoice')).toBe(12)
    expect(resolveMargin('shop', { shop_margin: null }, { default_shop_margin: 8 })).toBe(8)
    expect(computeLine({ quantity: 3, unit: 'kg', pricePerUnit: null, rateOverride: '90' })).toMatchObject({ ratePerBase: 90, lineTotal: 270, costPerBase: null })
  })

  it('guards invalid costs and computes variable bag weights without rounding cost', () => {
    expect(costPerBase({ pricePerUnit: 100, unit: 'bag', kgPerUnit: 3 })).toBe(100 / 3)
    for (const pricePerUnit of [0, -1, 'bad', Infinity]) expect(costPerBase({ pricePerUnit, unit: 'kg' })).toBeNull()
    expect(costPerBase({ pricePerUnit: 100, unit: 'bag' })).toBeNull()
    expect(sellingRate(null, 12)).toBe(0)
    expect(computeLine({ quantity: 2, unit: 'kg', pricePerUnit: 'bad' })).toMatchObject({ costPerBase: null, ratePerBase: 0, lineTotal: 0 })
    expect(computeLine({ quantity: '1.23456', unit: 'kg', pricePerUnit: '1.111' })).toMatchObject({ baseQuantity: 1.235, costTotal: 1.37 })
  })
})

describe('rate lists', () => {
  const vegetables = [
    { id: 'a', name_en: 'Tomato', name_ur: 'ٹماٹر', default_unit: 'kg', sort_order: 2, is_active: true },
    { id: 'b', name_en: 'Coriander', default_unit: 'bundle', sort_order: 1, is_active: true },
    { id: 'c', name_en: 'Potato', is_active: true },
    { id: 'd', name_en: 'Deleted', is_active: true, deleted_at: 'yes' },
    { id: 'e', name_en: 'Inactive', is_active: false }
  ]
  const purchases = [
    { vegetable_id: 'a', purchase_date: '2026-12-19', quantity: '2', unit: 'daari', price_per_unit: '500', base_unit: 'kg', created_at: '2026-12-19T09:00:00' },
    { vegetable_id: 'a', purchase_date: '2026-12-19', quantity: 30, unit: 'kg', cost_per_base: '200', base_unit: 'kg', created_at: '2026-12-19T10:00:00' },
    { vegetable_id: 'a', purchase_date: '2026-12-19', quantity: 100, unit: 'bundle', cost_per_base: 999, base_unit: 'bundle', created_at: '2026-12-19T08:00:00' },
    { vegetable_id: 'a', purchase_date: '2026-12-18', quantity: 100, unit: 'kg', cost_per_base: 999 },
    { vegetable_id: 'a', purchase_date: '2026-12-21', quantity: 100, unit: 'kg', cost_per_base: 999 },
    { vegetable_id: 'a', purchase_date: '2026-12-20', quantity: 100, unit: 'kg', cost_per_base: 999, deleted_at: 'yes' }
  ]

  it('uses the latest day and weights matching base quantities, with stale rows', () => {
    const rows = buildRateList({ vegetables, purchases, vegetableSettings: [{ id: 'a', shop_margin: 0 }], settings: { default_shop_margin: 12 }, date: '2026-12-20' })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ vegetableId: 'a', costPerBase: 175, rate: 175, marginPercent: 0, baseUnit: 'kg', sourceDate: '2026-12-19', isStale: true, isOverridden: false, hidden: false })
  })

  it('supports date-specific overrides, hidden rows and vegetables without purchases', () => {
    const rows = buildRateList({ vegetables, purchases, overrides: [
      { vegetable_id: 'b', list_date: '2026-12-20', override_rate: '40' },
      { vegetable_id: 'a', list_date: '2026-12-20', override_rate: '220', hidden: true },
      { vegetable_id: 'c', list_date: '2026-12-19', override_rate: 10 },
      { vegetable_id: 'c', list_date: '2026-12-20', override_rate: 20, deleted_at: 'yes' }
    ], date: '2026-12-20' })
    expect(rows.map(row => row.vegetableId)).toEqual(['b', 'a'])
    expect(rows[0]).toMatchObject({ rate: 40, baseUnit: 'bundle', sourceDate: '2026-12-20', isStale: false, costPerBase: null, isOverridden: true })
    expect(rows[1]).toMatchObject({ rate: 220, hidden: true })
    const publicRows = toPublicRateRows([...rows, { ...rows[0], deleted_at: 'yes' }])
    expect(publicRows).toHaveLength(1)
    expect(Object.keys(publicRows[0]).sort()).toEqual(['vegetableId', 'name_en', 'name_ur', 'baseUnit', 'rate', 'sourceDate', 'isStale'].sort())
  })

  it('selects the base unit of the most recently created purchase', () => {
    const rows = buildRateList({ vegetables, purchases: [...purchases, { vegetable_id: 'a', purchase_date: '2026-12-19', created_at: '2026-12-19T11:00:00', unit: 'bundle', quantity: 1, price_per_unit: 30 }], date: '2026-12-19', settings: { round_to_five: true } })
    expect(rows[0]).toMatchObject({ baseUnit: 'bundle', costPerBase: (99900 + 30) / 101, isStale: false })
    expect(rows[0].rate % 5).toBe(0)
  })
})
