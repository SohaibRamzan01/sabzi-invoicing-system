import { describe, expect, it } from 'vitest'
import { balanceBefore, buildStatement, computeLedger } from './ledger.js'

const invoices = [
  { id: 'b', status: 'sent', invoice_date: '2026-12-12', due_date: '2026-12-25', items_total: '200', created_at: '2026-12-12T10:00:00' },
  { id: 'a', status: 'sent', invoice_date: '2026-12-10', due_date: '2026-12-15', items_total: '100' },
  { id: 'draft', status: 'draft', invoice_date: '2026-12-01', items_total: 999 },
  { id: 'void', status: 'void', invoice_date: '2026-12-01', items_total: 999 },
  { id: 'deleted', status: 'sent', invoice_date: '2026-12-01', items_total: 999, deleted_at: 'yes' }
]

describe('ledger', () => {
  it('clears the opening balance then oldest invoices, including partial payments', () => {
    const result = computeLedger({ openingBalance: '50', invoices, payments: [{ amount: '120' }, { amount: 999, deleted_at: 'yes' }], today: '2026-12-20' })
    expect(result).toMatchObject({ balance: 230, totalBilled: 300, totalPaid: 120, credit: 0, openingOutstanding: 0, overdueAmount: 30, nextDueDate: '2026-12-15' })
    expect(result.invoices).toEqual([
      { id: 'a', paid: 70, outstanding: 30, due: { state: 'overdue', days: 5 } },
      { id: 'b', paid: 0, outstanding: 200, due: { state: 'upcoming', days: 5 } }
    ])
    expect(computeLedger({ openingBalance: 50, invoices, payments: [{ amount: 20 }] }).openingOutstanding).toBe(30)
  })

  it('uses advance credit and retains excess money', () => {
    const result = computeLedger({ openingBalance: '-120', invoices, payments: [], today: '2026-12-20' })
    expect(result).toMatchObject({ balance: 180, openingOutstanding: 0, credit: 0, overdueAmount: 0, nextDueDate: '2026-12-25' })
    expect(result.invoices.map(row => row.paid)).toEqual([100, 20])
    const excess = computeLedger({ openingBalance: -120, invoices, payments: [{ amount: 250 }] })
    expect(excess).toMatchObject({ balance: -70, credit: 70, nextDueDate: null, overdueAmount: 0 })
    expect(excess.invoices.every(row => row.due.state === 'paid')).toBe(true)
  })

  it('orders same-day invoices by creation time then id', () => {
    const sameDay = ['c', 'b', 'a'].map(id => ({ id, status: 'sent', invoice_date: '2026-12-20', created_at: id === 'c' ? '2026-12-20T11:00:00' : '2026-12-20T10:00:00', items_total: 100 }))
    const result = computeLedger({ invoices: sameDay, payments: [{ amount: 150 }] })
    expect(result.invoices.map(({ id, paid }) => [id, paid])).toEqual([['a', 100], ['b', 50], ['c', 0]])
  })

  it('excludes an invoice and its linked payments from the previous balance', () => {
    const payments = [{ amount: 20, invoice_id: 'a' }, { amount: 30, invoice_id: 'b' }, { amount: 10 }, { amount: 999, deleted_at: 'yes' }]
    expect(balanceBefore({ openingBalance: 50, invoices, payments, excludeInvoiceId: 'a' })).toBe(210)
    expect(balanceBefore({ invoices, payments })).toBe(240)
  })

  it('builds a chronological statement with invoices before same-day payments', () => {
    const statement = buildStatement({ openingBalance: -50, invoices, payments: [
      { id: 'p2', payment_date: '2026-12-12', amount: '50' },
      { id: 'p1', payment_date: '2026-12-10', amount: 25 },
      { id: 'gone', payment_date: '2026-12-01', amount: 999, deleted_at: 'yes' }
    ] })
    expect(statement.map(row => row.type)).toEqual(['opening', 'invoice', 'payment', 'invoice', 'payment'])
    expect(statement.map(row => row.balance)).toEqual([-50, 50, 25, 225, 175])
    expect(statement[0]).toMatchObject({ debit: 0, credit: 50 })
    expect(statement.at(-1)).toMatchObject({ ref: 'p2', credit: 50 })
  })

  it('returns a balanced empty ledger', () => {
    expect(computeLedger({})).toEqual({ balance: 0, totalBilled: 0, totalPaid: 0, credit: 0, openingOutstanding: 0, overdueAmount: 0, nextDueDate: null, invoices: [] })
  })
})
