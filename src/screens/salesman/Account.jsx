import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { useAuth } from '@/auth/AuthProvider'
import { useDb, useLive, useRepo, useSync } from '@/db/DataProvider'
import { Button, ConfirmDialog, Money, Panel, Row, SkeletonRows } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { useI18n } from '@/i18n'
import { formatDate } from '@/lib/format'
import { buildStatement } from '@/lib/ledger'
import { errorText } from '@/screens/shared/errors'
import { useSalesmanData } from './useSalesmanData'
import { Balance, NoRows } from './pieces'
import { LanguageChoice } from './LanguageChoice'

export default function Account() {
  const { t, lang, setLang, name } = useI18n()
  const { user, signOut } = useAuth()
  const data = useSalesmanData()
  const db = useDb()
  const repo = useRepo()
  const sync = useSync()
  const failures = useLive(() => db.sync_errors.toArray(), [db])
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [remove, setRemove] = useState(null)
  const [removing, setRemoving] = useState(false)
  const lock = useRef(false)
  const removeLock = useRef(false)
  const leave = async force => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      if (!force) {
        const result = await sync.syncNow()
        if (result.pending > 0) {
          setConfirm(true)
          return
        }
      }
      await signOut()
    } catch { toast.error(t('salesman.signOutFailed')) }
    finally {
      setBusy(false)
      lock.current = false
    }
  }
  const dismiss = async () => {
    if (removeLock.current) return
    removeLock.current = true
    setRemoving(true)
    try {
      await repo.dismissSyncError(remove.id)
      setRemove(null)
      toast.success(t('salesman.failureRemoved'))
    } catch (error) { toast.error(errorText(error, t)) }
    finally {
      setRemoving(false)
      removeLock.current = false
    }
  }
  if (data.loading) return <SkeletonRows />
  const statement = buildStatement({ openingBalance: data.salesman?.opening_balance, invoices: data.invoices, payments: data.payments }).reverse()
  return <div className="grid gap-6">
    <PageHeader title={t('nav.account')} />
    <Balance ledger={data.ledger} />
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="grid gap-6">
        <Panel title={t('salesman.profile')}>
          <Row title={name(data.salesman) || user.displayName} subtitle={user.username} />
          <div className="p-4"><LanguageChoice value={lang} onChange={setLang} /></div>
        </Panel>
        <Panel title={t('salesman.sync')}>
          <div className="grid gap-3 p-4">
            <p role="status">{t(`sync.${sync.state}`)}</p>
            {sync.pending ? <p>{t('sync.pending', { count: sync.pending })}</p> : null}
            <Button loading={busy || sync.state === 'syncing'} onClick={async () => {
              if (lock.current) return
              lock.current = true
              setBusy(true)
              try {
                const result = await sync.syncNow()
                if (result.state === 'synced' && !result.pending) toast(t('salesman.syncChecked'))
                else toast(t(result.state === 'error' ? 'sync.error' : 'sync.pending', { count: result.pending }))
              } catch { toast.error(t('sync.error')) }
              finally {
                lock.current = false
                setBusy(false)
              }
            }}>{t('salesman.syncNow')}</Button>
          </div>
          {failures === undefined ? <SkeletonRows count={1} /> : failures.map(failure => <div key={failure.id} className="grid gap-2 p-4">
            <p className="font-bold">{t('salesman.failureTitle')}</p>
            <p>{t('salesman.failureFor', { item: t(`salesman.table.${failure.table}`), date: formatDate(failure.failed_at, lang) })}</p>
            <p className="text-sm text-muted">{errorText(failure, t)}</p>
            <Button onClick={() => setRemove(failure)}>{t('salesman.removeFailure')}</Button>
          </div>)}
        </Panel>
        <Button loading={busy} onClick={() => leave(false)}>{t('salesman.signOut')}</Button>
      </div>
      <Panel className="max-lg:order-first" title={t('salesman.statement')}>
        {statement.length > 1 || data.ledger.balance ? statement.map(entry => <Row key={`${entry.type}:${entry.id}`} to={entry.type === 'invoice' ? `/invoices/${entry.id}` : undefined} title={entry.type === 'invoice' ? t('salesman.billNumber', { number: entry.ref }) : t(`salesman.statement.${entry.type}`)} subtitle={entry.date ? formatDate(entry.date, lang) : undefined} end={<>
          <span className="text-sm">{t(entry.type === 'payment' ? 'salesman.received' : 'salesman.billed')} <Money value={entry.credit || entry.debit} /></span>
          <span className="text-sm text-muted">{t('salesman.running')} <Money value={entry.balance} /></span>
        </>} />) : <NoRows kind="statement" action={<Button asChild><Link to="/invoices">{t('nav.invoices')}</Link></Button>} />}
      </Panel>
    </div>
    <ConfirmDialog open={confirm} onOpenChange={setConfirm} danger={false} title={t('salesman.signOut')} description={t('salesman.waitingSignOut')} confirmLabel={t('salesman.signOut')} onConfirm={() => leave(true)} loading={busy} />
    <ConfirmDialog open={Boolean(remove)} onOpenChange={open => !open && setRemove(null)} title={t('salesman.removeFailure')} description={t('salesman.removeFailureHelp')} confirmLabel={t('salesman.removeFailure')} loading={removing} onConfirm={dismiss} />
  </div>
}
