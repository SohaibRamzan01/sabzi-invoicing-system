import { useState } from 'react'
import { useI18n } from '@/i18n'
import { getUnitSpec, unitLabel } from '@/lib/units'
import { costPerBase } from '@/lib/pricing'
import { formatDate, formatRate } from '@/lib/format'
import { todayString } from '@/lib/dates'
import { Button, ConfirmDialog, Field, Money, Num, NumberInput, Sheet } from '@/components/ui'
import { ErrorText, FormField, UnitField } from './shared'
import { calculateLine } from './invoiceModel'

export default function InvoiceLineSheet({ initial, settings, onSave, onRemove, onClose, missingPrice }) {
  const { t, name, lang } = useI18n()
  const [line, setLine] = useState(initial)
  const [error, setError] = useState(() => missingPrice ? { field: 'pricePerUnit', message: t('admin.enterLinePrice') } : null)
  const [discard, setDiscard] = useState(false)
  const [remove, setRemove] = useState(false)
  const update = key => value => setLine(old => ({ ...old, [key]: value }))
  const calculated = calculateLine(line, settings)
  const dirty = JSON.stringify(initial) !== JSON.stringify(line)
  const changeUnit = unit => {
    const oldCost = costPerBase(line)
    const spec = getUnitSpec(unit, line.kgPerUnit)
    const oldSpec = getUnitSpec(line.unit, line.kgPerUnit)
    setLine(old => ({ ...old, unit, pricePerUnit: oldCost && spec.perUnit && oldSpec.baseUnit === spec.baseUnit ? String(oldCost * spec.perUnit) : '', rateOverride: oldSpec.baseUnit === spec.baseUnit ? old.rateOverride : '' }))
  }
  const save = event => {
    event.preventDefault()
    const field = Number(line.quantity) <= 0 || !line.quantity ? 'quantity' : line.unit === 'bag' && Number(line.kgPerUnit) <= 0 ? 'kgPerUnit' : !(Number(line.pricePerUnit) > 0 || Number(line.rateOverride) > 0) ? 'pricePerUnit' : line.marginPercent === '' ? 'marginPercent' : null
    if (field) return setError({ field, message: t(field === 'pricePerUnit' ? 'admin.enterLinePrice' : 'admin.error.invalid_number') })
    onSave(line)
  }
  return <>
    <Sheet open title={name(line)} onOpenChange={open => { if (!open) { if (dirty) setDiscard(true); else onClose() } }}
      footer={<>{onRemove ? <Button variant="dangerGhost" onClick={() => setRemove(true)}>{t('admin.removeItem')}</Button> : null}<Button variant="brand" type="submit" form="line-form">{t('admin.keepItem')}</Button></>}>
      <form id="line-form" className="grid gap-4" onSubmit={save}>
        <div className="grid grid-cols-2 items-start gap-3 *:min-w-0">
          <FormField numeric field="quantity" value={line.quantity} onChange={update('quantity')} error={error} autoFocus />
          <UnitField value={line.unit} onChange={changeUnit} />
        </div>
        {line.unit === 'bag' ? <FormField numeric field="kgPerUnit" value={line.kgPerUnit} onChange={update('kgPerUnit')} error={error} /> : null}
        {line.sourceDate && line.sourceDate !== todayString() ? <p className="text-sm text-warn">{t('admin.priceFrom', { date: formatDate(line.sourceDate, lang) })}</p> : null}
        <Field label={t('admin.mandiPriceOf', { unit: unitLabel(line.unit, lang) })} error={error?.field === 'pricePerUnit' ? error.message : undefined}><NumberInput value={line.pricePerUnit} onChange={update('pricePerUnit')} /></Field>
        <div className="grid grid-cols-2 items-start gap-3 *:min-w-0">
          <FormField numeric field="marginPercent" value={line.marginPercent} onChange={update('marginPercent')} error={error} />
          <Field label={t('admin.ownRate', { unit: unitLabel(calculated.baseUnit, lang) })}><NumberInput value={line.rateOverride} onChange={update('rateOverride')} placeholder={formatRate(calculateLine({ ...line, rateOverride: '' }, settings).ratePerBase)} /></Field>
        </div>
        <div aria-live="polite" className="grid gap-2"><p>{t('admin.sellingRate')}: <Num>Rs. {formatRate(calculated.ratePerBase)}</Num> / {unitLabel(calculated.baseUnit, lang)}</p><p className="text-xl font-bold">{t('admin.lineTotal')}: <Money value={calculated.lineTotal} /></p></div>
        <ErrorText error={error} />
      </form>
    </Sheet>
    <ConfirmDialog open={discard} onOpenChange={setDiscard} title={t('admin.unsavedTitle')} description={t('admin.unsavedText')} confirmLabel={t('admin.leave')} danger={false} onConfirm={onClose} />
    <ConfirmDialog open={remove} onOpenChange={setRemove} title={t('admin.removeItem')} description={t('admin.removeItemText')} confirmLabel={t('admin.removeItem')} onConfirm={onRemove} />
  </>
}
