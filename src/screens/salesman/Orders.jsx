import { Panel, SkeletonRows } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { useI18n } from '@/i18n'
import { useSalesmanData } from './useSalesmanData'
import { NewOrderButton, NoRows, OrderRow } from './pieces'

export default function Orders() {
  const { t } = useI18n()
  const { orders, loading } = useSalesmanData()
  return <>
    <PageHeader title={t('nav.orders')} back="/" actions={<NewOrderButton />} />
    <Panel>{loading ? <SkeletonRows /> : orders.length ? [...orders].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map(order => <OrderRow key={order.id} order={order} />) : <NoRows kind="orders" />}</Panel>
  </>
}
