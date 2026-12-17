const codes = new Set(['required', 'invalid_number', 'invalid_date', 'invalid_unit', 'not_editable', 'immutable', 'not_found', 'device_not_registered', 'linked_to_invoice', 'forbidden'])

export function errorText(error, t) {
  return t(`salesman.error.${codes.has(error?.code) ? error.code : 'other'}`)
}
