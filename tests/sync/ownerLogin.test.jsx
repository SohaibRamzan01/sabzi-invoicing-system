// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest'
import { createDevService } from '../../scripts/dev-service.mjs'
import { AuthProvider, useAuth } from '../../src/auth/AuthProvider.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
let service, root, auth
function Probe() {
  const value = useAuth()
  useEffect(() => { auth = value }, [value])
  return null
}
const open = async () => {
  root = createRoot(document.createElement('div'))
  await act(async () => { root.render(<AuthProvider remote={service.remote()}><Probe /></AuthProvider>) })
}
const run = async fn => { let value; await act(async () => { value = await fn() }); return value }
beforeAll(async () => { service = await createDevService() })
afterEach(async () => { await act(async () => root.unmount()) })
afterAll(async () => { await service.db.close() })

it('signs the owner in by username or email and applies login changes', async () => {
  await open()
  expect(await run(() => auth.signIn('admin', 'bad-password'))).toEqual({ ok: false, code: 'wrong' })
  expect(await run(() => auth.signIn('nobody', 'admin1234'))).toEqual({ ok: false, code: 'wrong' })
  expect(await run(() => auth.signIn('ADMIN', 'admin1234'))).toEqual({ ok: true })
  expect(auth.user.role).toBe('admin')

  const change = values => run(() => auth.updateLogin({ currentPassword: 'admin1234', username: 'admin', password: '', ...values }))
  expect(await change({ currentPassword: 'nope', username: 'boss' })).toEqual({ ok: false, code: 'wrong_password' })
  expect(await change({ username: 'ali' })).toEqual({ ok: false, code: 'username_taken' })
  expect(await change({ password: 'admin1234' })).toEqual({ ok: false, code: 'same_password' })
  expect(auth.user.username).toBe('admin')
  expect(await change({ username: 'boss', password: 'new-pass-99' })).toEqual({ ok: true })
  expect(auth.user.username).toBe('boss')

  await run(() => auth.signOut())
  expect(await run(() => auth.signIn('admin', 'new-pass-99'))).toEqual({ ok: false, code: 'wrong' })
  expect(await run(() => auth.signIn('boss', 'admin1234'))).toEqual({ ok: false, code: 'wrong' })
  expect(await run(() => auth.signIn('boss', 'new-pass-99'))).toEqual({ ok: true })
  await run(() => auth.signOut())
  expect(await run(() => auth.signIn('owner@example.com', 'new-pass-99'))).toEqual({ ok: true })
})

it('does not let a salesman use the owner login path', async () => {
  await open()
  expect(await run(() => auth.signIn('ali', 'ali12345'))).toEqual({ ok: true })
  expect(await run(() => auth.updateLogin({ currentPassword: 'ali12345', username: 'ali2', password: '' }))).toEqual({ ok: false, code: 'forbidden' })
})
