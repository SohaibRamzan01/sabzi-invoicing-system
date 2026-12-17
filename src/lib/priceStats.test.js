import { describe, expect, it } from 'vitest'
import { compareToAverage, getPriceStats } from './priceStats.js'

const purchase = (purchase_date, quantity, cost_per_base, extra = {}) => ({ vegetable_id: 'a', base_unit: 'kg', unit: 'kg', purchase_date, quantity, cost_per_base, ...extra })

describe('price statistics', () => {
  it('weights purchases per day and averages daily costs with missing days', () => {
    const purchases = [
      purchase('2026-12-13', '1', '100', { unit: 'daari' }),
      purchase('2026-12-13', 15, 200),
      purchase('2026-12-16', 100, 125),
      purchase('2026-12-20', 10, 999),
      purchase('2026-12-21', 10, 888),
      purchase('2026-12-12', 10, 700),
      purchase('2026-12-19', 10, 900, { deleted_at: 'yes' }),
      purchase('2026-12-19', 10, 900, { vegetable_id: 'b' }),
      purchase('2026-12-19', 10, 900, { base_unit: 'bundle', unit: 'bundle' })
    ]
    expect(getPriceStats({ purchases, vegetableId: 'a', baseUnit: 'kg', today: '2026-12-20' })).toEqual({
      average: 150, min: 125, max: 175,
      last: { date: '2026-12-16', cost: 125 }, todayCost: 999,
      points: [{ date: '2026-12-13', cost: 175 }, { date: '2026-12-16', cost: 125 }], daysWithData: 2
    })
  })

  it('finds the last prior day at any age even when the window is empty', () => {
    const stats = getPriceStats({ purchases: [purchase('2025-01-01', 1, 20)], vegetableId: 'a', baseUnit: 'kg', today: '2026-12-20' })
    expect(stats).toEqual({ average: null, min: null, max: null, last: { date: '2025-01-01', cost: 20 }, todayCost: null, points: [], daysWithData: 0 })
  })

  it('derives costs and respects a custom calendar window', () => {
    const stats = getPriceStats({ purchases: [purchase('2024-02-29', '2', null, { unit: 'daari', price_per_unit: '500' }), purchase('2024-02-28', 1, 900)], vegetableId: 'a', baseUnit: 'kg', today: '2024-03-01', days: '1' })
    expect(stats.average).toBe(100)
    expect(stats.daysWithData).toBe(1)
  })

  it('compares signed rounded percentages and guards absent costs', () => {
    expect(compareToAverage('120', { average: 100 })).toEqual({ percent: 20, direction: 'above' })
    expect(compareToAverage(80, { average: 100 })).toEqual({ percent: -20, direction: 'below' })
    expect(compareToAverage(99.8, { average: 100 })).toEqual({ percent: 0, direction: 'same' })
    expect(compareToAverage(null, { average: 100 })).toBeNull()
    expect(compareToAverage(100, { average: null })).toBeNull()
  })
})
