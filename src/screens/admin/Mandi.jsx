import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useRepo } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { todayString } from '@/lib/dates'
import { buildBuyingList } from '@/lib/buyingList'
import { getPriceStats } from '@/lib/priceStats'
import { computeLine } from '@/lib/pricing'
import { getUnitSpec, unitLabel } from '@/lib/units'
import { formatQuantity, formatRate } from '@/lib/format'
import { Button, ConfirmDialog, Money, Num, Panel, Row, SkeletonRows } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { ErrorText, Filter, ListEmpty, Search, matches, newest, useAction, useAdminData } from './shared'
import PurchaseSheet from './PurchaseSheet'

const spent = row => computeLine({ quantity: row.quantity, unit: row.unit, kgPerUnit: row.kg_per_unit, pricePerUnit: row.price_per_unit, marginPercent: 0 }).costTotal

export default function Mandi() {
  const { t, name, lang } = useI18n()
  const data = useAdminData()
  const repo = useRepo()
  const action = useAction()
  const [params] = useSearchParams()
  const [tab, setTab] = useState('toBuy')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(() => params.has('add') ? {} : null)
  const [revision, setRevision] = useState(0)
  const [deleting, setDeleting] = useState(null)
  const today = todayString()
  const buying = buildBuyingList({ ...data, date: today }).filter(row => row.remaining > 0)
  const purchases = data.purchases.filter(row => row.purchase_date === today).sort(newest)
  const priced = new Set(data.purchases.map(row => row.vegetable_id))
  const open = row => { setRevision(old => old + 1); setEditing(row) }
  const next = id => {
    const index = buying.findIndex(row => row.vegetableId === id)
    const row = buying.slice(index + 1).find(item => item.vegetableId !== id) || buying.find(item => item.vegetableId !== id)
    if (row) open(row)
    else setEditing(null)
  }
  const conversion = row => row.baseUnit === 'kg' && row.remaining >= 40 ? t('admin.mannConversion', { mann: formatQuantity(Math.floor(row.remaining / 40)), kg: formatQuantity(row.remaining % 40) }) : ''
  return <div className="grid gap-4">
    <PageHeader title={t('admin.mandi')} actions={!editing ? <Button variant="accent" onClick={() => open({})}>{t('admin.addPurchase')}</Button> : null} />
    <Filter value={tab} onChange={setTab} values={['toBuy', 'prices', 'boughtToday']} />
    <Search value={query} onChange={setQuery} label="searchSabzi" />
    {tab === 'boughtToday' ? <p className="flex flex-wrap justify-between gap-2 text-lg font-semibold">{t('admin.totalSpent')} <Money value={purchases.reduce((total, row) => total + spent(row), 0)} /></p> : null}
    <Panel>
      {!data.ready ? <SkeletonRows /> : tab === 'toBuy' ? buying.filter(row => matches(row, query)).length ? buying.filter(row => matches(row, query)).map(row => <Row key={row.key} onClick={() => open(row)} title={name(row)} subtitle={<>{conversion(row)}<span className="block">{t('admin.bought')}: <Num>{formatQuantity(row.boughtQuantity)}</Num> {unitLabel(row.baseUnit, lang)} · {t('admin.orderCount', { count: row.orderCount })}</span></>} end={<span className="text-xl font-bold"><Num>{formatQuantity(row.remaining)}</Num> {unitLabel(row.baseUnit, lang)}</span>} />) : <ListEmpty title="nothingToBuy" text="buyingEmpty" to="/orders" action="orders" /> : tab === 'prices' ? data.vegetables.filter(row => row.is_active && matches(row, query)).sort((a, b) => Number(priced.has(b.id)) - Number(priced.has(a.id)) || a.sort_order - b.sort_order).map(row => {
        const baseUnit = getUnitSpec(row.default_unit).baseUnit
        const stats = getPriceStats({ purchases: data.purchases, vegetableId: row.id, baseUnit, today })
        return <Row key={row.id} onClick={() => open({ vegetableId: row.id })} title={name(row)} subtitle={stats.average == null ? null : <>{t('admin.average')}: <Num>Rs. {formatRate(stats.average)}</Num> / {unitLabel(baseUnit, lang)}</>} end={stats.todayCost != null || stats.last ? <span><Num className="font-bold">Rs. {formatRate(stats.todayCost ?? stats.last.cost)}</Num> <span className="text-sm text-muted">/ {unitLabel(baseUnit, lang)}</span></span> : t('admin.noPrice')} />
      }) : purchases.filter(row => matches(data.vegetables.find(veg => veg.id === row.vegetable_id) || {}, query)).length ? purchases.filter(row => matches(data.vegetables.find(veg => veg.id === row.vegetable_id) || {}, query)).map(row => <div key={row.id} className="flex items-center gap-1 pe-2"><Row onClick={() => open(row)} title={name(data.vegetables.find(veg => veg.id === row.vegetable_id))} subtitle={<><Num>{formatQuantity(row.quantity)}</Num> {unitLabel(row.unit, lang)}</>} end={<Money value={spent(row)} />} /><Button variant="dangerGhost" onClick={() => setDeleting(row.id)}>{t('admin.delete')}</Button></div>) : <ListEmpty title="noPurchases" text="purchasesEmpty" to="/mandi?add=1" action="addPurchase" />}
      {data.ready && tab === 'prices' && !data.vegetables.some(row => row.is_active && matches(row, query)) ? <ListEmpty title="noSabzi" text="sabziEmpty" to="/sabzi" action="addSabzi" /> : null}
    </Panel>
    <ErrorText error={action.error} />
    {editing && data.ready ? <PurchaseSheet key={revision} data={data} initial={editing} onClose={() => setEditing(null)} onNext={next} /> : null}
    <ConfirmDialog open={Boolean(deleting)} onOpenChange={open => { if (!open) setDeleting(null) }} title={t('admin.deletePurchase')} description={t('admin.deletePurchaseText')} confirmLabel={t('admin.delete')} loading={action.busy} onConfirm={async () => { if (await action.run(() => repo.deletePurchase(deleting), 'deleted')) setDeleting(null) }} />
  </div>
}
