import { Minus, Plus, Trash2 } from 'lucide-react'
import { IconButton, NumberInput, Select } from '@/components/ui'
import { useI18n } from '@/i18n'
import { UNITS, unitLabel } from '@/lib/units'

export default function OrderItem({ item, onChange, onRemove, invalid, unitError, unavailable, disabled }) {
  const { t, lang, name } = useI18n()
  const label = name(item)
  const problem = unavailable ? t('salesman.unavailableItems') : invalid ? t('salesman.quantityError') : unitError ? t('salesman.error.invalid_unit') : ''
  return <div id={`order-item-${item.vegetable_id}`} className="grid scroll-mt-20 gap-1 px-4 py-3">
    <div className="flex items-center justify-between gap-3">
      <h3 className="min-w-0 break-words font-bold">{label}</h3>
      <IconButton label={t('salesman.removeItem', { name: label })} variant="dangerGhost" className="-me-3" disabled={disabled} onClick={onRemove}><Trash2 aria-hidden /></IconButton>
    </div>
    <div className="flex items-center gap-1">
      <IconButton variant="outline" label={t('salesman.less', { name: label })} disabled={disabled || Number(item.quantity) <= 1} onClick={() => onChange({ quantity: String(Math.max(1, (Number(item.quantity) || 0) - 1)) })}><Minus aria-hidden /></IconButton>
      <div className="min-w-16 flex-1"><NumberInput aria-label={`${t('salesman.quantity')}: ${label}`} aria-invalid={invalid || undefined} value={item.quantity} disabled={disabled} onChange={quantity => onChange({ quantity })} /></div>
      <IconButton variant="outline" label={t('salesman.more', { name: label })} disabled={disabled} onClick={() => onChange({ quantity: String((Number(item.quantity) || 0) + 1) })}><Plus aria-hidden /></IconButton>
      <div className="ms-2 w-28 shrink-0"><Select aria-label={`${t('salesman.unit')}: ${label}`} aria-invalid={unitError || undefined} value={item.unit} disabled={disabled} onChange={event => onChange({ unit: event.target.value })}>{UNITS.map(unit => <option key={unit.id} value={unit.id}>{unitLabel(unit.id, lang)}</option>)}</Select></div>
    </div>
    {problem ? <p role="alert" className="text-sm text-danger">{problem}</p> : null}
  </div>
}
