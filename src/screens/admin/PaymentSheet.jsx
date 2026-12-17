import { useState } from 'react'
import { useRepo } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { todayString } from '@/lib/dates'
import { computeLedger } from '@/lib/ledger'
import { Button, ConfirmDialog, Field, Money, Select, Sheet } from '@/components/ui'
import { ErrorText, FormField, SalesmanField, useAction, useUnsaved } from './shared'

export default function PaymentSheet({ data, salesmanId = '', onClose }) {
  const { t } = useI18n()
  const repo = useRepo()
  const action = useAction()
  const [form, setForm] = useState({ salesmanId, amount: '', paymentDate: todayString(), method: 'cash', note: '' })
  const [original] = useState(() => JSON.stringify(form))
  const [discard, setDiscard] = useState(false)
  const update = key => value => setForm(old => ({ ...old, [key]: value }))
  const dirty = original !== JSON.stringify(form)
  const guard = useUnsaved(dirty)
  const after = computeLedger({ openingBalance: data.salesmen.find(row => row.id === form.salesmanId)?.opening_balance, invoices: data.invoices.filter(row => row.salesman_id === form.salesmanId), payments: [...data.payments.filter(row => row.salesman_id === form.salesmanId), { amount: form.amount }] }).balance
  const save = async event => {
    event.preventDefault()
    if (await action.run(() => repo.savePayment(form), 'paymentSaved')) guard.leave(onClose)
  }
  return <Sheet open onOpenChange={open => { if (!open && !action.busy) { if (dirty) setDiscard(true); else onClose() } }} title={t('admin.paymentReceived')}>
    <form onSubmit={save} className="grid gap-4">
      <SalesmanField salesmen={data.salesmen} value={form.salesmanId} onChange={update('salesmanId')} error={action.error} />
      <FormField numeric field="amount" value={form.amount} onChange={update('amount')} error={action.error} autoFocus />
      <FormField field="paymentDate" type="date" value={form.paymentDate} onChange={update('paymentDate')} error={action.error} />
      <Field label={t('admin.method')}><Select value={form.method} onChange={event => update('method')(event.target.value)}>{['cash', 'bank', 'other'].map(method => <option key={method} value={method}>{t(`admin.${method}`)}</option>)}</Select></Field>
      <FormField field="note" note value={form.note} onChange={update('note')} />
      <p aria-live="polite">{t('admin.balanceAfter')} <Money value={after} /></p>
      <ErrorText error={action.error} />
      <Button type="submit" variant="brand" loading={action.busy}>{t('admin.savePayment')}</Button>
      <ConfirmDialog open={discard} onOpenChange={setDiscard} title={t('admin.unsavedTitle')} description={t('admin.unsavedText')} confirmLabel={t('admin.leave')} danger={false} onConfirm={() => guard.leave(onClose)} />
      {guard.dialog}
    </form>
  </Sheet>
}
