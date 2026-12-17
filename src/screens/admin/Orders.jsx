import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useRepo } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { formatQuantity } from '@/lib/format'
import { unitLabel } from '@/lib/units'
import { openWhatsApp } from '@/lib/share'
import { orderMessage } from '@/lib/messages'
import { Button, ConfirmDialog, Num, Panel, Row, SkeletonRows } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { DateText, ErrorText, Filter, ListEmpty, Loading, Status, newest, useAction, useAdminData } from './shared'

export default function Orders() {
  const { t, name } = useI18n()
  const data = useAdminData()
  const [filter, setFilter] = useState('new')
  const rows = data.orders.filter(row => filter === 'all' || row.status === (filter === 'new' ? 'sent' : filter)).sort(newest)
  return <div className="grid gap-4"><PageHeader title={t('admin.orders')} /><Filter value={filter} onChange={setFilter} values={['new', 'accepted', 'billed', 'all']} /><Panel>{!data.ready ? <SkeletonRows /> : rows.length ? rows.map(order => <Row key={order.id} to={`/orders/${order.id}`} title={name(data.salesmen.find(row => row.id === order.salesman_id))} subtitle={<><Num>{data.orderItems.filter(row => row.order_id === order.id).length}</Num> {t('admin.items')} · <DateText value={order.order_date} /> {order.created_at ? <Num>{new Date(order.created_at).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}</Num> : null}</>} end={<Status value={order.status} />} />) : <ListEmpty title="noOrders" text="ordersEmpty" to="/salesmen" action="salesmen" />}</Panel></div>
}

export function OrderDetail() {
  const { id } = useParams()
  const { t, name, lang } = useI18n()
  const navigate = useNavigate()
  const data = useAdminData()
  const repo = useRepo()
  const action = useAction()
  const [cancel, setCancel] = useState(false)
  if (!data.ready) return <Loading />
  const order = data.orders.find(row => row.id === id)
  if (!order) return <ListEmpty title="notFound" text="orderMissing" to="/orders" action="orders" />
  const salesman = data.salesmen.find(row => row.id === order.salesman_id)
  const items = data.orderItems.filter(row => row.order_id === id).sort((a, b) => a.sort_order - b.sort_order)
  const makeInvoice = async () => {
    if (order.status === 'sent' && !await action.run(() => repo.acceptOrder(id), false)) return
    navigate(`/invoices/new?salesman=${encodeURIComponent(order.salesman_id)}&order=${encodeURIComponent(id)}`)
  }
  return <div className="grid gap-4">
    <PageHeader title={name(salesman)} back="/orders" /><div className="flex flex-wrap items-center gap-3"><Status value={order.status} /><DateText value={order.order_date} /></div>
    <Panel title={t('admin.items')}>{items.map(item => <Row key={item.id} title={name(item)} end={<span><Num>{formatQuantity(item.quantity)}</Num> {unitLabel(item.unit, lang)}</span>} />)}</Panel>
    {order.note ? <p className="whitespace-pre-wrap break-words">{order.note}</p> : null}
    <div className="flex flex-wrap gap-2">
      {salesman?.phone ? <Button onClick={() => openWhatsApp(salesman.phone, orderMessage({ items, salesman, lang }))}>{t('admin.whatsapp')}</Button> : null}
      {order.status === 'sent' ? <Button variant="accent" loading={action.busy} onClick={() => action.run(() => repo.acceptOrder(id), 'orderAccepted')}>{t('admin.accept')}</Button> : null}
      {['sent', 'accepted'].includes(order.status) ? <><Button variant={order.status === 'accepted' ? 'accent' : 'outline'} loading={action.busy} onClick={makeInvoice}>{t('admin.makeInvoice')}</Button><Button variant="dangerGhost" disabled={action.busy} onClick={() => setCancel(true)}>{t('admin.cancelOrder')}</Button></> : null}
      {order.invoice_id ? <Button asChild variant="accent"><Link to={`/invoices/${order.invoice_id}`}>{t('admin.viewInvoice')}</Link></Button> : null}
    </div>
    <ErrorText error={action.error} />
    <ConfirmDialog open={cancel} onOpenChange={setCancel} title={t('admin.cancelOrder')} description={t('admin.cancelOrderText')} confirmLabel={t('admin.cancelOrder')} loading={action.busy} onConfirm={async () => { if (await action.run(() => repo.cancelOrder(id), 'orderCancelled')) setCancel(false) }} />
  </div>
}
