import { useState } from 'react'
import { useRepo } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { Button, Money, Num, Panel, Row } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { DateText, ErrorText, ListEmpty, useAction } from './shared'
import { convertLegacy, hasLegacyData } from './importLegacy'

export default function Import() {
  const { t, name } = useI18n()
  const repo = useRepo()
  const action = useAction()
  const [preview] = useState(() => convertLegacy(localStorage))
  const [done, setDone] = useState(() => localStorage.getItem('sabzi_import_done') === 'true')
  const [available] = useState(() => hasLegacyData(localStorage))
  return <div className="grid gap-5"><PageHeader title={t('admin.import')} back="/" />
    {done ? <p role="status" className="text-success">{t('admin.importDone')}</p> : !available ? <ListEmpty title="noOldData" text="noOldDataText" to="/" action="home" /> : <>
      <p>{t('admin.importExplanation')}</p><p>{t('admin.importBalanceExplanation')}</p>
      <Panel title={t('admin.importPreview')}><Row title={t('admin.salesmen')} end={<Num>{preview.tables.salesmen.length}</Num>} /><Row title={t('admin.invoices')} end={<Num>{preview.tables.invoices.length}</Num>} /><Row title={t('admin.sabzi')} end={<Num>{preview.tables.vegetables.length}</Num>} /></Panel>
      <Panel title={t('admin.checkBalances')}>{preview.balances.length ? preview.balances.map(row => <Row key={row.id} title={name(row)} subtitle={row.latestDate ? <DateText value={row.latestDate} /> : t('admin.noOldBills')} end={<Money value={row.balance} />} />) : <p className="p-4 text-muted">{t('admin.noOldBills')}</p>}</Panel>
      {preview.issues.length ? <Panel title={t('admin.importProblems')}>{preview.issues.map((issue, index) => <Row key={index} title={t(`admin.importIssue.${issue.code}`)} />)}</Panel> : null}
      <Button className="justify-self-start" variant="accent" loading={action.busy} disabled={!Object.values(preview.tables).some(rows => rows.length)} onClick={async () => {
        if (await action.run(() => repo.importLegacy(preview), 'importDone')) { localStorage.setItem('sabzi_import_done', 'true'); setDone(true) }
      }}>{t('admin.importNow')}</Button><p className="text-sm text-muted">{t('admin.importKeepsOld')}</p>
    </>}<ErrorText error={action.error} />
  </div>
}
