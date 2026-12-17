import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Bell, Mail, MailOpen } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/AuthProvider'
import { useRepo, useRows } from '@/db/DataProvider'
import { Badge, Button, Empty, Panel, SkeletonRows } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { useI18n } from '@/i18n'
import { formatDate } from '@/lib/format'
import { alertPath, alertText, ownAlerts } from './notifications'
import { errorText } from './errors'

export default function Alerts() {
  const { t, lang } = useI18n()
  const { user } = useAuth()
  const notifications = useRows('notifications')
  const repo = useRepo()
  const navigate = useNavigate()
  const [busy, setBusy] = useState('')
  const lock = useRef(false)
  const rows = ownAlerts(notifications, user)?.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  const mark = async row => {
    if (lock.current) return
    lock.current = true
    setBusy(row?.id || 'all')
    try {
      const ids = row ? row.read_at ? [] : [row.id] : rows.filter(item => !item.read_at).map(item => item.id)
      if (ids.length) await repo.markNotificationsRead(ids)
      if (row) navigate(alertPath(row, user.role))
      else toast.success(t('alerts.markedRead'))
    } catch (error) { toast.error(errorText(error, t)) }
    finally {
      lock.current = false
      setBusy('')
    }
  }
  return <>
    <PageHeader title={t('nav.alerts')} back="/" actions={<Button disabled={Boolean(busy) || !rows?.some(row => !row.read_at)} loading={busy === 'all'} onClick={() => mark()}>{t('alerts.markAll')}</Button>} />
    <Panel>{rows === undefined ? <SkeletonRows /> : rows.length ? rows.map(row => {
      const Icon = row.read_at ? MailOpen : Mail
      return <button key={row.id} type="button" disabled={Boolean(busy)} aria-busy={busy === row.id || undefined} onClick={() => mark(row)} className={`flex min-h-16 w-full items-start gap-3 p-4 text-start hover:bg-sunken disabled:opacity-50 ${row.read_at ? '' : 'bg-brand-soft font-semibold'}`}>
        <Icon aria-hidden className="mt-1 size-5 shrink-0 text-brand" />
        <span className="grid min-w-0 gap-2 break-words">
          <span>{alertText(row, t, lang)}</span>
          <span className="text-sm font-normal text-muted">{formatDate(row.created_at, lang)}</span>
          {!row.read_at ? <span><Badge tone="brand">{t('alerts.unread')}</Badge></span> : null}
        </span>
      </button>
    }) : <Empty icon={Bell} title={t('alerts.empty')} text={t('alerts.emptyHelp')} action={<Button onClick={() => navigate('/')}>{t('nav.home')}</Button>} />}</Panel>
  </>
}
