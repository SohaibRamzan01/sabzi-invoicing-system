import { liveQuery } from 'dexie'
import { SYNC_TABLES, cleanRow } from './schema.js'
import { remoteError } from './remote/errors.js'
import { newId } from './repo.js'

export function createSync({ db, remote, role, onSignedOut = () => {} }) {
  let snapshot = { state: 'offline', pending: 0, lastSyncedAt: null }
  const listeners = new Set()
  let running = null
  let again = false
  let started = false
  let stopped = false
  let blocked = false
  let debounce, retry, interval, localSubscription, unsubscribe
  let delay = 5000
  const emit = patch => {
    if (!Object.entries(patch).some(([key, value]) => snapshot[key] !== value)) return
    snapshot = { ...snapshot, ...patch }
    listeners.forEach(cb => cb())
  }
  const schedule = () => {
    if (!started || stopped) return
    clearTimeout(debounce)
    debounce = setTimeout(() => { void syncNow() }, 400)
  }
  const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden'
  const trigger = () => { if (visible()) void syncNow() }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  async function remove(entries, error) {
    await db.transaction('rw', db.outbox, db.sync_errors, async () => {
      for (const entry of entries) {
        if (!same(await db.outbox.get(entry.seq), entry)) continue
        if (error) await db.sync_errors.add({ table: entry.table, row_id: entry.row_id, entry, code: error.code, message: error.message, failed_at: new Date().toISOString() })
        await db.outbox.delete(entry.seq)
      }
    })
  }
  async function restore(table, id) {
    if (!db[table]) return
    let afterId
    let found
    do {
      const rows = await remote.pull(table, { afterId, limit: 500 })
      if (stopped) return
      found = rows.find(row => row.id === id)
      if (found || rows.length < 500) break
      afterId = rows.at(-1)
    } while (!stopped)
    await db.transaction('rw', db[table], db.outbox, async () => {
      if (await db.outbox.where('[table+row_id]').equals([table, id]).count()) return
      if (found) await db[table].put(found)
      else await db[table].delete(id)
    })
  }
  async function send(entries) {
    const first = entries[0]
    try {
      if (first.kind === 'rpc') await remote.rpc(first.name, first.args)
      else {
        const latest = new Map()
        for (const entry of entries) latest.set(entry.row_id, entry.row || await db[entry.table].get(entry.row_id))
        const rows = [...latest.values()].filter(Boolean).map(row => cleanRow(first.table, row))
        if (rows.length) await remote.upsert(first.table, rows)
      }
    } catch (cause) {
      const error = remoteError(cause)
      if (error.kind !== 'rejected') throw error
      if (new Set(entries.map(entry => entry.row_id)).size > 1) {
        // Split by row, retaining all revisions of that row in their original segment.
        const ids = [...new Set(entries.map(entry => entry.row_id))]
        for (const id of ids) await send(entries.filter(entry => entry.row_id === id))
        return
      }
      // Persist the rejection before refetching. A failed refetch is retried next run.
      await db.sync_state.put({ key: `restore:${first.table}:${first.row_id}`, table: first.table, rowId: first.row_id })
      await remove(entries, error)
      await restore(first.table, first.row_id)
      await db.sync_state.delete(`restore:${first.table}:${first.row_id}`)
      return
    }
    await remove(entries)
  }
  async function pull() {
    for (const { name, roles } of SYNC_TABLES) {
      if (!roles.includes(role) || stopped) continue
      const key = `cursor:${name}`
      const cursor = (await db.sync_state.get(key))?.value
      const since = cursor ? new Date(new Date(cursor).getTime() - 120000).toISOString() : undefined
      let afterId
      let high = cursor
      do {
        const rows = await remote.pull(name, { since, afterId, limit: 500 })
        if (stopped) return
        await db.transaction('rw', db[name], db.outbox, db.sync_state, async () => {
          const pending = new Set((await db.outbox.where('table').equals(name).toArray()).map(row => row.row_id))
          for (const row of rows) {
            if (!pending.has(row.id)) await db[name].put(row)
            if (!high || row.updated_at > high) high = row.updated_at
          }
          if (high) await db.sync_state.put({ key, value: high })
        })
        if (rows.length < 500) break
        afterId = rows.at(-1)
      } while (!stopped)
    }
  }
  async function run() {
    emit({ state: 'syncing', pending: await db.outbox.count() })
    try {
      const session = await remote.getSession()
      if (!session) {
        onSignedOut('signedOut')
        return
      }
      const profile = await remote.getProfile(session.userId)
      if (stopped) return
      // Only a salesman's phone is ever wiped. The admin's phone may hold the only copy of unsent bills.
      if (!profile && role === 'admin') {
        onSignedOut('signedOut')
        return
      }
      if (!profile || (role === 'salesman' && (!profile.is_active || profile.deleted_at))) {
        blocked = true
        stop()
        await db.delete()
        onSignedOut('blocked')
        return
      }
      if (role === 'admin' && !(await db.sync_state.get('deviceCode'))?.value) {
        let deviceId = (await db.sync_state.get('deviceId'))?.value
        if (!deviceId) {
          deviceId = newId()
          await db.sync_state.put({ key: 'deviceId', value: deviceId })
        }
        const code = await remote.rpc('register_device', { p_device_id: deviceId })
        await db.sync_state.put({ key: 'deviceCode', value: code })
      }
      for (const job of await db.sync_state.toArray()) {
        if (job.key.startsWith('restore:')) {
          await restore(job.table, job.rowId)
          await db.sync_state.delete(job.key)
        }
      }
      const pending = await db.outbox.orderBy('seq').toArray()
      for (let index = 0; index < pending.length && !stopped;) {
        const entries = [pending[index++]]
        if (entries[0].kind !== 'rpc') {
          while (index < pending.length && entries.length < 500 && pending[index].kind !== 'rpc' && pending[index].table === entries[0].table) entries.push(pending[index++])
        }
        await send(entries)
      }
      if (stopped) return
      await pull()
      delay = 5000
      clearTimeout(retry)
      emit({ state: 'synced', pending: await db.outbox.count(), lastSyncedAt: new Date().toISOString() })
    } catch (cause) {
      if (stopped) return
      const error = remoteError(cause)
      if (error.kind === 'auth') onSignedOut('signedOut')
      emit({ state: error.kind === 'network' ? 'offline' : 'error', pending: await db.outbox.count() })
      clearTimeout(retry)
      if (started) retry = setTimeout(() => { void syncNow() }, delay)
      delay = Math.min(delay * 2, 300000)
    }
  }
  function syncNow() {
    if (running) {
      if (!stopped) again = true
      return running
    }
    if (blocked || stopped) return Promise.resolve(snapshot)
    running = (async () => {
      do {
        again = false
        await run()
      } while (again && !stopped)
      return snapshot
    })().finally(() => { running = null })
    return running
  }
  function start() {
    if (started || blocked) return
    stopped = false
    started = true
    localSubscription = liveQuery(() => db.outbox.toArray()).subscribe({
      next(rows) {
        emit({ pending: rows.length })
        if (rows.length) schedule()
      },
      error() { /* Closing/deleting a database ends its live query. */ }
    })
    unsubscribe = remote.subscribe(schedule)
    globalThis.window?.addEventListener('online', trigger)
    globalThis.document?.addEventListener('visibilitychange', trigger)
    interval = setInterval(trigger, 60000)
    void syncNow()
  }
  function stop() {
    stopped = true
    started = false
    again = false
    clearTimeout(debounce)
    clearTimeout(retry)
    clearInterval(interval)
    localSubscription?.unsubscribe()
    unsubscribe?.()
    globalThis.window?.removeEventListener('online', trigger)
    globalThis.document?.removeEventListener('visibilitychange', trigger)
  }
  return {
    start, stop, syncNow, getState: () => snapshot,
    subscribe(cb) {
      listeners.add(cb)
      return () => listeners.delete(cb)
    }
  }
}
