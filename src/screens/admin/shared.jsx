/* oxlint-disable react/only-export-components -- Shared admin hooks and small controls. */
import { useContext, useEffect, useRef, useState } from 'react'
import { Link, UNSAFE_NavigationContext } from 'react-router'
import { Eye, EyeOff } from 'lucide-react'
import { navigationGuard } from './navigationGuard'
import { DueBadge as DueDays } from '@/screens/salesman/pieces'
import { toast } from 'sonner'
import { useRows } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { computeLedger } from '@/lib/ledger'
import { formatDate } from '@/lib/format'
import { UNITS, unitLabel } from '@/lib/units'
import { Badge, Button, ConfirmDialog, Empty, Field, IconButton, Input, NumberInput, Panel, Segmented, Select, SkeletonRows, Textarea } from '@/components/ui'

export const newest = (a, b) => String(b.invoice_date || b.order_date || b.purchase_date || b.created_at || '').localeCompare(String(a.invoice_date || a.order_date || a.purchase_date || a.created_at || '')) || String(b.created_at || '').localeCompare(String(a.created_at || ''))
export const matches = (row, query) => [row.name_en, row.name_ur, row.shop_name, row.phone, row.invoice_no].some(value => String(value || '').toLowerCase().includes(query.trim().toLowerCase()))
export const sum = (rows, key) => rows.reduce((total, row) => total + (Number(row[key]) || 0), 0)

export function useAdminData() {
  const salesmen = useRows('salesmen')
  const vegetables = useRows('vegetables')
  const vegetableSettings = useRows('vegetable_settings')
  const purchases = useRows('purchases')
  const orders = useRows('orders')
  const orderItems = useRows('order_items')
  const invoices = useRows('invoices')
  const invoiceItems = useRows('invoice_items')
  const invoiceCosts = useRows('invoice_costs')
  const payments = useRows('payments')
  const overrides = useRows('rate_list_overrides')
  const settingsRows = useRows('settings')
  const businessRows = useRows('business')
  const ready = [salesmen, vegetables, vegetableSettings, purchases, orders, orderItems, invoices, invoiceItems, invoiceCosts, payments, overrides, settingsRows, businessRows].every(Boolean)
  const ledgers = new Map((salesmen || []).map(salesman => [salesman.id, computeLedger({ openingBalance: salesman.opening_balance, invoices: (invoices || []).filter(row => row.salesman_id === salesman.id), payments: (payments || []).filter(row => row.salesman_id === salesman.id) })]))
  return { ready, salesmen: salesmen || [], vegetables: vegetables || [], vegetableSettings: vegetableSettings || [], purchases: purchases || [], orders: orders || [], orderItems: orderItems || [], invoices: invoices || [], invoiceItems: invoiceItems || [], invoiceCosts: invoiceCosts || [], payments: payments || [], overrides: overrides || [], settings: settingsRows?.find(row => row.id === 'main') || {}, business: businessRows?.find(row => row.id === 'main') || {}, ledgers }
}

export function useAction() {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const lock = useRef(false)
  async function run(fn, success = 'saved') {
    if (lock.current) return undefined
    lock.current = true
    setBusy(true)
    setError(null)
    try {
      const result = await fn()
      if (success) toast.success(t(`admin.${success}`))
      return result ?? true
    } catch (cause) {
      const code = cause.code || 'other'
      const message = t(`admin.error.${code}`) === `admin.error.${code}` ? t('admin.error.other') : t(`admin.error.${code}`)
      setError({ field: cause.field, message })
      toast.error(message)
      return undefined
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}

export function ErrorText({ error }) {
  return error ? <p role="alert" className="text-sm text-danger">{error.message || error}</p> : null
}

export function FormField({ field, label = field, value, onChange, numeric, note, error, hint, inputClassName, ...props }) {
  const { t } = useI18n()
  return <Field label={t(`admin.${label}`)} hint={hint} error={error?.field === field ? error.message : undefined}>{numeric ? <NumberInput className={inputClassName} value={value} onChange={onChange} {...props} /> : note ? <Textarea className={inputClassName} value={value ?? ''} onChange={event => onChange(event.target.value)} {...props} /> : <Input className={inputClassName} value={value ?? ''} onChange={event => onChange(event.target.value)} {...props} />}</Field>
}

export function Search({ value, onChange, label = 'search' }) {
  return <FormField field={label} value={value} onChange={onChange} type="search" />
}

export function UnitField({ value, onChange }) {
  const { t, lang } = useI18n()
  return <Field label={t('admin.unit')}><Select value={value} onChange={event => onChange(event.target.value)}>{UNITS.map(unit => <option key={unit.id} value={unit.id}>{unitLabel(unit.id, lang)}</option>)}</Select></Field>
}

export function SalesmanField({ value, onChange, salesmen, disabled, error }) {
  const { t, name } = useI18n()
  return <Field label={t('admin.salesman')} error={['salesmanId', 'salesman_id'].includes(error?.field) ? error.message : undefined}><Select value={value} disabled={disabled} onChange={event => onChange(event.target.value)}><option value="">{t('admin.chooseSalesman')}</option>{salesmen.filter(row => !row.is_archived || row.id === value).map(row => <option key={row.id} value={row.id}>{name(row)}</option>)}</Select></Field>
}

export function LanguageChoice({ value, onChange }) {
  const { t } = useI18n()
  return <Segmented label={t('admin.language')} value={value} onChange={onChange} options={['ur', 'en'].map(lang => ({ value: lang, label: t(`admin.language.${lang}`), lang }))} />
}

export function Filter({ value, onChange, values }) {
  const { t } = useI18n()
  return <Segmented value={value} onChange={onChange} label={t('admin.filter')} options={values.map(key => ({ value: key, label: t(`admin.${key}`) }))} />
}

export function Status({ value }) {
  const { t } = useI18n()
  return <Badge tone={{ sent: 'brand', accepted: 'brand', billed: 'success', cancelled: 'neutral', void: 'neutral', draft: 'neutral', paid: 'success', overdue: 'danger', today: 'warn', upcoming: 'neutral', none: 'neutral' }[value] || 'neutral'}>{t(`admin.status.${value}`)}</Badge>
}

export function DueBadge({ allocation }) {
  return <DueDays due={allocation?.due} />
}

export function ListEmpty({ title = 'empty', text = 'emptyText', to = '/invoices/new', action = 'newInvoice' }) {
  const { t } = useI18n()
  return <Empty title={t(`admin.${title}`)} text={t(`admin.${text}`)} action={<Button asChild><Link to={to}>{t(`admin.${action}`)}</Link></Button>} />
}

export function Loading() { return <Panel><SkeletonRows /></Panel> }

export function DateText({ value }) {
  const { lang } = useI18n()
  return <span>{formatDate(value, lang)}</span>
}

const profitKey = 'sabzi.admin.profitVisible'
export function Profit({ value }) {
  const { t } = useI18n()
  const [visible, setVisible] = useState(() => localStorage.getItem(profitKey) === 'true')
  useEffect(() => {
    const refresh = () => setVisible(localStorage.getItem(profitKey) === 'true')
    window.addEventListener('sabzi-profit', refresh)
    return () => window.removeEventListener('sabzi-profit', refresh)
  }, [])
  return <div className="flex flex-wrap items-center gap-2"><span>{t('admin.profit')}</span><IconButton label={t(visible ? 'admin.hideProfit' : 'admin.showProfit')} aria-pressed={visible} onClick={() => { localStorage.setItem(profitKey, String(!visible)); window.dispatchEvent(new Event('sabzi-profit')) }}>{visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}</IconButton>{visible ? value : null}</div>
}

/** HashRouter has no data-router blocker. Guard its navigator plus native history and unload. */
export function useUnsaved(dirty) {
  const { t } = useI18n()
  const { navigator } = useContext(UNSAFE_NavigationContext)
  const [pending, setPending] = useState(null)
  const manager = useRef(null)
  useEffect(() => {
    if (!dirty) return
    const current = navigationGuard(navigator)
    manager.current = current
    const unsubscribe = current.subscribe(next => setPending(() => next))
    return () => { unsubscribe(); manager.current = null }
  }, [dirty, navigator])
  const leave = fn => manager.current ? manager.current.execute(fn) : fn()
  const request = fn => dirty ? setPending(() => fn) : fn()
  const dialog = <ConfirmDialog open={Boolean(pending)} onOpenChange={open => { if (!open) setPending(null) }} title={t('admin.unsavedTitle')} description={t('admin.unsavedText')} confirmLabel={t('admin.leave')} danger={false} onConfirm={() => { const next = pending; setPending(null); leave(next) }} />
  return { leave, request, dialog }
}
