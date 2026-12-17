import { dueStatus, isValidDate, todayString } from './dates.js'

const number = value => Number.isFinite(Number(value)) ? Number(value) : 0
const money = value => Math.round((value + Number.EPSILON) * 100) / 100
const active = rows => (rows ?? []).filter(row => !row.deleted_at)
const sent = rows => active(rows).filter(row => row.status === 'sent')
const compare = (a, b) => String(a.invoice_date ?? '').localeCompare(String(b.invoice_date ?? '')) || String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) || String(a.id ?? '').localeCompare(String(b.id ?? ''))

export function computeLedger({ openingBalance = 0, invoices, payments, today = todayString() }) {
  const ordered = sent(invoices).sort(compare)
  const totalPaid = money(active(payments).reduce((sum, row) => sum + number(row.amount), 0))
  const totalBilled = money(ordered.reduce((sum, row) => sum + number(row.items_total), 0))
  const opening = number(openingBalance)
  let available = totalPaid + Math.max(0, -opening)
  const openingPaid = Math.min(Math.max(0, opening), Math.max(0, available))
  const openingOutstanding = money(Math.max(0, opening) - openingPaid)
  available -= openingPaid
  let overdueAmount = 0
  let nextDueDate = null
  const allocations = ordered.map(invoice => {
    const billed = Math.max(0, number(invoice.items_total))
    const paid = money(Math.min(billed, Math.max(0, available)))
    available = money(available - paid)
    const outstanding = money(billed - paid)
    const due = dueStatus({ dueDate: invoice.due_date, today, outstanding })
    if (due.state === 'overdue') overdueAmount += outstanding
    if (outstanding > 0 && isValidDate(invoice.due_date) && (!nextDueDate || invoice.due_date < nextDueDate)) nextDueDate = invoice.due_date
    return { id: invoice.id, outstanding, paid, due }
  })
  return { balance: money(opening + totalBilled - totalPaid), totalBilled, totalPaid, credit: money(Math.max(0, available)), openingOutstanding, overdueAmount: money(overdueAmount), nextDueDate, invoices: allocations }
}

export function balanceBefore({ openingBalance = 0, invoices, payments, excludeInvoiceId }) {
  const billed = sent(invoices).filter(row => excludeInvoiceId == null || row.id !== excludeInvoiceId).reduce((sum, row) => sum + number(row.items_total), 0)
  const paid = active(payments).filter(row => excludeInvoiceId == null || row.invoice_id !== excludeInvoiceId).reduce((sum, row) => sum + number(row.amount), 0)
  return money(number(openingBalance) + billed - paid)
}

export function buildStatement({ openingBalance = 0, invoices, payments }) {
  const opening = number(openingBalance)
  const entries = [
    ...sent(invoices).map(row => ({ date: row.invoice_date, type: 'invoice', id: row.id, ref: row.invoice_no || row.id, debit: number(row.items_total), credit: 0, createdAt: row.created_at })),
    ...active(payments).map(row => ({ date: row.payment_date, type: 'payment', id: row.id, ref: row.id, debit: 0, credit: number(row.amount), createdAt: row.created_at }))
  ].sort((a, b) => String(a.date ?? '').localeCompare(String(b.date ?? '')) || (a.type === b.type ? 0 : a.type === 'invoice' ? -1 : 1) || String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? '')) || String(a.id ?? '').localeCompare(String(b.id ?? '')))
  let balance = opening
  return [
    { date: null, type: 'opening', id: null, ref: 'Opening balance', debit: Math.max(0, opening), credit: Math.max(0, -opening), balance },
    ...entries.map(({ createdAt: _createdAt, ...entry }) => {
      balance = money(balance + entry.debit - entry.credit)
      return { ...entry, balance }
    })
  ]
}
