import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useAuth } from '@/auth/AuthProvider'
import { useRepo, useRows, useSync } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { alertPath, alertText, newAlerts, ownAlerts } from './notifications'
import { errorText } from './errors'

export default function NewAlertWatcher() {
  const { user } = useAuth()
  const rows = useRows('notifications')
  const sync = useSync()
  const repo = useRepo()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { t, lang } = useI18n()
  const seen = useRef(null)
  const armed = useRef(false)
  const openedAt = useRef(null)
  const opening = useRef(new Set())
  const account = useRef(user.id)
  // Opening the order or bill itself also settles its alert.
  useEffect(() => {
    if (!/^\/(orders?|invoices)\/./.test(pathname)) return
    const ids = (ownAlerts(rows, user) ?? []).filter(row => !row.read_at && alertPath(row, user.role) === pathname).map(row => row.id)
    if (ids.length) repo.markNotificationsRead(ids).catch(() => { /* It stays unread and can be opened from Alerts. */ })
  }, [pathname, rows, user, repo])
  useEffect(() => {
    if (openedAt.current === null) openedAt.current = Date.now()
    if (account.current !== user.id) {
      seen.current = null
      armed.current = false
      openedAt.current = Date.now()
      account.current = user.id
    }
    if (!rows) return
    // A first pull can deliver historical alerts in several batches. Only alerts
    // created after opening the app may interrupt that initial catch-up.
    const result = newAlerts(ownAlerts(rows, user), seen.current)
    seen.current = result.seen
    const fresh = result.fresh.filter(row => armed.current || Date.parse(row.created_at) > openedAt.current)
    if (sync.lastSyncedAt) armed.current = true
    for (const row of fresh) {
      toast(alertText(row, t, lang), { action: { label: t('alerts.open'), onClick: async () => {
        if (opening.current.has(row.id)) return
        opening.current.add(row.id)
        try {
          await repo.markNotificationsRead([row.id])
          navigate(alertPath(row, user.role))
        }
        catch (error) { toast.error(errorText(error, t)) }
        finally { opening.current.delete(row.id) }
      } } })
    }
    if (fresh.length) {
      try { navigator.vibrate?.(80) } catch { /* Vibration is optional. */ }
    }
  }, [rows, user, sync.state, sync.lastSyncedAt, t, lang, repo, navigate])
  return null
}
