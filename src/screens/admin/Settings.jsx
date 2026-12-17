import { useState } from 'react'
import { useAuth } from '@/auth/AuthProvider'
import { useDb, useLive, useRepo, useSync } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { costPerBase, sellingRate } from '@/lib/pricing'
import { formatDate, formatRate } from '@/lib/format'
import { Button, ConfirmDialog, Field, Num, Panel, Row, SkeletonRows, Switch } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import MyLogin from './MyLogin'
import { ErrorText, FormField, LanguageChoice, Loading, useAction, useAdminData, useUnsaved } from './shared'

export default function Settings() {
  const data = useAdminData()
  if (!data.ready) return <Loading />
  return <SettingsForm data={data} />
}

function SettingsForm({ data }) {
  const { t, lang, setLang } = useI18n()
  const repo = useRepo()
  const db = useDb()
  const sync = useSync()
  const { signOut } = useAuth()
  const errors = useLive(() => db.sync_errors.toArray(), [db])
  const waiting = useLive(() => db.outbox.count(), [db])
  const action = useAction()
  const [form, setForm] = useState({ name_en: data.business.name_en || '', name_ur: data.business.name_ur || '', phone: data.business.phone || '', address: data.business.address || '', default_invoice_margin: String(data.settings.default_invoice_margin ?? 12), default_shop_margin: String(data.settings.default_shop_margin ?? 12), default_due_days: String(data.settings.default_due_days ?? 5), round_to_five: Boolean(data.settings.round_to_five), language: lang })
  const [original, setOriginal] = useState(() => JSON.stringify(form))
  const [confirm, setConfirm] = useState(null)
  const [removeError, setRemoveError] = useState(null)
  const dirty = original !== JSON.stringify(form)
  const guard = useUnsaved(dirty)
  const update = key => value => setForm(old => ({ ...old, [key]: value }))
  const logout = async () => {
    await action.run(async () => {
      const result = await sync.syncNow()
      if (result.pending > 0 || waiting === undefined) setConfirm('waiting')
      else guard.leave(() => { void signOut() })
    }, false)
  }
  const time = sync.lastSyncedAt ? new Date(sync.lastSyncedAt).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' }) : ''
  return <div className="grid gap-5"><PageHeader title={t('admin.settings')} />
    <form className="grid gap-5" onSubmit={async event => {
      event.preventDefault()
      if (await action.run(async () => {
        await repo.saveBusiness({ name_en: form.name_en, name_ur: form.name_ur, phone: form.phone, address: form.address })
        await repo.saveSettings({ default_invoice_margin: form.default_invoice_margin, default_shop_margin: form.default_shop_margin, default_due_days: form.default_due_days, round_to_five: form.round_to_five })
      })) { setOriginal(JSON.stringify(form)); setLang(form.language) }
    }}>
      <div className="grid items-start gap-5 lg:grid-cols-2"><Panel title={t('admin.business')} padded><div className="grid gap-4">{['name_en', 'name_ur', 'phone', 'address'].map(field => <FormField key={field} field={field} value={form[field]} onChange={update(field)} error={action.error} dir={field === 'name_ur' ? 'rtl' : ['phone', 'name_en'].includes(field) ? 'ltr' : undefined} type={field === 'phone' ? 'tel' : undefined} />)}</div></Panel>
      <Panel title={t('admin.defaults')} padded><div className="grid gap-4">{['default_invoice_margin', 'default_shop_margin', 'default_due_days'].map(field => <FormField key={field} numeric field={field} value={form[field]} onChange={update(field)} error={action.error} />)}<Field label={t('admin.round_to_five')}><Switch checked={form.round_to_five} onCheckedChange={update('round_to_five')} /></Field><p aria-live="polite" className="text-sm text-muted">{t('admin.priceExample', { rate: formatRate(sellingRate(costPerBase({ pricePerUnit: 500, unit: 'daari' }), form.default_invoice_margin, { roundToFive: form.round_to_five })) })}</p><LanguageChoice value={form.language} onChange={update('language')} /></div></Panel></div>
      <ErrorText error={action.error} /><Button className="justify-self-start" variant="accent" type="submit" loading={action.busy}>{t('admin.saveSettings')}</Button>
    </form>
    <MyLogin />
    <Panel title={t('admin.sync')}><Row title={t(`admin.sync.${sync.state}`)} subtitle={sync.lastSyncedAt ? <>{formatDate(sync.lastSyncedAt.slice(0, 10), lang)} <Num>{time}</Num></> : t('admin.neverSynced')} end={<Button loading={action.busy || sync.state === 'syncing'} onClick={() => action.run(async () => { const result = await sync.syncNow(); if (['error', 'offline'].includes(result.state)) throw Object.assign(new Error(), { code: result.state === 'offline' ? 'sync_offline' : 'sync_failed' }) }, 'syncDone')}>{t('admin.syncNow')}</Button>} /><Row title={t('admin.rowsWaiting')} end={waiting === undefined ? <SkeletonRows count={1} /> : <Num>{waiting}</Num>} /></Panel>
    <Panel title={t('admin.unsentProblems')}>{errors === undefined ? <SkeletonRows /> : errors.length ? errors.map(row => <Row key={row.id} title={t('admin.syncProblem', { item: t(`admin.table.${row.table}`) === `admin.table.${row.table}` ? t('admin.savedEntry') : t(`admin.table.${row.table}`) })} subtitle={t(`admin.error.${row.code}`) === `admin.error.${row.code}` ? t('admin.error.refused') : t(`admin.error.${row.code}`)} end={<Button loading={action.busy} onClick={() => setRemoveError(row.id)}>{t('admin.removeFromList')}</Button>} />) : <p className="p-4 text-muted">{t('admin.noSyncProblems')}</p>}</Panel>
    <Button className="justify-self-start" disabled={action.busy} onClick={() => dirty ? setConfirm('unsaved') : logout()}>{t('admin.signOut')}</Button>
    <ConfirmDialog open={removeError !== null} onOpenChange={open => { if (!open) setRemoveError(null) }} title={t('admin.removeFromList')} description={t('admin.removeProblemText')} confirmLabel={t('admin.removeFromList')} loading={action.busy} onConfirm={async () => { if (await action.run(() => repo.dismissSyncError(removeError), 'removedFromList')) setRemoveError(null) }} />
    <ConfirmDialog open={Boolean(confirm)} onOpenChange={open => { if (!open) setConfirm(null) }} title={t(confirm === 'unsaved' ? 'admin.unsavedTitle' : 'admin.signOut')} description={t(confirm === 'unsaved' ? 'admin.unsavedText' : 'admin.signOutWaiting')} confirmLabel={t('admin.signOut')} danger={false} loading={action.busy} onConfirm={() => { if (confirm === 'unsaved') { setConfirm(null); void logout() } else guard.leave(() => { void signOut() }) }} />{guard.dialog}
  </div>
}
