import { useState } from 'react'
import { useRepo } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { unitLabel } from '@/lib/units'
import { Button, ConfirmDialog, Panel, Row, Sheet, SkeletonRows, Switch } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { ErrorText, FormField, Search, UnitField, matches, useAction, useAdminData, useUnsaved } from './shared'

export default function Sabzi() {
  const { t, name, lang } = useI18n()
  const data = useAdminData()
  const repo = useRepo()
  const action = useAction()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const rows = data.vegetables.filter(row => matches(row, query)).sort((a, b) => a.sort_order - b.sort_order)
  return <div className="grid gap-4"><PageHeader title={t('admin.sabzi')} actions={<Button variant="accent" onClick={() => setEditing({})}>{t('admin.addSabzi')}</Button>} /><Search value={query} onChange={setQuery} label="searchSabzi" />
    <Panel>{!data.ready ? <SkeletonRows /> : rows.length ? rows.map(row => <div key={row.id} className="flex items-center gap-3 pe-4"><Row onClick={() => setEditing(row)} title={name(row)} className={row.is_active ? '' : 'text-muted'} subtitle={<span>{lang === 'ur' ? row.name_en : row.name_ur} · {unitLabel(row.default_unit, lang)}{row.is_active ? null : <> · {t('admin.hidden')}</>}</span>} /><Switch aria-label={`${t('admin.active')}: ${name(row)}`} checked={Boolean(row.is_active)} disabled={action.busy} onCheckedChange={value => action.run(() => repo.saveVegetable({ ...row, is_active: value }))} /></div>) : <div className="grid gap-3 p-5"><p>{t('admin.sabziEmpty')}</p><Button onClick={() => setEditing({})}>{t('admin.addSabzi')}</Button></div>}</Panel>
    <ErrorText error={action.error} />
    {editing && data.ready ? <VegetableEditor initial={editing} data={data} onClose={() => setEditing(null)} /> : null}
  </div>
}

function VegetableEditor({ initial, data, onClose }) {
  const { t } = useI18n()
  const repo = useRepo()
  const action = useAction()
  const preference = data.vegetableSettings.find(row => row.id === initial.id) || {}
  const [form, setForm] = useState({ id: initial.id, name_en: initial.name_en || '', name_ur: initial.name_ur || '', default_unit: initial.default_unit || 'kg', sort_order: String(initial.sort_order || 0), is_active: initial.is_active ?? true, invoice_margin: String(preference.invoice_margin ?? ''), shop_margin: String(preference.shop_margin ?? ''), bag_kg: String(preference.bag_kg ?? '') })
  const [original] = useState(() => JSON.stringify(form))
  const [discard, setDiscard] = useState(false)
  const guard = useUnsaved(JSON.stringify(form) !== original)
  const update = key => value => setForm(old => ({ ...old, [key]: value }))
  return <><Sheet open title={t(initial.id ? 'admin.editSabzi' : 'admin.addSabzi')} onOpenChange={open => { if (!open && !action.busy) { if (JSON.stringify(form) !== original) setDiscard(true); else onClose() } }}>
    <form className="grid gap-4" onSubmit={async event => {
      event.preventDefault()
      const result = await action.run(async () => {
        const row = await repo.saveVegetable(form)
        update('id')(row.id)
        await repo.saveVegetableSettings({ id: row.id, ...Object.fromEntries(['invoice_margin', 'shop_margin', 'bag_kg'].map(key => [key, form[key] === '' ? null : Number(form[key])])) })
        return row
      })
      if (result) guard.leave(onClose)
    }}>
      <FormField field="name_en" value={form.name_en} onChange={update('name_en')} error={action.error} dir="ltr" />
      <FormField field="name_ur" value={form.name_ur} onChange={update('name_ur')} dir="rtl" />
      <UnitField value={form.default_unit} onChange={update('default_unit')} />
      <FormField numeric field="sort_order" value={form.sort_order} onChange={update('sort_order')} error={action.error} />
      {['invoice_margin', 'shop_margin'].map(field => <FormField key={field} numeric field={field} value={form[field]} onChange={update(field)} placeholder={String(data.settings[`default_${field}`] ?? 12)} hint={t('admin.generalMargin', { percent: data.settings[`default_${field}`] ?? 12 })} error={action.error} />)}
      <FormField numeric field="bag_kg" value={form.bag_kg} onChange={update('bag_kg')} error={action.error} />
      <ErrorText error={action.error} /><Button type="submit" variant="brand" loading={action.busy}>{t('admin.saveSabzi')}</Button>
    </form>
  </Sheet><ConfirmDialog open={discard} onOpenChange={setDiscard} title={t('admin.unsavedTitle')} description={t('admin.unsavedText')} confirmLabel={t('admin.leave')} danger={false} onConfirm={() => guard.leave(onClose)} />{guard.dialog}</>
}
