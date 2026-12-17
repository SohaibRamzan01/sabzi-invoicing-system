import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useRepo } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { buildStatement } from '@/lib/ledger'
import { formatNumber } from '@/lib/format'
import { openWhatsApp } from '@/lib/share'
import { Button, ConfirmDialog, Money, Panel, Row, SkeletonRows } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { DateText, ErrorText, Filter, ListEmpty, Loading, Search, Status, matches, newest, useAction, useAdminData, useUnsaved } from './shared'
import SalesmanForm from './SalesmanForm'
import SalesmanLogin from './SalesmanLogin'
import PaymentSheet from './PaymentSheet'

export default function Salesmen() {
  const { t, name } = useI18n()
  const data = useAdminData()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const rows = data.salesmen.filter(row => !row.is_archived && matches(row, query))
  return <div className="grid gap-4"><PageHeader title={t('admin.salesmen')} actions={<Button variant="accent" onClick={() => setAdding(true)}>{t('admin.addSalesman')}</Button>} /><Search value={query} onChange={setQuery} /><Panel>{!data.ready ? <SkeletonRows /> : rows.length ? rows.map(row => <Row key={row.id} to={`/salesmen/${row.id}`} title={name(row)} subtitle={row.shop_name} end={<><Money value={data.ledgers.get(row.id)?.balance} />{data.ledgers.get(row.id)?.overdueAmount > 0 ? <Status value="overdue" /> : null}</>} />) : <div><ListEmpty title="noSalesmen" text="salesmenEmpty" to="/salesmen" action="salesmen" /><div className="px-4 pb-4"><Button onClick={() => setAdding(true)}>{t('admin.addSalesman')}</Button></div></div>}</Panel>
    {adding ? <SalesmanForm sheet onCancel={() => setAdding(false)} onSaved={row => { setAdding(false); navigate(`/salesmen/${row.id}?tab=details`) }} /> : null}
  </div>
}

export function SalesmanDetail() {
  const { id } = useParams()
  const { t, name } = useI18n()
  const data = useAdminData()
  const repo = useRepo()
  const action = useAction()
  const [params] = useSearchParams()
  // A new salesman opens on details, where the login is created.
  const [tab, setTab] = useState(params.get('tab') === 'details' ? 'details' : 'statement')
  const [payment, setPayment] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [detailsDirty, setDetailsDirty] = useState(false)
  const [loginDirty, setLoginDirty] = useState(false)
  const guard = useUnsaved(detailsDirty || loginDirty)
  if (!data.ready) return <Loading />
  const salesman = data.salesmen.find(row => row.id === id)
  if (!salesman) return <ListEmpty title="notFound" text="salesmanMissing" to="/salesmen" action="salesmen" />
  const ledger = data.ledgers.get(id)
  const invoices = data.invoices.filter(row => row.salesman_id === id)
  const payments = data.payments.filter(row => row.salesman_id === id)
  const statement = buildStatement({ openingBalance: salesman.opening_balance, invoices, payments }).reverse()
  const orders = data.orders.filter(row => row.salesman_id === id).sort(newest)
  return <div className="grid gap-5">
    <PageHeader title={name(salesman)} back="/salesmen" />
    <Panel><Row title={t('admin.currentBalance')} end={<Money value={ledger.balance} className="text-3xl font-bold" />} /><Row title={t('admin.nextDue')} end={ledger.nextDueDate ? <DateText value={ledger.nextDueDate} /> : t('admin.noDueDate')} /></Panel>
    <div className="flex flex-wrap gap-2"><Button asChild variant="accent"><Link to={`/invoices/new?salesman=${id}`}>{t('admin.newInvoice')}</Link></Button><Button onClick={() => setPayment(true)}>{t('admin.paymentReceived')}</Button>{salesman.phone ? <Button onClick={() => openWhatsApp(salesman.phone, t('admin.balanceMessage', { name: name(salesman), balance: formatNumber(ledger.balance) }))}>{t('admin.whatsapp')}</Button> : null}</div>
    <Filter value={tab} onChange={value => guard.request(() => setTab(value))} values={['statement', 'orders', 'details']} />
    {tab === 'statement' ? <Panel>{statement.map((row, index) => <div key={`${row.type}-${row.id || index}`} className="flex flex-wrap items-center gap-2 pe-3"><Row className="min-w-0 flex-1" to={row.type === 'invoice' ? `/invoices/${row.id}` : row.type === 'payment' && payments.find(item => item.id === row.id)?.invoice_id ? `/invoices/${payments.find(item => item.id === row.id).invoice_id}` : undefined} title={row.type === 'invoice' ? row.ref : t(row.type === 'opening' ? 'admin.opening_balance' : 'admin.paymentReceived')} subtitle={row.date ? <DateText value={row.date} /> : null} end={<><Money value={row.debit || -row.credit} /><span className="text-sm text-muted">{t('admin.runningBalance')} <Money value={row.balance} /></span></>} />{row.type === 'payment' && !payments.find(item => item.id === row.id)?.invoice_id ? <Button variant="dangerGhost" onClick={() => setDeleting(row.id)}>{t('admin.delete')}</Button> : null}</div>)}</Panel> : tab === 'orders' ? <Panel>{orders.length ? orders.map(row => <Row key={row.id} to={`/orders/${row.id}`} title={<DateText value={row.order_date} />} end={<Status value={row.status} />} />) : <ListEmpty title="noOrders" text="ordersEmpty" to="/orders" action="orders" />}</Panel> : <div className="grid items-start gap-6 lg:grid-cols-2"><SalesmanLogin salesman={salesman} onDirtyChange={setLoginDirty} /><Panel title={t('admin.details')} padded><SalesmanForm key={salesman.id} initial={salesman} onSaved={() => {}} onDirtyChange={setDetailsDirty} /></Panel></div>}
    <ErrorText error={action.error} />{guard.dialog}
    {payment ? <PaymentSheet data={data} salesmanId={id} onClose={() => setPayment(false)} /> : null}
    <ConfirmDialog open={Boolean(deleting)} onOpenChange={open => { if (!open) setDeleting(null) }} title={t('admin.deletePayment')} description={t('admin.deletePaymentText')} confirmLabel={t('admin.delete')} loading={action.busy} onConfirm={async () => { if (await action.run(() => repo.deletePayment(deleting), 'deleted')) setDeleting(null) }} />
  </div>
}
