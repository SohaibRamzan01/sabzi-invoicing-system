import { Link } from 'react-router'
import { Button, Panel, SkeletonRows } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { useI18n } from '@/i18n'
import { useSalesmanData } from './useSalesmanData'
import { Balance, InvoiceRow, NewOrderButton, NoRows, OrderRow } from './pieces'

export default function Home() {
  const { t, name } = useI18n()
  const { salesman, invoices, orders, ledger, loading } = useSalesmanData()
  if (loading) return <SkeletonRows />
  const latest = [...invoices].sort((a, b) => b.invoice_date.localeCompare(a.invoice_date) || String(b.created_at).localeCompare(String(a.created_at)))[0]
  const open = orders.filter(row => ['sent', 'accepted'].includes(row.status)).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  return <div className="grid gap-6">
    <PageHeader title={name(salesman) || t('nav.home')} actions={<NewOrderButton />} />
    <Balance ledger={ledger} />
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel title={t('salesman.latestInvoice')}>{latest ? <InvoiceRow invoice={latest} ledger={ledger} /> : <NoRows kind="invoices" action={null} />}</Panel>
      <Panel title={t('salesman.openOrders')} action={<Button variant="ghost" asChild><Link to="/orders">{t('salesman.allOrders')}</Link></Button>}>
        {open.length ? open.map(order => <OrderRow key={order.id} order={order} />) : <NoRows kind="orders" action={null} />}
      </Panel>
    </div>
  </div>
}
