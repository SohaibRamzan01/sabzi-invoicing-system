// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { StrictMode, act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AuthProvider, useAuth } from '../../src/auth/AuthProvider.jsx'
import { createDb } from '../../src/db/schema.js'
import { createRepo } from '../../src/db/repo.js'
import { RemoteError } from '../../src/db/remote/errors.js'
import { DataProvider, useRepo, useRows, useSync, useManageSalesman } from '../../src/db/DataProvider.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
let root, element, auth
const id = 'auth-test-salesman'
const profile = { id, role: 'salesman', salesman_id: 'ali', username: 'ali', display_name: 'Ali Traders', is_active: true }
function Probe() {
  const value = useAuth()
  useEffect(() => { auth = value }, [value])
  return <span>{value.status}</span>
}
const mount = async (remote, content = <Probe />) => {
  element = document.createElement('div')
  document.body.append(element)
  root = createRoot(element)
  await act(async () => {
    root.render(<StrictMode><AuthProvider remote={remote}>{content}</AuthProvider></StrictMode>)
  })
  for (let attempt = 0; auth?.status === 'loading' && attempt < 100; attempt++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
  }
}
beforeEach(() => { localStorage.clear() })
afterEach(async () => {
  if (root) await act(async () => root.unmount())
  root = null
  element?.remove()
  await createDb(id).delete()
})
function remote(overrides = {}) {
  return { configured: true, getSession: vi.fn(async () => ({ userId: id })), getProfile: vi.fn(async () => profile),
    signIn: vi.fn(async () => ({ userId: id })), signOut: vi.fn(async () => {}), onSignedOut: () => () => {}, ...overrides }
}
it('opens a cached profile offline in StrictMode and retains unsent data on sign-out', async () => {
  localStorage.setItem(`sabzi.profile:${id}`, JSON.stringify(profile))
  const db = createDb(id)
  await db.vegetables.put({ id: 'potato', name_en: 'Potato', default_unit: 'kg' })
  const repo = createRepo({ db, user: { role: 'salesman', salesmanId: 'ali' } })
  await repo.createOrder({ items: [{ vegetableId: 'potato', quantity: 5, unit: 'kg' }] })
  const service = remote({ getProfile: vi.fn(async () => { throw new RemoteError('network', 'offline') }) })
  await mount(service)
  expect(auth.status).toBe('ready')
  expect(auth.user).toMatchObject({ id, role: 'salesman', salesmanId: 'ali' })
  await act(async () => { await auth.signOut() })
  expect(auth.status).toBe('signedOut')
  expect(await db.outbox.count()).toBe(2)
  db.close()
})
it('maps usernames to email, preserves email identifiers and returns actionable login errors', async () => {
  const service = remote({ getSession: async () => null })
  await mount(service)
  await act(async () => { expect(await auth.signIn('ALI', 'password')).toEqual({ ok: true }) })
  expect(service.signIn).toHaveBeenLastCalledWith({ email: 'ali@sabzi.local', password: 'password' })
  await act(async () => { await auth.signIn('owner@example.com', 'password') })
  expect(service.signIn).toHaveBeenLastCalledWith({ email: 'owner@example.com', password: 'password' })
  for (const [kind, code, expected] of [['network', 'network', 'offline'], ['auth', 'invalid_credentials', 'wrong'], ['auth', 'user_banned', 'blocked'], ['server', '500', 'other']]) {
    service.signIn.mockRejectedValueOnce(new RemoteError(kind, code))
    await act(async () => { expect(await auth.signIn('ali', 'bad')).toEqual({ ok: false, code: expected }) })
  }
})
it('handles a missing profile as blocked and removes the cached database', async () => {
  const db = createDb(id)
  await db.sync_state.put({ key: 'test', value: true })
  db.close()
  await mount(remote({ getProfile: async () => null }))
  expect(auth.status).toBe('signedOut')
  expect(auth.signedOutReason).toBe('blocked')
})
it('shows unconfigured without attempting auth', async () => {
  await mount({ configured: false })
  expect(auth.status).toBe('unconfigured')
})

it('mounts the data hooks, hides tombstones and synchronizes local writes automatically', async () => {
  let data
  function DataProbe() {
    const repo = useRepo()
    const rows = useRows('vegetables')
    const sync = useSync()
    const manage = useManageSalesman()
    useEffect(() => { data = { repo, rows, sync, manage } }, [repo, rows, sync, manage])
    return null
  }
  const timestamp = new Date().toISOString()
  const tables = {
    salesmen: [{ id: 'ali', name_en: 'Ali Traders', updated_at: timestamp }],
    vegetables: [{ id: 'potato', name_en: 'Potato', default_unit: 'kg', updated_at: timestamp },
      { id: 'removed', deleted_at: timestamp, updated_at: timestamp }]
  }
  const service = remote({
    pull: vi.fn(async table => tables[table] || []),
    upsert: vi.fn(async (table, rows) => { tables[table] = rows.map(row => ({ ...row, updated_at: timestamp })) }),
    subscribe: () => () => {},
    manageSalesman: vi.fn(async () => ({ ok: true }))
  })
  await mount(service, <><Probe /><DataProvider remote={service}><DataProbe /></DataProvider></>)
  const waitFor = async predicate => {
    for (let attempt = 0; !predicate() && attempt < 200; attempt++) {
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
    }
    expect(predicate()).toBe(true)
  }
  await waitFor(() => data?.sync.state === 'synced' && data.rows?.length === 1)
  expect(data.rows[0].id).toBe('potato')
  await act(async () => { await data.repo.createOrder({ items: [{ vegetableId: 'potato', quantity: 5, unit: 'kg' }] }) })
  await waitFor(() => service.upsert.mock.calls.some(([table]) => table === 'order_items') && data.sync.pending === 0 && data.sync.state === 'synced')
  expect(data.sync.state).toBe('synced')
})
