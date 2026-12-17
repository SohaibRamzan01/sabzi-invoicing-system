import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useRepo } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { todayString } from '@/lib/dates'
import { costPerBase, resolveMargin, sellingRate } from '@/lib/pricing'
import { compareToAverage, getPriceStats } from '@/lib/priceStats'
import { getUnitSpec, unitLabel } from '@/lib/units'
import { formatRate } from '@/lib/format'
import { Badge, Button, ConfirmDialog, Field, Money, Num, NumberInput, Select, Sheet } from '@/components/ui'
import { ErrorText, FormField, Search, UnitField, matches, newest, useAction, useUnsaved } from './shared'
import PriceHistory from './PriceHistory'

export default function PurchaseSheet({ data, initial = {}, onClose, onNext }) {
  const { t, name, lang } = useI18n()
  const repo = useRepo()
  const action = useAction()
  const initialVeg = initial.vegetable_id || initial.vegetableId || ''
  const preference = id => data.vegetableSettings.find(row => row.id === id) || {}
  const vegetable = id => data.vegetables.find(row => row.id === id)
  // Start with the unit bought last time, e.g. dhari, not the kg used for adding up orders.
  const usualUnit = (id, baseUnit) => {
    const last = data.purchases.filter(row => row.vegetable_id === id && (!baseUnit || row.base_unit === baseUnit)).sort(newest)[0]
    const usual = last?.unit || vegetable(id)?.default_unit || 'kg'
    return baseUnit && getUnitSpec(usual, 1).baseUnit !== baseUnit ? baseUnit : usual
  }
  const [form, setForm] = useState(() => {
    const unit = initial.unit || usualUnit(initialVeg, initial.baseUnit)
    const weight = initial.kg_per_unit || preference(initialVeg).bag_kg || ''
    const perUnit = getUnitSpec(unit, weight).perUnit || 1
    return { id: initial.id, vegetableId: initialVeg, unit, kgPerUnit: String(weight), pricePerUnit: initial.price_per_unit == null ? '' : String(initial.price_per_unit), quantity: String(initial.quantity ?? (initial.remaining ? initial.remaining / perUnit : 1)), purchaseDate: initial.purchase_date || todayString(), note: initial.note || '' }
  })
  const [original] = useState(() => JSON.stringify(form))
  const [query, setQuery] = useState('')
  const [discard, setDiscard] = useState(false)
  const dirty = JSON.stringify(form) !== original
  const guard = useUnsaved(dirty)
  const update = key => value => setForm(old => ({ ...old, [key]: value }))
  const changeUnit = unit => setForm(old => {
    const before = getUnitSpec(old.unit, old.kgPerUnit)
    const after = getUnitSpec(unit, old.kgPerUnit)
    const same = before.baseUnit === after.baseUnit && before.perUnit > 0 && after.perUnit > 0
    // 45 kg to buy becomes 9 dhari. The price was typed for the old unit, so it is asked again.
    return { ...old, unit, pricePerUnit: '', quantity: same && initial.remaining ? String(Math.round(Number(old.quantity) * before.perUnit / after.perUnit * 1000) / 1000) : old.quantity }
  })
  const canNext = Boolean(onNext && initial.remaining)
  const cost = costPerBase(form)
  const spec = getUnitSpec(form.unit, form.kgPerUnit)
  const stats = getPriceStats({ purchases: data.purchases, vegetableId: form.vegetableId, baseUnit: spec.baseUnit, today: form.purchaseDate })
  const comparison = compareToAverage(cost, stats)
  const save = async next => {
    if (!form.vegetableId) return action.setError({ field: 'vegetableId', message: t('admin.chooseSabzi') })
    const result = await action.run(() => repo.savePurchase(form), 'purchaseSaved')
    if (result) guard.leave(() => next && onNext ? onNext(form.vegetableId) : onClose())
  }
  return <>
    <Sheet open title={initialVeg ? name(vegetable(initialVeg)) : t('admin.addPurchase')} onOpenChange={open => { if (!open && !action.busy) { if (dirty) setDiscard(true); else onClose() } }}
      footer={<><Button type={canNext ? 'button' : 'submit'} form="purchase-form" variant={canNext ? 'outline' : 'accent'} onClick={canNext ? () => save(false) : undefined} loading={action.busy}>{t('admin.savePurchase')}</Button>{canNext ? <Button variant="accent" type="submit" form="purchase-form" loading={action.busy}>{t('admin.saveNext')}</Button> : null}</>}>
      <form id="purchase-form" className="grid gap-4" onSubmit={event => { event.preventDefault(); void save(canNext) }}>
        {!initialVeg ? <>
          <Search value={query} onChange={setQuery} label="searchSabzi" />
          <Field label={t('admin.sabzi')} error={action.error?.field === 'vegetableId' ? action.error.message : undefined}><Select value={form.vegetableId} onChange={event => { const id = event.target.value; setForm(old => ({ ...old, vegetableId: id, unit: usualUnit(id), kgPerUnit: String(preference(id).bag_kg || '') })) }}><option value="">{t('admin.chooseSabzi')}</option>{data.vegetables.filter(row => row.id === form.vegetableId || (row.is_active && matches(row, query))).map(row => <option key={row.id} value={row.id}>{name(row)}</option>)}</Select></Field>
        </> : null}
        <div className="grid grid-cols-2 items-start gap-3 *:min-w-0">
          <UnitField value={form.unit} onChange={changeUnit} />
          <FormField numeric field="quantity" value={form.quantity} onChange={update('quantity')} error={action.error} />
        </div>
        {form.unit === 'bag' ? <FormField numeric field="kgPerUnit" value={form.kgPerUnit} onChange={update('kgPerUnit')} error={action.error} /> : null}
        {form.vegetableId ? <PriceHistory purchases={data.purchases} vegetableId={form.vegetableId} unit={form.unit} kgPerUnit={form.kgPerUnit} date={form.purchaseDate} /> : null}
        <Field label={t('admin.fullUnitHint', { unit: unitLabel(form.unit, lang) })} error={action.error?.field === 'pricePerUnit' ? action.error.message : undefined}><NumberInput className="text-3xl" value={form.pricePerUnit} onChange={update('pricePerUnit')} autoFocus /></Field>
        <div aria-live="polite" className={cost ? 'grid gap-2' : 'hidden'}>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-2"><span className="text-lg font-bold"><Num>Rs. {formatRate(cost)}</Num> / {unitLabel(spec.baseUnit, lang)}</span>
            {comparison ? <Badge className="w-fit max-w-full whitespace-normal" tone={comparison.direction === 'above' ? 'warn' : comparison.direction === 'below' ? 'success' : 'neutral'}>{t(`admin.compare.${comparison.direction}`, { percent: Math.abs(comparison.percent) })}</Badge> : null}</p>
          <p className="text-sm text-muted">{t('admin.salesmanRate')}: <Money value={sellingRate(cost, resolveMargin('invoice', preference(form.vegetableId), data.settings), { roundToFive: data.settings.round_to_five })} /> / {unitLabel(spec.baseUnit, lang)}</p>
          <p className="text-sm text-muted">{t('admin.shopRate')}: <Money value={sellingRate(cost, resolveMargin('shop', preference(form.vegetableId), data.settings), { roundToFive: data.settings.round_to_five })} /> / {unitLabel(spec.baseUnit, lang)}</p>
        </div>
        <details open={Boolean(initial.note) || ['purchaseDate', 'purchase_date'].includes(action.error?.field) || undefined}><summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-brand [&::-webkit-details-marker]:hidden">{t('admin.dateAndNote')}<ChevronDown aria-hidden className="size-5 transition-transform in-open:rotate-180" /></summary><div className="grid gap-4 pt-2">
          <FormField field="purchaseDate" type="date" value={form.purchaseDate} onChange={update('purchaseDate')} error={action.error} />
          <FormField field="note" note value={form.note} onChange={update('note')} />
        </div></details>
        <ErrorText error={action.error} />
      </form>
    </Sheet>
    <ConfirmDialog open={discard} onOpenChange={setDiscard} title={t('admin.unsavedTitle')} description={t('admin.unsavedText')} confirmLabel={t('admin.leave')} danger={false} onConfirm={() => guard.leave(onClose)} />
    {guard.dialog}
  </>
}
