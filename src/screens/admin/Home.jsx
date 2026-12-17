import { useState } from 'react'
import { Link } from 'react-router'
import { useI18n } from '@/i18n'
import { todayString } from '@/lib/dates'
import { buildBuyingList } from '@/lib/buyingList'
import { buildRateList, computeInvoiceTotals } from '@/lib/pricing'
import { Button, Money, Num, Panel, Row } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import PaymentSheet from './PaymentSheet'
import { DateText, DueBadge, ListEmpty, Loading, Profit, Status, newest, sum, useAdminData } from './shared'
import { hasLegacyData } from './importLegacy'

export default function Home() {
  const { t, name } = useI18n()
  const data = useAdminData()
  const [payment, setPayment] = useState(false)
  const [oldRecords] = useState(() => hasLegacyData(localStorage))
  if (!data.ready) return <Loading />
  const today = todayString()
  const sent = data.invoices.filter(row => row.status === 'sent' && row.invoice_date === today)
  const totals = computeInvoiceTotals(sent.map(invoice => ({ line_total: invoice.items_total, cost_total: sum(data.invoiceCosts.filter(row => row.invoice_id === invoice.id), 'cost_total') })))
  const waiting = data.orders.filter(row => row.status === 'sent').sort(newest)
  const buying = buildBuyingList({ ...data, date: today }).filter(row => row.remaining > 0)
  const rates = buildRateList({ ...data, date: today })
  const allocations = new Map([...data.ledgers.values()].flatMap(ledger => ledger.invoices).map(row => [row.id, row]))
  const overdue = sum([...data.ledgers.values()], 'overdueAmount')
  const due = data.invoices.filter(row => ['today', 'overdue'].includes(allocations.get(row.id)?.due.state)).sort((a, b) => a.due_date.localeCompare(b.due_date))
  return <div className="grid gap-5">
    <PageHeader title={t('admin.home')} />
    <Panel>
      <Row title={t('admin.todaySales')} end={<Money value={totals.itemsTotal} className="text-3xl font-bold" />} />
      <div className="px-4 py-2"><Profit value={<Money value={totals.profit} />} /></div>
      <Row title={t('admin.totalOwed')} end={<Money value={[...data.ledgers.values()].reduce((total, ledger) => total + Math.max(0, ledger.balance), 0)} />} />
      <Row title={t('admin.overdue')} end={<Money className={overdue > 0 ? 'text-danger' : ''} value={overdue} />} />
    </Panel>
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="accent"><Link to="/invoices/new">{t('admin.newInvoice')}</Link></Button>
      <Button onClick={() => setPayment(true)}>{t('admin.paymentReceived')}</Button>
      <Button asChild><Link to="/mandi?add=1">{t('admin.addPurchase')}</Link></Button>
    </div>
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Panel title={t('admin.waitingOrders')} action={<Button asChild variant="ghost"><Link to="/orders">{t('admin.viewAll')}</Link></Button>}>
        {waiting.length ? waiting.slice(0, 5).map(order => <Row key={order.id} to={`/orders/${order.id}`} title={name(data.salesmen.find(row => row.id === order.salesman_id))} subtitle={<DateText value={order.order_date} />} end={<Status value={order.status} />} />) : <ListEmpty title="noOrders" text="ordersEmpty" to="/salesmen" action="salesmen" />}
      </Panel>
      <Panel title={t('admin.dueInvoices')}>
        {due.length ? due.map(invoice => <Row key={invoice.id} to={`/invoices/${invoice.id}`} title={name(data.salesmen.find(row => row.id === invoice.salesman_id))} subtitle={<DateText value={invoice.due_date} />} end={<><Money value={allocations.get(invoice.id).outstanding} /><DueBadge allocation={allocations.get(invoice.id)} /></>} />) : <ListEmpty title="noDue" text="dueEmpty" to="/invoices" action="invoices" />}
      </Panel>
    </div>
    <Panel title={t('admin.todayProgress')}>
      <Row to="/mandi" title={t('admin.stillToBuy')} end={<Num>{buying.length}</Num>} />
      <Row to="/rates" title={t('admin.rates')} subtitle={t(rates.length && rates.every(row => !row.isStale) ? 'admin.ratesReady' : 'admin.ratesNeedPrices')} />
      {oldRecords ? <Row to="/import" title={t('admin.import')} subtitle={t('admin.oldDataFound')} /> : null}
    </Panel>
    {payment ? <PaymentSheet data={data} onClose={() => setPayment(false)} /> : null}
  </div>
}
