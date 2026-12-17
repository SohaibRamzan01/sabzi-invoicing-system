import { useI18n } from '@/i18n'
import { getPriceStats } from '@/lib/priceStats'
import { getUnitSpec, unitLabel } from '@/lib/units'
import { formatDate, formatRate } from '@/lib/format'
import { Num } from '@/components/ui'

export default function PriceHistory({ purchases, vegetableId, unit, kgPerUnit, date }) {
  const { t, lang } = useI18n()
  const spec = getUnitSpec(unit, kgPerUnit)
  const stats = getPriceStats({ purchases, vegetableId, baseUnit: spec.baseUnit, today: date })
  const latest = purchases.filter(row => row.vegetable_id === vegetableId && row.purchase_date <= date && row.base_unit === spec.baseUnit).sort((a, b) => b.purchase_date.localeCompare(a.purchase_date) || String(b.created_at).localeCompare(String(a.created_at)))[0]
  const values = [
    ['lastPrice', latest?.cost_per_base ?? stats.last?.cost, latest?.purchase_date ?? stats.last?.date],
    ['average', stats.average], ['lowest', stats.min], ['highest', stats.max],
  ]
  const points = stats.points
  const low = Math.min(...points.map(point => point.cost))
  const high = Math.max(...points.map(point => point.cost))
  const chart = points.map((point, index) => `${8 + index * 284 / Math.max(1, points.length - 1)},${72 - (point.cost - low) * 60 / (high - low || 1)}`).join(' ')
  if (!latest && !stats.daysWithData) return <p className="text-sm text-muted">{t('admin.historyStarts')}</p>
  return <div className="grid gap-2 text-sm">
    {values.map(([label, cost, sourceDate]) => <div key={label} className="flex flex-wrap justify-between gap-x-3"><span>{t(`admin.${label}`)} {sourceDate ? formatDate(sourceDate, lang) : ''}</span><span>{cost != null ? <><Num>Rs. {formatRate(cost)}</Num> / {unitLabel(spec.baseUnit, lang)}{spec.perUnit ? <> = <Num>Rs. {formatRate(cost * spec.perUnit)}</Num> / {unitLabel(unit, lang)}</> : null}</> : t('admin.noPrice')}</span></div>)}
    {points.length >= 4 ? <figure>
      <svg viewBox="0 0 300 84" preserveAspectRatio="none" role="img" aria-label={t('admin.priceChart')} className="h-12 w-full text-brand" dir="ltr"><polyline points={chart} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
      <figcaption className="text-xs text-muted"><span aria-hidden dir="ltr" className="flex justify-between"><span>{formatDate(points[0].date, lang)}</span><span>{formatDate(points.at(-1).date, lang)}</span></span><span className="sr-only">{points.map(point => `${formatDate(point.date, lang)}: ${formatRate(point.cost)}`).join(' · ')}</span></figcaption>
    </figure> : null}
  </div>
}
