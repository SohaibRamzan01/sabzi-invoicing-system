import { describe, expect, it } from 'vitest'
import { translate } from '@/i18n/translate'
import { alertPath, alertText, newAlerts, ownAlerts } from './notifications'

describe('alerts', () => {
  it('does not replay old alerts, read changes or duplicate arrivals', () => {
    const first = newAlerts([{ id: 'old' }], null)
    expect(first.fresh).toEqual([])
    const next = newAlerts([{ id: 'old' }, { id: 'new' }, { id: 'read', read_at: 'now' }], first.seen)
    expect(next.fresh.map(row => row.id)).toEqual(['new'])
    expect(newAlerts([{ id: 'new' }], next.seen).fresh).toEqual([])
  })

  it('only shows the signed-in account’s notifications', () => {
    const rows = [{ id: 'a', recipient: 'admin' }, { id: 'b', recipient: 'salesman', salesman_id: 'ali' }, { id: 'c', recipient: 'salesman', salesman_id: 'bilal' }]
    expect(ownAlerts(rows, { role: 'salesman', salesmanId: 'ali' }).map(row => row.id)).toEqual(['b'])
    expect(ownAlerts(rows, { role: 'admin' }).map(row => row.id)).toEqual(['a'])
  })

  it('links to each role’s order detail and safely encodes ids', () => {
    const row = { type: 'order_new', data: { order_id: 'a/b?c' } }
    expect(alertPath(row, 'admin')).toBe('/orders/a%2Fb%3Fc')
    expect(alertPath(row, 'salesman')).toBe('/order/a%2Fb%3Fc')
    expect(alertPath({ type: 'invoice_new', entity_id: 'bill' }, 'salesman')).toBe('/invoices/bill')
    expect(alertPath({ type: 'payment_received' }, 'salesman')).toBe('/account')
    expect(alertPath({}, 'admin')).toBe('/salesmen')
  })

  it.each(['en', 'ur'])('explains all alert types using their public data in %s', lang => {
    const t = (key, params) => translate(lang, key, params)
    for (const type of ['order_new', 'order_accepted', 'order_cancelled', 'invoice_new', 'invoice_updated', 'invoice_void', 'payment_received', 'unknown']) {
      const text = alertText({ type, data: { name_en: 'Ali', name_ur: 'علی', invoice_no: 'A-10', amount: 1200, total: 1700, due_date: '2026-12-25' } }, t, lang)
      expect(text).not.toContain('alerts.')
      expect(text).not.toMatch(/\{\w+\}/)
      if (type === 'order_new') expect(text).toContain(lang === 'ur' ? 'علی' : 'Ali')
      if (type === 'payment_received') expect(text).toContain('1,200')
      if (type === 'invoice_new') expect(text).toContain('A-10')
    }
  })
})
