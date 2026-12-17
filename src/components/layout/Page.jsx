import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router'
import { IconButton } from '@/components/ui'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'

/** Screen title with an optional back button and actions. */
export function PageHeader({ title, subtitle, back, actions }) {
  const { t, isUrdu } = useI18n()
  const navigate = useNavigate()
  return (
    <div className="mb-4 flex min-h-11 flex-wrap items-center gap-x-2 gap-y-3 print:hidden">
      {back ? (
        <IconButton label={t('common.back')} className="-ms-2.5" onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate(back))}>
          <ArrowLeft aria-hidden className={cn(isUrdu && 'rotate-180')} />
        </IconButton>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-bold lg:text-2xl">{title}</h1>
        {subtitle ? <p className="text-sm text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  )
}

/** Sticks above the bottom navigation. Holds the running total and the one main action. */
export function ActionBar({ children, className }) {
  return (
    <div className={cn('sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 mt-4 -mb-6 flex items-center gap-3 border-t border-line bg-panel px-4 py-3 lg:bottom-4 lg:mx-0 lg:mb-0 lg:rounded-lg lg:border print:hidden', className)}>
      {children}
    </div>
  )
}
