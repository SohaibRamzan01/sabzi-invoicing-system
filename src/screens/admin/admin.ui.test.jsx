// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { Suspense, act } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, useRoutes } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDb } from '@/db/schema'
import { createRepo } from '@/db/repo'
import { I18nProvider } from '@/i18n'
import { addDays, todayString } from '@/lib/dates'
import routes from './routes'
import en from '@/i18n/admin/en'
import ur from '@/i18n/admin/ur'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const state = vi.hoisted(() => ({ db: null, repo: null, manage: null, sync: null, signOut: null, updateLogin: null }))
vi.mock('@/db/DataProvider', () => ({
  useDb: () => state.db,
  useRows: table => useLiveQuery(() => state.db[table].filter(row => !row.deleted_at).toArray(), [table, state.db]),
  useLive: (query, deps) => useLiveQuery(query, deps),
  useRepo: () => state.repo,
  useManageSalesman: () => state.manage,
  useSync: () => state.sync,
}))
vi.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ user: { username: 'admin' }, signOut: state.signOut, updateLogin: state.updateLogin }) }))
vi.mock('@/lib/share', () => ({ openWhatsApp: vi.fn(), shareImage: vi.fn(async () => 'cancelled'), saveImage: vi.fn(async () => 'downloaded'), printElement: vi.fn(async () => {}) }))
let root, host
const today = todayString()
const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
const flush = async () => { for (let index = 0; index < 5; index++) await act(async () => { await sleep(10) }) }
function Screen() { return <><nav><Link to="/mandi">Market navigation</Link></nav>{useRoutes(routes)}</> }
const mount = async (path = '/', language = 'en') => {
  if (root) await act(async () => root.unmount())
  host?.remove()
  localStorage.setItem('sabzi_lang', language)
  window.history.replaceState({ idx: 0 }, '', `/#${path}`)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => { root.render(<I18nProvider><HashRouter><Suspense fallback={<p>Loading test</p>}><Screen /></Suspense></HashRouter></I18nProvider>) })
  await flush()
  for (let index = 0; !host.querySelector('h1') && index < 30; index++) await flush()
}
const click = async (text, selector = 'button, a') => {
  const button = [...document.querySelectorAll(selector)].find(element => element.textContent.trim() === text)
  expect(button, `Control ${text}`).toBeTruthy()
  await act(async () => { button.click() })
  await flush()
}
const field = label => {
  const target = [...document.querySelectorAll('label')].find(element => element.textContent.trim() === label)
  expect(target, `Field ${label}`).toBeTruthy()
  return document.getElementById(target.htmlFor)
}
const fill = async (label, value) => {
  const input = field(label)
  const prototype = input.tagName === 'SELECT' ? HTMLSelectElement.prototype : input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  await act(async () => { Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, value); input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })) })
  await flush()
}

beforeEach(async () => {
  localStorage.clear()
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  state.db = createDb(`admin-ui-${crypto.randomUUID()}`)
  state.repo = createRepo({ db: state.db, user: { role: 'admin' } })
  state.manage = vi.fn(async () => ({ ok: false, code: 'offline' }))
  state.sync = { state: 'offline', pending: 0, lastSyncedAt: null, syncNow: vi.fn(async () => ({ state: 'offline', pending: 0 })) }
  state.signOut = vi.fn(async () => {})
  await state.db.sync_state.put({ key: 'deviceCode', value: 'T1' })
  await state.repo.saveSalesman({ id: 'ali', name_en: 'Ali Traders', name_ur: 'علی ٹریڈرز', phone: '03001234567', opening_balance: 2000 })
  await state.repo.saveVegetable({ id: 'potato', name_en: 'Potato', name_ur: 'آلو', default_unit: 'kg' })
  await state.repo.saveSettings({ default_due_days: 5, default_invoice_margin: 12, default_shop_margin: 20 })
  await state.repo.saveBusiness({ name_en: 'Vegetable Shop', name_ur: 'سبزی کی دکان' })
  for (let index = 1; index <= 7; index++) await state.repo.savePurchase({ id: `history-${index}`, vegetableId: 'potato', purchaseDate: addDays(today, -index), unit: 'daari', quantity: 1, pricePerUnit: 500 })
})
afterEach(async () => {
  if (root) await act(async () => root.unmount())
  root = null
  host?.remove()
  document.body.innerHTML = ''
  await state.db.delete()
  vi.unstubAllGlobals()
})

describe('admin routes and public output', () => {
  it.each(['en', 'ur'])('renders every list screen with %s translations and working navigation buttons', async language => {
    const dictionary = language === 'en' ? en : ur
    for (const path of ['/', '/orders', '/mandi', '/rates', '/rates/print', '/invoices', '/invoices/new', '/salesmen', '/salesmen/ali', '/sabzi', '/settings', '/more', '/import']) {
      await mount(path, language)
      expect(host.querySelector('h1'), path).toBeTruthy()
      expect(host.textContent, path).not.toMatch(/admin\.[A-Za-z]/)
      expect(host.querySelector('h1').textContent, path).not.toBe('Loading test')
      expect(host.querySelectorAll('button.bg-accent').length, path).toBeLessThanOrEqual(1)
    }
    expect(host.textContent).toContain(dictionary['admin.import'])
  })

  it('keeps costs and margins out of the rendered rate sheet and receipt', async () => {
    const invoice = await state.repo.saveInvoice({ salesmanId: 'ali', invoiceDate: today, cashPaid: 50, lines: [{ vegetableId: 'potato', name_en: 'Potato', quantity: 5, unit: 'kg', pricePerUnit: 100, marginPercent: 12 }], send: true })
    await mount(`/invoices/${invoice.id}`)
    const receipt = host.querySelector('#admin-receipt')
    expect(receipt).toBeTruthy()
    expect(receipt.textContent).not.toMatch(/Mandi|profit|percentage|margin/i)
    expect(host.querySelector('details').open).toBe(false)
    await mount('/rates/print')
    expect(host.querySelector('#admin-rate-sheet').textContent).not.toMatch(/Mandi|profit|percentage|margin/i)
  })

  it('remembers the profit eye on this device', async () => {
    await mount()
    expect(host.querySelector('[aria-label="Show profit"]')).toBeTruthy()
    await click('', '[aria-label="Show profit"]')
    expect(localStorage.getItem('sabzi.admin.profitVisible')).toBe('true')
    await mount()
    expect(host.querySelector('[aria-label="Hide profit"]')).toBeTruthy()
  })
})

describe('admin money and editing flows', () => {
  it('shows converted history above the purchase price and saves only once on two fast taps', async () => {
    await mount('/mandi?add=1')
    await fill('Sabzi', 'potato')
    await fill('Unit', 'daari')
    const dialog = document.querySelector('[role=dialog]')
    expect(dialog.textContent).toContain('Rs. 100')
    expect(dialog.textContent).toContain('Rs. 500')
    expect(dialog.querySelector('polyline')).toBeTruthy()
    await fill('Price of one Dhari', '540')
    await fill('Quantity', '2')
    expect(dialog.textContent).toContain('8% above your 7-day average')
    const save = [...dialog.querySelectorAll('button')].find(element => element.textContent === 'Save purchase')
    await act(async () => { save.click(); save.click() })
    await flush()
    expect(await state.db.purchases.filter(row => row.purchase_date === today).count()).toBe(1)
    expect((await state.db.purchases.filter(row => row.purchase_date === today).first()).cost_per_base).toBe(108)
  })

  it('prefills an order, moves an untouched due date, then issues the bill and cash payment', async () => {
    const salesmanRepo = createRepo({ db: state.db, user: { role: 'salesman', salesmanId: 'ali' } })
    const order = await salesmanRepo.createOrder({ items: [{ vegetableId: 'potato', name_en: 'Potato', quantity: 3, unit: 'daari' }] })
    await mount(`/invoices/new?order=${order.id}`)
    expect(host.textContent).toContain('3')
    expect(host.textContent).toContain('Dhari')
    await fill('Bill date', addDays(today, 1))
    expect(field('Payment due date').value).toBe(addDays(today, 6))
    await fill('Cash received now', '200')
    await click('Send bill')
    expect(await state.db.invoices.count()).toBe(1)
    const invoice = await state.db.invoices.toCollection().first()
    expect(invoice).toMatchObject({ status: 'sent', items_total: 1680, previous_balance: 2000, cash_paid: 200 })
    expect((await state.db.orders.get(order.id)).status).toBe('billed')
    expect(await state.db.payments.count()).toBe(1)
    expect(host.querySelector('#admin-receipt')).toBeTruthy()
  })

  it('keeps invoice changes after rejecting navigation', async () => {
    await mount('/invoices/new?salesman=ali')
    await fill('Note', 'Keep this text')
    await click('Market navigation', 'a')
    expect(document.querySelector('[role=alertdialog]')).toBeTruthy()
    expect(window.location.hash).toContain('/invoices/new')
    await click('Cancel', '[role=alertdialog] button')
    expect(field('Note').value).toBe('Keep this text')
    await click('Market navigation', 'a')
    await click('Leave without saving', '[role=alertdialog] button')
    expect(window.location.hash).toBe('#/mandi')
  })

  it('shows a missing-price line before it can be sent', async () => {
    await state.db.purchases.clear()
    const salesmanRepo = createRepo({ db: state.db, user: { role: 'salesman', salesmanId: 'ali' } })
    const order = await salesmanRepo.createOrder({ items: [{ vegetableId: 'potato', name_en: 'Potato', quantity: 2, unit: 'kg' }] })
    await mount(`/invoices/new?order=${order.id}`)
    await click('Send bill')
    expect(document.querySelector('[role=dialog]')).toBeTruthy()
    expect(host.textContent).toContain('Enter a price for Potato')
    expect(await state.db.invoices.count()).toBe(0)
  })

  it('keeps the editor mounted while native Back waits for an answer', async () => {
    await mount('/')
    await click('New invoice', 'a')
    await fill('Note', 'Still here after Back')
    await act(async () => { window.history.back(); await sleep(30) })
    await flush()
    expect(document.querySelector('[role=alertdialog]')).toBeTruthy()
    expect(field('Note').value).toBe('Still here after Back')
    await click('Cancel', '[role=alertdialog] button')
    expect(window.location.hash).toContain('/invoices/new')
    await act(async () => { window.history.back(); await sleep(30) })
    await flush()
    await click('Leave without saving', '[role=alertdialog] button')
    expect(window.location.hash).toBe('#/')
    expect(host.querySelector('h1').textContent).toBe('Home')
  })

  it('explains offline login changes next to the form', async () => {
    await mount('/salesmen/ali')
    await click('Details')
    await fill('Login name', 'shopkeeper')
    await fill('Password', 'password1234')
    await click('Create login')
    expect(host.textContent).toContain('Changing a login needs internet')
    expect(field('Password').value).toBe('password1234')
  })

  it('tries sync before confirming sign-out with waiting rows', async () => {
    state.sync.syncNow.mockResolvedValue({ state: 'offline', pending: 4 })
    await mount('/settings')
    await click('Sign out')
    expect(state.sync.syncNow).toHaveBeenCalledOnce()
    expect(state.signOut).not.toHaveBeenCalled()
    expect(document.querySelector('[role=alertdialog]').textContent).toContain('same account')
    await click('Sign out', '[role=alertdialog] button')
    expect(state.signOut).toHaveBeenCalledOnce()
  })

  it('switches the language from the top of Settings without saving', async () => {
    await mount('/settings')
    const headings = [...host.querySelectorAll('h2')].map(node => node.textContent)
    expect(headings.slice(0, 2)).toEqual(['Language', 'Change username or password'])
    await click('اردو')
    expect(host.textContent).toContain(ur['admin.myLogin'])
    expect(localStorage.getItem('sabzi_lang')).toBe('ur')
    expect(host.textContent).not.toContain(ur['admin.unsavedTitle'])
  })

  it('changes the owner login only after checking the form', async () => {
    state.updateLogin = vi.fn(async () => ({ ok: false, code: 'wrong_password' }))
    await mount('/settings')
    await click('Save username and password')
    expect(host.textContent).toContain('Change the username or enter a new password first.')
    await fill('Username', 'Boss')
    await fill('New password', 'fresh-pass-1')
    await fill('Repeat new password', 'fresh-pass-2')
    await fill('Current password', 'old-pass-1')
    await click('Save username and password')
    expect(host.textContent).toContain('The two new passwords do not match.')
    expect(state.updateLogin).not.toHaveBeenCalled()
    await fill('Repeat new password', 'fresh-pass-1')
    await click('Save username and password')
    expect(state.updateLogin).toHaveBeenCalledWith({ currentPassword: 'old-pass-1', username: 'boss', password: 'fresh-pass-1' })
    expect(host.textContent).toContain('The current password is wrong.')
    expect(field('New password').value).toBe('fresh-pass-1')
    state.updateLogin.mockResolvedValue({ ok: true })
    await click('Save username and password')
    expect(field('Current password').value).toBe('')
    expect(field('New password').value).toBe('')
  })
})
