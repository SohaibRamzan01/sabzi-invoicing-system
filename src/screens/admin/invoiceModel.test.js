import { expect, it } from 'vitest'
import { calculateLine, restoreLine } from './invoiceModel'

const item = { id: 'a', vegetable_id: 'potato', quantity: 2, unit: 'daari', kg_per_unit: 5, rate_per_base: 112 }
const costs = [{ id: 'a', price_per_unit: 500, margin_percent: 12 }]

it('recalculates a saved line when its price is corrected later', () => {
  const line = restoreLine(item, costs, {})
  expect(line.rateOverride).toBe('')
  expect(calculateLine({ ...line, pricePerUnit: '600' }, {}).ratePerBase).toBeGreaterThan(112)
})

it('keeps a rate that was typed by hand', () => {
  expect(restoreLine({ ...item, rate_per_base: 120 }, costs, {}).rateOverride).toBe('120')
})
