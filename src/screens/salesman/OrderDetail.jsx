import { useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { toast } from 'sonner'
import { Badge, Button, ConfirmDialog, Num, Panel, Row, SkeletonRows } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { useRepo, useRows } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { formatDate, formatQuantity } from '@/lib/format'
import { unitLabel } from '@/lib/units'
import { orderMessage } from '@/lib/messages'
import { openWhatsApp } from '@/lib/share'
import { errorText } from '@/screens/shared/errors'
import { useSalesmanData } from './useSalesmanData'
import { NoRows } from './pieces'

export default function OrderDetail() {
  const { id } = useParams()
  const { state } = useLocation()
  const { t, lang, name } = useI18n()
  const { salesman, orders, loading } = useSalesmanData()
  const allItems = useRows('order_items')
  const business = useRows('business')
  const repo = useRepo()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  if (loading || !allItems || !business) return <SkeletonRows />
  const order = orders.find(row => row.id === id)
  if (!order) return <NoRows kind="missing" />
  const items = allItems.filter(row => row.order_id === id).sort((a, b) => a.sort_order - b.sort_order)
  const phone = business.find(row => row.id === 'main')?.phone
  const cancel = async () => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      await repo.cancelOwnOrder(id)
      setConfirm(false)
      toast.success(t('salesman.orderCancelled'))
    } catch (error) { toast.error(errorText(error, t)) }
    finally {
      lock.current = false
      setBusy(false)
    }
  }
  return <div className="grid gap-5">
    <PageHeader title={t('salesman.orderOn', { date: formatDate(order.order_date, lang) })} back="/orders" />
    {state?.saved ? <p role="status" className="rounded-md bg-success-soft p-4 text-success">{t(state.offline ? 'salesman.savedOffline' : 'salesman.orderSaved')}</p> : null}
    <div className="flex flex-wrap items-center gap-3">
      <Badge tone={order.status === 'accepted' ? 'brand' : 'neutral'}>{t(`salesman.status.${order.status}`)}</Badge>
      <p className="text-sm text-muted">{t(`salesman.statusHelp.${order.status}`)}</p>
    </div>
    <Panel title={t('salesman.yourOrder')}>
      {items.map(item => <Row key={item.id} title={name(item)} end={<span><Num>{formatQuantity(item.quantity)}</Num> {unitLabel(item.unit, lang)}</span>} />)}
    </Panel>
    {order.note ? <p className="break-words">{order.note}</p> : null}
    <div className="flex flex-wrap gap-3">
      {order.status === 'sent' ? <>
        <Button asChild><Link to={`/order/${id}/edit`}>{t('common.edit')}</Link></Button>
        <Button variant="dangerGhost" onClick={() => setConfirm(true)}>{t('salesman.cancelOrder')}</Button>
      </> : null}
      {order.invoice_id ? <Button variant="brand" asChild><Link to={`/invoices/${order.invoice_id}`}>{t('salesman.viewInvoice')}</Link></Button> : null}
      {order.status !== 'cancelled' ? <Button variant="brand" disabled={!phone} onClick={() => openWhatsApp(phone, orderMessage({ items, salesman, lang }))}>{t('salesman.whatsapp')}</Button> : null}
    </div>
    {!phone && order.status !== 'cancelled' ? <p className="text-sm text-muted">{t('salesman.noPhone')}</p> : null}
    <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={t('salesman.cancelOrder')} description={t('salesman.cancelHelp')} confirmLabel={t('salesman.cancelOrder')} loading={busy} onConfirm={cancel} />
  </div>
}
