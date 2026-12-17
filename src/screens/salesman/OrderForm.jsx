import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowDown, Check, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/AuthProvider'
import { useRepo, useRows, useSync } from '@/db/DataProvider'
import { Button, ConfirmDialog, Empty, Field, Input, Num, Panel, SkeletonRows, Textarea } from '@/components/ui'
import { ActionBar, PageHeader } from '@/components/layout/Page'
import { useI18n } from '@/i18n'
import { formatQuantity } from '@/lib/format'
import { UNITS, normalizeUnit, unitLabel } from '@/lib/units'
import { cn } from '@/lib/cn'
import { errorText } from '@/screens/shared/errors'
import { useSalesmanData } from './useSalesmanData'
import { NoRows } from './pieces'
import { draftKey, orderDraft, readDraft } from './draft'
import OrderItem from './OrderItem'

export default function OrderForm() {
  const { id } = useParams()
  const { user } = useAuth()
  const { t } = useI18n()
  const { orders, loading } = useSalesmanData()
  const vegetables = useRows('vegetables')
  const items = useRows('order_items')
  if (loading || !vegetables || !items) return <SkeletonRows />
  const order = id ? orders.find(row => row.id === id) : null
  if (id && !order) return <NoRows kind="missing" />
  if (order && order.status !== 'sent') return <Empty title={t('salesman.error.not_editable')} action={<OrderUnavailable id={id} />} />
  return <Editor key={`${user.id}:${id || 'new'}`} order={order} orders={orders} vegetables={vegetables} orderItems={items} />
}

function OrderUnavailable({ id }) {
  const { t } = useI18n()
  return <Button asChild><Link to={`/order/${id}`}>{t('salesman.viewOrder')}</Link></Button>
}

function Editor({ order, orders, vegetables, orderItems }) {
  const { user } = useAuth()
  const { t, name } = useI18n()
  const navigate = useNavigate()
  const repo = useRepo()
  const sync = useSync()
  const key = draftKey(user.id, order?.id)
  const [draft, setDraft] = useState(() => readDraft(key) ?? orderDraft(orderItems.filter(item => item.order_id === order?.id).sort((a, b) => a.sort_order - b.sort_order), order?.note))
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const [storageFailed, setStorageFailed] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const lock = useRef(false)
  const sent = useRef(false)

  useEffect(() => {
    if (sent.current) return
    let failed = false
    let mounted = true
    try { sessionStorage.setItem(key, JSON.stringify(draft)) }
    catch { failed = true }
    queueMicrotask(() => { if (mounted) setStorageFailed(failed) })
    return () => { mounted = false }
  }, [key, draft])
  useEffect(() => {
    const warn = event => {
      if (!storageFailed || sent.current) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [storageFailed])

  const active = vegetables.filter(row => row.is_active).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || name(a).localeCompare(name(b)))
  const available = active.filter(row => `${row.name_en} ${row.name_ur}`.toLowerCase().includes(search.trim().toLowerCase()))
  const last = [...orders].filter(row => row.id !== order?.id && row.status !== 'cancelled').sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0]
  const repeat = () => {
    if (!last) return
    const previous = orderItems.filter(item => item.order_id === last.id).sort((a, b) => a.sort_order - b.sort_order)
    const kept = previous.filter(item => active.some(vegetable => vegetable.id === item.vegetable_id))
    if (!kept.length) {
      toast.error(t('salesman.repeatEmpty'))
      return
    }
    setDraft(orderDraft(kept, last.note))
    setError('')
    setSubmitted(false)
    toast.success(t(kept.length < previous.length ? 'salesman.repeatedSome' : 'salesman.repeated'))
  }
  const add = vegetable => setDraft(current => ({ ...current, items: [...current.items, { vegetable_id: vegetable.id, name_en: vegetable.name_en, name_ur: vegetable.name_ur, quantity: '1', unit: normalizeUnit(vegetable.default_unit) }] }))
  const change = (index, patch) => setDraft(current => ({ ...current, items: current.items.map((item, i) => i === index ? { ...item, ...patch } : item) }))
  const send = async event => {
    event.preventDefault()
    if (lock.current) return
    setSubmitted(true)
    setError('')
    if (!draft.items.length) {
      setError(t('salesman.chooseItems'))
      return
    }
    if (draft.items.some(item => !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0)) {
      setError(t('salesman.quantityError'))
      return
    }
    if (draft.items.some(item => !UNITS.some(unit => unit.id === item.unit))) {
      setError(t('salesman.error.invalid_unit'))
      return
    }
    if (draft.items.some(item => !active.some(vegetable => vegetable.id === item.vegetable_id))) {
      setError(t('salesman.unavailableItems'))
      return
    }
    lock.current = true
    setBusy(true)
    try {
      const saved = order ? await repo.updateOrder(order.id, draft) : await repo.createOrder(draft)
      sent.current = true
      try { sessionStorage.removeItem(key) } catch { /* The saved order remains in the database. */ }
      navigate(`/order/${saved.id}`, { replace: true, state: { saved: true, offline: !navigator.onLine || sync.state === 'offline' } })
    } catch (cause) {
      setError(errorText(cause, t))
      toast.error(errorText(cause, t))
    } finally {
      setBusy(false)
      lock.current = false
    }
  }
  return <form onSubmit={send} noValidate className="grid gap-5">
    <PageHeader title={t(order ? 'salesman.editOrder' : 'nav.newOrder')} back={order ? `/order/${order.id}` : '/'} />
    {storageFailed ? <p className="text-sm text-danger" role="alert">{t('salesman.draftFailed')}</p> : null}
    {last ? <div><Button disabled={busy} onClick={() => draft.items.length || draft.note ? setConfirm({ kind: 'repeat' }) : repeat()}>{t('salesman.repeat')}</Button></div> : null}
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="grid gap-4">
        <Field label={t('salesman.searchSabzi')}><Input type="search" value={search} onChange={event => setSearch(event.target.value)} /></Field>
        <Panel title={t('salesman.sabzi')}>
          {available.length ? <ul className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-2">{available.map(vegetable => <li key={vegetable.id} className="bg-panel last:odd:max-sm:col-span-2">
            <PickTile vegetable={vegetable} item={draft.items.find(item => item.vegetable_id === vegetable.id)} disabled={busy} onAdd={() => add(vegetable)} onOpen={() => goTo(`order-item-${vegetable.id}`)} />
          </li>)}</ul> : <Empty title={t('salesman.noSabzi')} text={t(active.length ? 'salesman.noSabziHelp' : 'salesman.noCatalogueHelp')} action={search ? <Button onClick={() => setSearch('')}>{t('salesman.clearSearch')}</Button> : <Button asChild><Link to="/account">{t('salesman.checkSync')}</Link></Button>} />}
        </Panel>
      </div>
      <div id="your-order" className="grid scroll-mt-20 gap-4 lg:sticky lg:top-6">
        <Panel title={t('salesman.yourOrder')}>
          {draft.items.length ? draft.items.map((item, index) => <OrderItem key={item.vegetable_id} item={item} disabled={busy} onChange={patch => change(index, patch)} onRemove={() => setConfirm({ kind: 'remove', index })} invalid={submitted && (!Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0)} unitError={submitted && !UNITS.some(unit => unit.id === item.unit)} unavailable={!active.some(vegetable => vegetable.id === item.vegetable_id)} />) : <Empty title={t('salesman.chooseItems')} text={t('salesman.chooseItemsHelp')} />}
        </Panel>
        <Field label={t('salesman.note')} optional={t('common.optional')}><Textarea value={draft.note} disabled={busy} onChange={event => setDraft(current => ({ ...current, note: event.target.value }))} /></Field>
      </div>
    </div>
    {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
    <ActionBar><div className="min-w-0 flex-1"><Button variant="ghost" className="-ms-4 lg:pointer-events-none" disabled={!draft.items.length} onClick={() => goTo('your-order')}><span aria-live="polite">{t('salesman.itemCount')} <Num>{formatQuantity(draft.items.length)}</Num></span><ArrowDown aria-hidden className="lg:hidden" /></Button></div><Button type="submit" variant="accent" loading={busy}>{t('salesman.send')}</Button></ActionBar>
    <ConfirmDialog open={Boolean(confirm)} onOpenChange={open => !open && setConfirm(null)} title={t(confirm?.kind === 'repeat' ? 'salesman.replaceOrder' : 'salesman.removeTitle')} description={t(confirm?.kind === 'repeat' ? 'salesman.replaceHelp' : 'salesman.removeHelp')} confirmLabel={t(confirm?.kind === 'repeat' ? 'salesman.repeat' : 'salesman.remove')} onConfirm={() => {
      if (confirm.kind === 'repeat') repeat()
      else setDraft(current => ({ ...current, items: current.items.filter((_, index) => index !== confirm.index) }))
      setConfirm(null)
    }} />
  </form>
}

const goTo = id => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })

/** Stays in place when chosen, so several sabzi can be tapped quickly one after another. */
function PickTile({ vegetable, item, disabled, onAdd, onOpen }) {
  const { name, lang } = useI18n()
  return <button type="button" disabled={disabled} aria-pressed={Boolean(item)} onClick={item ? onOpen : onAdd} className={cn('flex min-h-14 w-full items-center justify-between gap-2 px-4 py-2 text-start font-semibold transition-colors hover:bg-brand-soft', item && 'bg-brand-soft text-brand')}>
    <span className="min-w-0 break-words">{name(vegetable)}{item ? <span className="block text-sm font-normal"><Num>{item.quantity || 0}</Num> {unitLabel(item.unit, lang)}</span> : null}</span>
    {item ? <Check aria-hidden className="size-5 shrink-0" /> : <Plus aria-hidden className="size-5 shrink-0 text-brand" />}
  </button>
}
