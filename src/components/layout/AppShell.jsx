import { useEffect } from 'react'
import { Bell, CircleAlert, CloudCheck, CloudOff, RefreshCw } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'

const syncLook = {
  synced: { icon: CloudCheck, key: 'sync.synced' },
  syncing: { icon: RefreshCw, key: 'sync.syncing' },
  offline: { icon: CloudOff, key: 'sync.offline' },
  error: { icon: CircleAlert, key: 'sync.error' },
}

function SyncButton({ sync, compact }) {
  const { t } = useI18n()
  const look = syncLook[sync.state] ?? syncLook.offline
  const text = sync.state === 'offline' && sync.pending > 0 ? t('sync.pending', { count: sync.pending }) : t(look.key)
  return (
    <button type="button" onClick={sync.syncNow} title={text} className={cn('flex min-h-11 items-center gap-2 rounded-md px-2.5 text-sm transition-colors', compact ? 'hover:bg-brand-hover' : 'hover:bg-sunken')}>
      <look.icon aria-hidden className={cn('size-5 shrink-0', sync.state === 'syncing' && 'animate-spin', !compact && sync.state === 'error' && 'text-danger')} />
      <span role="status" className={compact ? 'sr-only' : 'text-start'}>{text}</span>
    </button>
  )
}

function AlertsLink({ count, className }) {
  const { t } = useI18n()
  return (
    <NavLink to="/alerts" aria-label={count ? t('nav.alertsUnread', { count }) : t('nav.alerts')} className={cn('relative inline-flex size-11 items-center justify-center rounded-md transition-colors', className)}>
      <Bell aria-hidden className="size-6" />
      {count ? <span aria-hidden className="num absolute end-0.5 top-0.5 min-w-5 rounded-full bg-accent px-1 text-center text-xs leading-5 font-bold text-on-accent">{count > 99 ? '99+' : count}</span> : null}
    </NavLink>
  )
}

/** items: [{ to, labelKey, icon, badge, phone }] - `phone: false` hides an item from the bottom bar. */
export function AppShell({ items, businessName, unread, sync }) {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const { t } = useI18n()
  const phoneItems = items.filter((i) => i.phone !== false)
  const sideItems = items.filter((i) => i.desktop !== false)
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-e border-line bg-sunken p-3 lg:flex print:hidden">
        <div className="mb-4 flex items-center gap-3 px-2 py-2">
          <img src="./icon-192.png" alt="" className="size-10 rounded-md" />
          <p className="min-w-0 flex-1 truncate font-bold">{businessName}</p>
        </div>
        <nav className="grid gap-1">
          {sideItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-md px-3 text-[0.9375rem] font-semibold transition-colors', isActive ? 'bg-brand text-on-brand' : 'text-ink hover:bg-line')}>
              <item.icon aria-hidden className="size-5 shrink-0" />
              <span className="flex-1">{t(item.labelKey)}</span>
              {item.badge ? <span className="num min-w-6 rounded-full bg-accent px-1.5 text-center text-xs leading-6 font-bold text-on-accent">{item.badge}</span> : null}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
          <SyncButton sync={sync} />
          <AlertsLink count={unread} className="text-ink hover:bg-line" />
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex min-h-14 items-center gap-1 bg-brand ps-4 pe-2 pt-[env(safe-area-inset-top)] text-on-brand lg:hidden print:hidden">
          <p className="min-w-0 flex-1 truncate text-base font-bold">{businessName}</p>
          <SyncButton sync={sync} compact />
          <AlertsLink count={unread} className="hover:bg-brand-hover" />
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-6 lg:px-8 lg:pt-8 print:max-w-none print:p-0">
          <Outlet />
        </main>
        <nav className="sticky bottom-0 z-30 flex border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
          {phoneItems.map((item) => {
            const covered = item.covers?.some((path) => pathname.startsWith(path))
            return (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => cn('group relative flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors', isActive || covered ? 'text-brand' : 'text-muted')}>
              {({ isActive: exact }) => {
                const isActive = exact || covered
                return <>
                  <span className={cn('relative flex h-7 w-14 items-center justify-center rounded-full transition-colors', isActive && 'bg-brand-soft')}>
                    <item.icon aria-hidden className="size-5.5" strokeWidth={isActive ? 2.4 : 2} />
                    {item.badge ? <span className="num absolute -top-1 end-1 min-w-4.5 rounded-full bg-accent px-1 text-center text-[0.6875rem] leading-4.5 font-bold text-on-accent">{item.badge}</span> : null}
                  </span>
                  <span className="leading-5">{t(item.labelKey)}</span>
                </>
              }}
            </NavLink>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
