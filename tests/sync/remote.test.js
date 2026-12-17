import { afterEach, expect, it, vi } from 'vitest'
import { createDevRemote } from '../../src/db/remote/devRemote.js'
import { RemoteError, remoteError } from '../../src/db/remote/errors.js'
import { createSupabaseRemote } from '../../src/db/remote/supabaseRemote.js'

const sdk = vi.hoisted(() => ({ from: vi.fn(), auth: { getSession: vi.fn() }, functions: { invoke: vi.fn() } }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => sdk }))

afterEach(() => { vi.unstubAllGlobals() })
it.each([
  [{ code: '42501' }, undefined, 'rejected'],
  [{ code: '42501' }, 401, 'auth'],
  [{ code: '42501' }, 403, 'rejected'],
  [{ code: '23503' }, undefined, 'rejected'],
  [{ code: '22023' }, undefined, 'rejected'],
  [{ code: 'invalid_username' }, 400, 'rejected'],
  [{ code: 'invalid_credentials' }, 400, 'auth'],
  [{ message: 'Too many requests' }, 429, 'server'],
  [{ message: 'Unavailable' }, 503, 'server'],
  [new TypeError('Failed to fetch'), undefined, 'network']
])('classifies transport and database failures (%j)', (error, status, kind) => {
  const normalized = remoteError(error, status)
  expect(normalized).toBeInstanceOf(RemoteError)
  expect(normalized.kind).toBe(kind)
  expect(remoteError(normalized)).toBe(normalized)
})

it('keeps independent tab sessions and opens the stored session without a network request', async () => {
  const storage = () => {
    const data = new Map()
    return { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) }
  }
  const fetcher = vi.fn(async (_url, options) => ({ ok: true, json: async () => ({ userId: JSON.parse(options.body).email, token: `token-${JSON.parse(options.body).email}` }) }))
  vi.stubGlobal('fetch', fetcher)
  const oneStorage = storage()
  const one = createDevRemote('http://localhost:8787', oneStorage)
  const two = createDevRemote('http://localhost:8787', storage())
  await one.signIn({ email: 'admin', password: 'a' })
  await two.signIn({ email: 'ali', password: 'b' })
  fetcher.mockRejectedValue(new TypeError('Offline'))
  const calls = fetcher.mock.calls.length
  expect(await one.getSession()).toEqual({ userId: 'admin' })
  expect(await two.getSession()).toEqual({ userId: 'ali' })
  expect(await createDevRemote('http://localhost:8787', oneStorage).getSession()).toEqual({ userId: 'admin' })
  expect(fetcher).toHaveBeenCalledTimes(calls)
  await expect(one.pull('orders', {})).rejects.toMatchObject({ kind: 'network' })
  await one.signOut()
  expect(await one.getSession()).toBeNull()
  expect(await two.getSession()).toEqual({ userId: 'ali' })
})

it('preserves PostgREST HTTP status when classifying validation failures', async () => {
  sdk.auth.getSession.mockResolvedValue({ data: { session: { access_token: 'x' } }, error: null })
  const upsert = vi.fn(async () => ({ data: null, error: { code: 'PGRST204', message: 'Unknown column' }, status: 400 }))
  sdk.from.mockReturnValue({ upsert })
  const remote = createSupabaseRemote('https://example.supabase.co', 'test-key')
  await expect(remote.upsert('orders', [{ id: 'one' }])).rejects.toMatchObject({ kind: 'rejected', code: 'PGRST204' })
  expect(upsert).toHaveBeenCalledWith([{ id: 'one' }], { defaultToNull: false })
})

it('opens a persisted Supabase session without attempting token refresh', async () => {
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ user: { id: 'offline-user' } }) })
  const remote = createSupabaseRemote('https://example.supabase.co', 'test-key')
  sdk.auth.getSession.mockClear()
  expect(await remote.getSession()).toEqual({ userId: 'offline-user' })
  expect(sdk.auth.getSession).not.toHaveBeenCalled()
})

it('reads Edge Function JSON errors instead of losing their validation codes', async () => {
  sdk.functions.invoke.mockResolvedValue({ error: { context: { status: 400, json: async () => ({ code: 'invalid_password', message: 'Password too short' }) } } })
  const remote = createSupabaseRemote('https://example.supabase.co', 'test-key')
  await expect(remote.manageSalesman({ action: 'reset' })).rejects.toMatchObject({ kind: 'rejected', code: 'invalid_password' })
})

it.each([
  [{ name: 'AuthRetryableFetchError', message: 'Failed to fetch' }, 'network'],
  [{ name: 'AuthApiError', code: 'refresh_token_not_found', message: 'gone' }, 'auth'],
  [null, 'auth']
])('never sends data without a valid login (%j)', async (error, kind) => {
  const upsert = vi.fn()
  sdk.from.mockReturnValue({ upsert })
  sdk.auth.getSession.mockResolvedValue({ data: { session: null }, error })
  const remote = createSupabaseRemote('https://example.supabase.co', 'test-key')
  await expect(remote.upsert('invoices', [{ id: 'one' }])).rejects.toMatchObject({ kind })
  expect(upsert).not.toHaveBeenCalled()
})
