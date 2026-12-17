import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

const source = readFileSync(new URL('../../../public/sw.js', import.meta.url), 'utf8')
function worker({ fetch = vi.fn(), cached } = {}) {
  const handlers = {}
  const put = vi.fn()
  const caches = { match: vi.fn(async () => cached), open: vi.fn(async () => ({ put })) }
  runInNewContext(source, { URL, self: { location: { origin: 'https://sabzi.test' }, addEventListener: (type, fn) => { handlers[type] = fn } }, caches, fetch })
  const event = request => {
    const work = []
    const value = { request: { method: 'GET', mode: 'cors', ...request }, respondWith: vi.fn(), waitUntil: promise => { work.push(promise) } }
    handlers.fetch(value)
    return { ...value, work }
  }
  return { event, caches, put }
}

it('never intercepts Supabase, other origins, writes or application data', () => {
  const { event } = worker()
  for (const request of [
    { url: 'https://project.supabase.co/rest/v1/orders' },
    { url: 'https://other.test/icon.png' },
    { url: 'https://sabzi.test/rest/v1/orders' },
    { url: 'https://sabzi.test/api/orders.json' },
    { url: 'https://sabzi.test/pull' },
    { url: 'https://sabzi.test/index.html', method: 'POST' },
  ]) expect(event(request).respondWith).not.toHaveBeenCalled()
})

it('saves navigations under the same shell key used for offline fallback', async () => {
  const copy = { html: true }
  const response = { status: 200, clone: () => copy }
  const { event, put } = worker({ fetch: vi.fn(async () => response) })
  const request = event({ url: 'https://sabzi.test/', mode: 'navigate' })
  expect(await request.respondWith.mock.calls[0][0]).toBe(response)
  await Promise.all(request.work)
  expect(put).toHaveBeenCalledWith('/index.html', copy)
})

it('opens the saved shell while offline', async () => {
  const cached = { saved: true }
  const { event, caches } = worker({ fetch: vi.fn(async () => { throw new Error('offline') }), cached })
  const request = event({ url: 'https://sabzi.test/', mode: 'navigate' })
  expect(await request.respondWith.mock.calls[0][0]).toBe(cached)
  expect(caches.match).toHaveBeenCalledWith('/index.html')
})
