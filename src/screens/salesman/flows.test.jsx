// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/i18n'
import OrderForm from './OrderForm'
import OrderDetail from './OrderDetail'
import Account from './Account'
import Invoices from './Invoices'
import Alerts from '@/screens/shared/Alerts'
import NewAlertWatcher from '@/screens/shared/NewAlertWatcher'

const state = vi.hoisted(() => ({ rows: {}, repo: {}, sync: {}, user: { id: 'user', role: 'salesman', salesmanId: 'ali', username: 'ali' }, signOut: vi.fn() }))
const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))
vi.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ user: state.user, signOut: state.signOut }) }))
vi.mock('@/db/DataProvider', () => ({
  useRows: table => state.rows[table], useRepo: () => state.repo, useSync: () => state.sync,
  useDb: () => ({}), useLive: () => [],
}))
vi.mock('@/lib/share', () => ({ openWhatsApp: vi.fn() }))

globalThis.IS_REACT_ACT_ENVIRONMENT = true
let root, host
const buttons = () => [...document.querySelectorAll('button')]
const button = text => buttons().find(node => node.textContent.includes(text))
const click = async node => {
  expect(node).toBeTruthy()
  await act(async () => { node.click() })
}
const render = async (content, path = '/') => {
  if (!host) {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  }
  await act(async () => root.render(<I18nProvider><MemoryRouter initialEntries={[path]}>{content}</MemoryRouter></I18nProvider>))
}
const rerenderWatcher = () => render(<NewAlertWatcher />)
const formRoutes = <Routes>
  <Route path="/order/new" element={<OrderForm />} />
  <Route path="/order/:id/edit" element={<OrderForm />} />
  <Route path="/order/:id" element={<OrderDetail />} />
</Routes>
const order = { id: 'old', salesman_id: 'ali', order_date: '2026-12-17', created_at: '2026-12-17T10:00:00Z', status: 'sent', note: 'Bring early' }
const notification = (id, extra = {}) => ({ id, recipient: 'salesman', salesman_id: 'ali', type: 'order_accepted', entity_id: 'old', created_at: '2026-12-17T10:00:00Z', ...extra })

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  localStorage.setItem('sabzi_lang', 'en')
  state.rows = {
    salesmen: [{ id: 'ali', name_en: 'Ali', opening_balance: 0 }],
    orders: [], invoices: [], payments: [], notifications: [], order_items: [], invoice_items: [],
    vegetables: [{ id: 'potato', name_en: 'Potato', name_ur: 'آلو', default_unit: 'daari', is_active: true }],
    business: [{ id: 'main', name_en: 'Shop', phone: '03001234567' }],
  }
  state.repo = {
    createOrder: vi.fn(async () => ({ id: 'saved' })), updateOrder: vi.fn(),
    markNotificationsRead: vi.fn(async () => {}), cancelOwnOrder: vi.fn(async () => {}),
  }
  state.sync = { state: 'synced', pending: 0, lastSyncedAt: '2026-12-17T10:00:00Z', syncNow: vi.fn(async () => ({ state: 'synced', pending: 0 })) }
})

afterEach(async () => {
  if (root) await act(async () => root.unmount())
  root = null
  host?.remove()
  host = null
})

describe('salesman order flows', () => {
  it('keeps loading distinct from an empty order list', async () => {
    state.rows.orders = undefined
    await render(<OrderForm />)
    expect(host.querySelector('[aria-hidden]')).toBeTruthy()
    expect(host.textContent).not.toContain('Choose at least one sabzi')
    expect(host.querySelector('form')).toBeNull()
  })

  it('adds the default unit and restores an unfinished draft after leaving the screen', async () => {
    await render(formRoutes, '/order/new')
    await click(button('Potato'))
    expect(host.querySelector('select').value).toBe('daari')
    expect(JSON.parse(sessionStorage.getItem('sabzi.order:user:new')).items[0].quantity).toBe('1')
    await act(async () => root.unmount())
    root = createRoot(host)
    await render(formRoutes, '/order/new')
    expect(host.querySelector('select').value).toBe('daari')
    expect(host.querySelector('input[inputmode="decimal"]').value).toBe('1')
    expect(host.querySelector('[aria-label="Remove Potato"]')).toBeTruthy()
  })

  it('blocks empty and invalid drafts without calling the repo', async () => {
    sessionStorage.setItem('sabzi.order:user:new', JSON.stringify({ items: [{ vegetable_id: 'potato', name_en: 'Potato', unit: 'kg', quantity: '0' }], note: '' }))
    await render(formRoutes, '/order/new')
    await click(button('Send order'))
    expect(state.repo.createOrder).not.toHaveBeenCalled()
    expect(host.querySelector('[aria-invalid="true"]')).toBeTruthy()
    expect(host.textContent).toContain('Enter a quantity greater than zero.')
  })

  it('sends once, clears the saved draft and shows the offline confirmation', async () => {
    state.sync.state = 'offline'
    let resolve
    state.repo.createOrder.mockImplementation(() => new Promise(done => { resolve = done }))
    await render(formRoutes, '/order/new')
    await click(button('Potato'))
    await act(async () => {
      button('Send order').click()
      host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    expect(state.repo.createOrder).toHaveBeenCalledTimes(1)
    expect(button('Send order').disabled).toBe(true)
    state.rows.orders = [{ ...order, id: 'saved' }]
    state.rows.order_items = [{ id: 'i', order_id: 'saved', name_en: 'Potato', quantity: 1, unit: 'daari' }]
    await act(async () => { resolve({ id: 'saved' }) })
    expect(sessionStorage.getItem('sabzi.order:user:new')).toBeNull()
    expect(host.textContent).toContain('Saved on your phone and will be sent when internet is back.')
    expect(button('Tell on WhatsApp')).toBeTruthy()
  })

  it('does not allow an accepted order to be edited', async () => {
    state.rows.orders = [{ ...order, status: 'accepted' }]
    await render(formRoutes, '/order/old/edit')
    expect(host.querySelector('form')).toBeNull()
    expect(host.textContent).toContain('This has already changed.')
  })

  it('keeps the draft and reports a failed save without claiming success', async () => {
    state.repo.createOrder.mockRejectedValue(new Error('disk full'))
    await render(formRoutes, '/order/new')
    await click(button('Potato'))
    await click(button('Send order'))
    expect(sessionStorage.getItem('sabzi.order:user:new')).toContain('potato')
    expect(toast.success).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalled()
    expect(button('Send order').disabled).toBe(false)
  })

  it('copies a previous order without reusing its line ids', async () => {
    state.rows.orders = [order]
    state.rows.order_items = [{ id: 'old-line', order_id: 'old', vegetable_id: 'potato', name_en: 'Potato', quantity: 5, unit: 'daari' }]
    await render(formRoutes, '/order/new')
    await click(button('Repeat last order'))
    await click(button('Send order'))
    const payload = state.repo.createOrder.mock.calls[0][0]
    expect(payload.items[0]).toMatchObject({ vegetable_id: 'potato', quantity: '5', unit: 'daari' })
    expect(payload.items[0].id).toBeUndefined()
    expect(payload.note).toBe('Bring early')
  })

  it('requires confirmation before cancelling a sent order', async () => {
    state.rows.orders = [order]
    await render(formRoutes, '/order/old')
    await click(button('Cancel order'))
    expect(state.repo.cancelOwnOrder).not.toHaveBeenCalled()
    await click(buttons().filter(node => node.textContent === 'Cancel order').at(-1))
    expect(state.repo.cancelOwnOrder).toHaveBeenCalledWith('old')
  })
})

it('tries sync before warning about waiting work at sign out', async () => {
  state.sync.syncNow.mockResolvedValue({ state: 'offline', pending: 2 })
  await render(<Account />)
  await click(button('Sign out'))
  expect(state.sync.syncNow).toHaveBeenCalledTimes(1)
  expect(state.signOut).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain('It stays on this phone')
  await click(buttons().filter(node => node.textContent === 'Sign out').at(-1))
  expect(state.signOut).toHaveBeenCalledTimes(1)
})

it('uses ledger allocations so a paid old invoice is never shown overdue', async () => {
  state.rows.invoices = [
    { id: 'first', salesman_id: 'ali', invoice_no: 'A-1', status: 'sent', invoice_date: '2020-01-01', due_date: '2020-01-05', items_total: 100 },
    { id: 'second', salesman_id: 'ali', invoice_no: 'A-2', status: 'sent', invoice_date: '2020-01-02', due_date: '2020-01-06', items_total: 100 },
  ]
  state.rows.payments = [{ id: 'payment', salesman_id: 'ali', amount: 100 }]
  await render(<Invoices />)
  const first = host.querySelector('a[href="/invoices/first"]')
  expect(first.textContent).toContain('Paid')
  expect(first.textContent).not.toContain('Overdue')
  expect(host.querySelector('a[href="/invoices/second"]').textContent).toContain('Overdue')
})

it('does not toast the first pull or read alerts, but opens a fresh unread alert', async () => {
  state.sync.lastSyncedAt = null
  state.sync.state = 'syncing'
  await rerenderWatcher()
  state.rows.notifications = [notification('old', { created_at: '2000-01-01T10:00:00Z' })]
  state.sync.lastSyncedAt = '2026-12-17T10:00:00Z'
  state.sync.state = 'synced'
  await rerenderWatcher()
  expect(toast).not.toHaveBeenCalled()
  state.rows.notifications = [...state.rows.notifications, notification('new'), notification('read', { read_at: 'now' })]
  await rerenderWatcher()
  expect(toast).toHaveBeenCalledTimes(1)
  const action = toast.mock.calls[0][1].action
  await act(async () => { await action.onClick() })
  expect(state.repo.markNotificationsRead).toHaveBeenCalledWith(['new'])
})

it('announces a newly created alert during the first sync without replaying history', async () => {
  state.sync.lastSyncedAt = null
  state.sync.state = 'syncing'
  await rerenderWatcher()
  state.rows.notifications = [notification('history', { created_at: '2000-01-01T10:00:00Z' }), notification('live', { created_at: new Date(Date.now() + 1000).toISOString() })]
  await rerenderWatcher()
  expect(toast).toHaveBeenCalledTimes(1)
})

it('keeps an alert unread and reports a failure when marking read fails', async () => {
  state.rows.notifications = [notification('alert')]
  state.repo.markNotificationsRead.mockRejectedValue(new Error('disk full'))
  await render(<Alerts />)
  await click(button('Your order was accepted'))
  expect(state.repo.markNotificationsRead).toHaveBeenCalledWith(['alert'])
  expect(host.textContent).toContain('Unread')
  expect(toast.error).toHaveBeenCalled()
})
