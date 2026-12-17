import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { useRepo } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { todayString } from '@/lib/dates'
import { buildRateList, toPublicRateRows } from '@/lib/pricing'
import { unitLabel } from '@/lib/units'
import { formatDate, formatRate } from '@/lib/format'
import { printElement, saveImage, shareImage } from '@/lib/share'
import { rateListMessage } from '@/lib/messages'
import { Badge, Button, ConfirmDialog, Field, Num, Panel, Row, Sheet, SkeletonRows, Switch } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { FitWidth } from '@/components/print/FitWidth'
import { RateSheet } from '@/components/print/RateSheet'
import { ErrorText, FormField, LanguageChoice, ListEmpty, useAction, useAdminData, useUnsaved } from './shared'

export default function Rates() {
  const { t, name, lang } = useI18n()
  const data = useAdminData()
  const [date, setDate] = useState(todayString)
  const [editing, setEditing] = useState(null)
  const rows = buildRateList({ ...data, date }).sort((a, b) => Number(a.hidden) - Number(b.hidden))
  return <div className="grid gap-4">
    <PageHeader title={t('admin.rates')} actions={<Button asChild variant="accent"><Link to={`/rates/print?date=${date}`}>{t('admin.previewPrint')}</Link></Button>} />
    <FormField field="date" type="date" value={date} onChange={setDate} />
    {data.ready && !data.purchases.some(row => row.purchase_date === date) ? <p className="text-warn">{t('admin.noPurchasesDay')}</p> : null}
    <Panel>{!data.ready ? <SkeletonRows /> : rows.length ? rows.map(row => <Row key={row.vegetableId} onClick={() => setEditing(row)} className={row.hidden ? 'text-muted' : ''} title={name(row)} subtitle={<><span className="block">{t('admin.cost')}: <Num>Rs. {formatRate(row.costPerBase)}</Num> · <Num>{formatRate(row.marginPercent)}%</Num></span>{row.isStale ? <span className="text-warn">{t('admin.priceFrom', { date: formatDate(row.sourceDate, lang) })}</span> : null}</>} end={<><span><Num className="font-bold">Rs. {formatRate(row.rate)}</Num> <span className="text-sm text-muted">/ {unitLabel(row.baseUnit, lang)}</span></span>{row.isOverridden ? <Badge>{t('admin.overridden')}</Badge> : null}{row.hidden ? <Badge>{t('admin.hidden')}</Badge> : null}</>} />) : <ListEmpty title="noRates" text="ratesEmpty" to="/mandi?add=1" action="addPurchase" />}</Panel>
    {editing ? <RateEditor key={editing.vegetableId} row={editing} date={date} onClose={() => setEditing(null)} /> : null}
  </div>
}

function RateEditor({ row, date, onClose }) {
  const { t, name } = useI18n()
  const repo = useRepo()
  const action = useAction()
  const [rate, setRate] = useState(String(row.rate))
  const [hidden, setHidden] = useState(row.hidden)
  const [discard, setDiscard] = useState(false)
  const dirty = rate !== String(row.rate) || hidden !== row.hidden
  const guard = useUnsaved(dirty)
  return <Sheet open title={name(row)} onOpenChange={open => { if (!open && !action.busy) { if (dirty) setDiscard(true); else onClose() } }}>
    <form className="grid gap-4" onSubmit={async event => {
      event.preventDefault()
      if (rate === '' || !Number.isFinite(Number(rate)) || Number(rate) < 0) return action.setError({ field: 'rate', message: t('admin.error.invalid_number') })
      if (await action.run(() => repo.saveRateOverride({ date, vegetableId: row.vegetableId, rate: row.isOverridden || rate !== String(row.rate) ? rate : null, hidden }))) guard.leave(onClose)
    }}>
      <FormField numeric field="rate" value={rate} onChange={setRate} error={action.error} autoFocus />
      <Field label={t('admin.hideRow')}><Switch checked={hidden} onCheckedChange={setHidden} /></Field>
      <ErrorText error={action.error} />
      <Button variant="brand" type="submit" loading={action.busy}>{t('admin.save')}</Button>
      {row.isOverridden ? <Button loading={action.busy} onClick={async () => { if (await action.run(() => repo.clearRateOverride({ date, vegetableId: row.vegetableId }))) guard.leave(onClose) }}>{t('admin.resetRate')}</Button> : null}
      <ConfirmDialog open={discard} onOpenChange={setDiscard} title={t('admin.unsavedTitle')} description={t('admin.unsavedText')} confirmLabel={t('admin.leave')} danger={false} onConfirm={() => guard.leave(onClose)} />
    </form>{guard.dialog}
  </Sheet>
}

export function RatesPrint() {
  const { t, lang } = useI18n()
  const data = useAdminData()
  const action = useAction()
  const [params] = useSearchParams()
  const [printLang, setPrintLang] = useState(lang)
  const date = params.get('date') || todayString()
  const rows = toPublicRateRows(buildRateList({ ...data, date }))
  const fileName = `rates-${date}`
  const share = async () => {
    const result = await action.run(() => shareImage('admin-rate-sheet', fileName, rateListMessage({ rows, business: data.business, date, lang: printLang })), false)
    if (result && result !== 'cancelled') toast.success(t(result === 'downloaded' ? 'admin.shareDownloaded' : 'admin.imageShared'))
  }
  return <div className="grid gap-4"><PageHeader title={t('admin.previewPrint')} back="/rates" /><LanguageChoice value={printLang} onChange={setPrintLang} />
    {!data.ready ? <SkeletonRows /> : !rows.length ? <ListEmpty title="noRates" text="ratesEmpty" to="/mandi?add=1" action="addPurchase" /> : <>
      {!data.purchases.some(row => row.purchase_date === date) ? <p className="text-warn">{t('admin.noPurchasesDay')}</p> : null}
      <div className="flex flex-wrap gap-2"><Button variant="accent" loading={action.busy} onClick={() => action.run(() => printElement('admin-rate-sheet', fileName), false)}>{t('admin.print')}</Button><Button loading={action.busy} onClick={share}>{t('admin.shareImage')}</Button><Button loading={action.busy} onClick={() => action.run(() => saveImage('admin-rate-sheet', fileName), 'imageSaved')}>{t('admin.saveImage')}</Button></div>
      <FitWidth width={718}><RateSheet id="admin-rate-sheet" rows={rows} business={data.business} date={date} lang={printLang} /></FitWidth>
    </>}<ErrorText error={action.error} />
  </div>
}
