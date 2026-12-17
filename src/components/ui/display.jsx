import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/format'

const tones = {
  neutral: 'bg-sunken text-ink',
  brand: 'bg-brand-soft text-brand',
  success: 'bg-success-soft text-success',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
}

export function Badge({ tone = 'neutral', className, children }) {
  return <span className={cn('inline-flex min-h-6 shrink-0 items-center gap-1 rounded-sm px-2 text-xs font-semibold whitespace-nowrap', tones[tone], className)}>{children}</span>
}

export function Num({ children, className }) {
  return <span className={cn('num', className)}>{children}</span>
}

/** Rupee amount. Always Latin digits, always left-to-right inside Urdu text. */
export function Money({ value, className }) {
  const n = Math.round(Number(value) || 0)
  return <span className={cn('num whitespace-nowrap', className)}>{n < 0 ? '−' : ''}Rs. {formatNumber(Math.abs(n))}</span>
}

/** A titled group of rows. The panel is the only surface level: never nest panels. */
export function Panel({ title, action, className, children, padded = false }) {
  return (
    <section className={className}>
      {title ? (
        <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
          <h2 className="text-base font-bold">{title}</h2>
          {action}
        </div>
      ) : null}
      <div className={cn('overflow-hidden rounded-lg border border-line bg-panel', padded ? 'p-4' : 'divide-y divide-line')}>{children}</div>
    </section>
  )
}

/** One list row. Give `to` for navigation or `onClick` for an action. */
export function Row({ to, onClick, title, subtitle, start, end, className, chevron = Boolean(to) }) {
  const { isUrdu } = useI18n()
  const body = (
    <>
      {start}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold break-words">{title}</span>
        {subtitle ? <span className="block text-sm text-muted">{subtitle}</span> : null}
      </span>
      {end ? <span className="flex shrink-0 flex-col items-end gap-1 text-end">{end}</span> : null}
      {chevron ? <ChevronRight aria-hidden className={cn('size-5 shrink-0 text-muted', isUrdu && 'rotate-180')} /> : null}
    </>
  )
  const cls = cn('flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-start', (to || onClick) && 'transition-colors hover:bg-sunken', className)
  if (to) return <Link to={to} className={cls}>{body}</Link>
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{body}</button>
  return <div className={cls}>{body}</div>
}

/** Empty states say what will appear here and offer the next step. */
export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="grid justify-items-center gap-2 px-6 py-10 text-center">
      {Icon ? <Icon aria-hidden className="size-8 text-muted" strokeWidth={1.5} /> : null}
      <p className="font-semibold">{title}</p>
      {text ? <p className="max-w-sm text-sm text-muted">{text}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}

export function SkeletonRows({ count = 4 }) {
  return (
    <div aria-hidden className="divide-y divide-line">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex min-h-16 items-center justify-between px-4">
          <span className="h-4 w-2/5 animate-pulse rounded-sm bg-sunken" />
          <span className="h-4 w-16 animate-pulse rounded-sm bg-sunken" />
        </div>
      ))}
    </div>
  )
}
