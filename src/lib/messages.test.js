import { describe, expect, it } from 'vitest'
import { formatDate, formatQuantity, whatsappNumber } from './format'
import { invoiceMessage, rateListMessage } from './messages'

const invoice = { invoice_no: 'A-0001', invoice_date: '2026-12-20', due_date: '2026-12-25', items_total: 1120, previous_balance: 2000, cash_paid: 500 }
const items = [{ name_en: 'Tomato', name_ur: 'ٹماٹر', quantity: 2, unit: 'daari', base_unit: 'kg', rate_per_base: 112, line_total: 1120, cost_per_base: 98765 }]

describe('messages', () => {
  it('writes the invoice with per-kg rate, total to pay and due date', () => {
    const text = invoiceMessage({ invoice, items, salesman: { name_en: 'Ali' }, business: { name_en: 'My Shop' }, lang: 'en' })
    expect(text).toContain('Tomato: 2 Dhari × Rs. 112/kg = Rs. 1,120')
    expect(text).toContain('Total to pay: *Rs. 2,620*')
    expect(text).toContain('Pay by: *25 Dec 2026*')
    expect(text).not.toContain('98')
  })
  it('marks old rates with their date', () => {
    const rows = [{ name_ur: 'آلو', rate: 60, baseUnit: 'kg', isStale: true, sourceDate: '2026-12-18' }]
    expect(rateListMessage({ rows, business: null, date: '2026-12-20', lang: 'ur' })).toContain('آلو: Rs. 60/کلو (18 دسمبر)')
  })
  it('formats dates, quantities and phone numbers', () => {
    expect(formatDate('2026-12-25', 'ur')).toBe('25 دسمبر 2026')
    expect(formatDate(null)).toBe('')
    expect(formatQuantity(2.5)).toBe('2.5')
    expect(whatsappNumber('0300-1234567')).toBe('923001234567')
    expect(whatsappNumber('+92 300 1234567')).toBe('923001234567')
    expect(whatsappNumber('')).toBe('')
  })
})
