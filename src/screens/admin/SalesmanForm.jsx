import { useEffect, useState } from 'react'
import { useRepo } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { Button, ConfirmDialog, Sheet } from '@/components/ui'
import { ErrorText, FormField, useAction, useUnsaved } from './shared'

export default function SalesmanForm({ initial = {}, onSaved, onCancel, onDirtyChange, sheet = false }) {
  const { t } = useI18n()
  const repo = useRepo()
  const action = useAction()
  const [form, setForm] = useState({ id: initial.id, name_en: initial.name_en || '', name_ur: initial.name_ur || '', shop_name: initial.shop_name || '', phone: initial.phone || '', address: initial.address || '', opening_balance: String(initial.opening_balance || 0) })
  const [original, setOriginal] = useState(() => JSON.stringify(form))
  const [discard, setDiscard] = useState(false)
  const dirty = original !== JSON.stringify(form)
  const guard = useUnsaved(dirty)
  useEffect(() => { onDirtyChange?.(dirty); return () => onDirtyChange?.(false) }, [dirty, onDirtyChange])
  const close = () => { if (!action.busy) { if (dirty) setDiscard(true); else onCancel?.() } }
  const content = <form className="grid gap-4" onSubmit={async event => { event.preventDefault(); const row = await action.run(() => repo.saveSalesman(form)); if (row) { setOriginal(JSON.stringify(form)); guard.leave(() => onSaved(row)) } }}>
    {['name_en', 'name_ur', 'shop_name', 'phone', 'address', 'opening_balance'].map(field => <FormField key={field} field={field} value={form[field]} onChange={value => setForm(old => ({ ...old, [field]: value }))} {...(field === 'opening_balance' ? { numeric: true, allowNegative: true } : null)} type={field === 'phone' ? 'tel' : undefined} dir={['phone', 'name_en'].includes(field) ? 'ltr' : field === 'name_ur' ? 'rtl' : undefined} error={action.error} />)}
    <ErrorText error={action.error} />
    <div className="flex gap-2"><Button type="submit" variant="brand" loading={action.busy}>{t('admin.saveSalesman')}</Button>{onCancel ? <Button disabled={action.busy} onClick={() => dirty ? setDiscard(true) : onCancel()}>{t('admin.cancel')}</Button> : null}</div>
    <ConfirmDialog open={discard} onOpenChange={setDiscard} title={t('admin.unsavedTitle')} description={t('admin.unsavedText')} confirmLabel={t('admin.leave')} danger={false} onConfirm={() => guard.leave(onCancel)} />{guard.dialog}
  </form>
  return sheet ? <Sheet open title={t('admin.addSalesman')} onOpenChange={open => { if (!open) close() }}>{content}</Sheet> : content
}
