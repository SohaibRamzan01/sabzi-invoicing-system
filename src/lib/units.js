export const UNITS = [
  { id: 'kg', en: 'kg', ur: 'کلو', baseUnit: 'kg', perUnit: 1 },
  { id: 'daari', en: 'Dhari', ur: 'دھڑی', baseUnit: 'kg', perUnit: 5 },
  { id: 'mann', en: 'Mann', ur: 'من', baseUnit: 'kg', perUnit: 40 },
  { id: 'bag', en: 'Bori', ur: 'بوری', baseUnit: 'kg', perUnit: null },
  { id: 'bundle', en: 'Gaddi', ur: 'گڈی', baseUnit: 'bundle', perUnit: 1 },
  { id: 'dozen', en: 'Dozen', ur: 'درجن', baseUnit: 'dozen', perUnit: 1 },
  { id: 'piece', en: 'Piece', ur: 'عدد', baseUnit: 'piece', perUnit: 1 }
]

export function normalizeUnit(unit) {
  const value = String(unit ?? '').trim().toLowerCase()
  const aliases = { 'daari 5kg': 'daari', 'mann 40kg': 'mann', dhari: 'daari' }
  return aliases[value] ?? UNITS.find(spec => [spec.id, spec.en.toLowerCase(), spec.ur].includes(value))?.id ?? 'kg'
}

export function getUnitSpec(unit, kgPerUnit) {
  const spec = UNITS.find(spec => spec.id === normalizeUnit(unit))
  const weight = Number(kgPerUnit)
  return {
    unit: spec.id,
    baseUnit: spec.baseUnit,
    perUnit: spec.id === 'bag' ? (Number.isFinite(weight) && weight > 0 ? weight : null) : spec.perUnit
  }
}

export function unitLabel(unit, lang = 'en') {
  const spec = UNITS.find(spec => spec.id === normalizeUnit(unit))
  return lang === 'ur' ? spec.ur : spec.en
}
