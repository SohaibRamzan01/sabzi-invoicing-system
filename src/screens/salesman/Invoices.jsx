import { Panel, SkeletonRows } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { useI18n } from '@/i18n'
import { useSalesmanData } from './useSalesmanData'
import { InvoiceRow, NoRows } from './pieces'

export default function Invoices() {
  const { t } = useI18n()
  const { invoices, ledger, loading } = useSalesmanData()
  return <>
    <PageHeader title={t('nav.invoices')} />
    <Panel>{loading ? <SkeletonRows /> : invoices.length ? [...invoices].sort((a, b) => b.invoice_date.localeCompare(a.invoice_date) || String(b.created_at).localeCompare(String(a.created_at))).map(invoice => <InvoiceRow key={invoice.id} invoice={invoice} ledger={ledger} />) : <NoRows kind="invoices" />}</Panel>
  </>
}
