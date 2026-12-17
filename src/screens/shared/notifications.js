import { nameOf } from '@/i18n/translate'
import { formatDate, formatNumber } from '@/lib/format'

const types = new Set(['order_new', 'order_accepted', 'order_cancelled', 'invoice_new', 'invoice_updated', 'invoice_void', 'payment_received'])

export function alertText(row, t, lang) {
  const data = row.data ?? {}
  const type = row.type === 'invoice_new' && !data.due_date ? 'invoice_newUndated' : types.has(row.type) ? row.type : 'other'
  return t(`alerts.type.${type}`, {
    name: nameOf(data, lang) || t('alerts.shop'), number: data.invoice_no || '',
    amount: formatNumber(data.amount ?? data.total), date: formatDate(data.due_date, lang),
  })
}

export function alertPath(row, role) {
  if (row.type?.startsWith('order_') && (row.data?.order_id || row.entity_id)) return `${role === 'admin' ? '/orders/' : '/order/'}${encodeURIComponent(row.data?.order_id || row.entity_id)}`
  if (row.type?.startsWith('invoice_') && (row.data?.invoice_id || row.entity_id)) return `/invoices/${encodeURIComponent(row.data?.invoice_id || row.entity_id)}`
  return role === 'admin' ? '/salesmen' : '/account'
}

export function ownAlerts(rows, user) {
  return rows?.filter(row => row.recipient === user.role && (user.role === 'admin' || row.salesman_id === user.salesmanId))
}

// Seed only the first snapshot. Updated read flags must not make an old alert new.
export function newAlerts(rows, seen) {
  if (seen === null) return { seen: new Set(rows.map(row => row.id)), fresh: [] }
  return { seen: new Set([...seen, ...rows.map(row => row.id)]), fresh: rows.filter(row => !row.read_at && !seen.has(row.id)) }
}
