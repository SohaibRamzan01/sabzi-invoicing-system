import { describe, expect, it } from 'vitest'
import { UNITS, getUnitSpec, normalizeUnit, unitLabel } from './units.js'

describe('units', () => {
  it('defines all seven units and accepts current and legacy labels', () => {
    expect(UNITS).toHaveLength(7)
    for (const spec of UNITS) {
      expect(normalizeUnit(spec.id.toUpperCase())).toBe(spec.id)
      expect(normalizeUnit(spec.en)).toBe(spec.id)
      expect(normalizeUnit(spec.ur)).toBe(spec.id)
      expect(unitLabel(spec.id, 'ur')).toBe(spec.ur)
    }
    expect(normalizeUnit('Bundle')).toBe('bundle')
    expect(normalizeUnit('Daari 5kg')).toBe('daari')
    expect(normalizeUnit('Mann 40kg')).toBe('mann')
    expect(normalizeUnit('unknown')).toBe('kg')
    expect(unitLabel('daari', 'en')).toBe('Dhari')
  })

  it('uses variable weights only for bags', () => {
    expect(getUnitSpec('bag', '25')).toEqual({ unit: 'bag', baseUnit: 'kg', perUnit: 25 })
    for (const weight of [undefined, null, '', 0, -2, 'bad', Infinity]) expect(getUnitSpec('bag', weight).perUnit).toBeNull()
    expect(getUnitSpec('mann', 99).perUnit).toBe(40)
  })
})
