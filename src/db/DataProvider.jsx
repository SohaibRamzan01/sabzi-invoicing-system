/* oxlint-disable react/only-export-components -- Public provider and hooks share one API module. */
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAuth } from '../auth/AuthProvider.jsx'
import { createDb } from './schema.js'
import { createRepo } from './repo.js'
import { createSync } from './sync.js'
import { getRemote } from './remote/index.js'

const DataContext = createContext(null)
export function DataProvider({ children, remote: suppliedRemote }) {
  const { status, user, signOut } = useAuth()
  const [resources, setResources] = useState(null)
  useEffect(() => {
    if (status !== 'ready') return
    let active = true
    let owned
    let debounce
    async function init() {
      const remote = suppliedRemote || await getRemote()
      if (!active) return
      const db = createDb(user.id)
      const sync = createSync({ db, remote, role: user.role, onSignedOut: reason => { if (active) void signOut(reason) } })
      const repo = createRepo({ db, user, requestSync: () => {
        clearTimeout(debounce)
        debounce = setTimeout(() => { if (active) void sync.syncNow() }, 400)
      } })
      owned = { db, sync, repo, remote, user }
      setResources(owned)
      sync.start()
    }
    void init()
    return () => {
      active = false
      clearTimeout(debounce)
      if (owned) {
        owned.sync.stop()
        // Let an in-flight operation settle before closing its Dexie connection.
        void owned.sync.syncNow().finally(() => owned.db.close())
      }
    }
  }, [status, user, signOut, suppliedRemote])
  if (status !== 'ready' || resources?.user !== user) return null
  return <DataContext.Provider value={resources}>{children}</DataContext.Provider>
}
function useData() {
  const value = useContext(DataContext)
  if (!value) throw new Error('Data hooks require a ready DataProvider')
  return value
}
export const useDb = () => useData().db
export const useRepo = () => useData().repo
export function useSync() {
  const { sync } = useData()
  const state = useSyncExternalStore(sync.subscribe, sync.getState, sync.getState)
  return { ...state, syncNow: sync.syncNow }
}
export function useLive(fn, deps = [], initial) { return useLiveQuery(fn, deps, initial) }
export function useRows(tableName) {
  const db = useDb()
  return useLive(() => db.table(tableName).filter(row => !row.deleted_at).toArray(), [db, tableName])
}
export function useManageSalesman() {
  const { sync, remote } = useData()
  return async payload => {
    try {
      const state = await sync.syncNow()
      if (state.state === 'offline') return { ok: false, code: 'offline' }
      if (state.state === 'error' || state.pending) return { ok: false, code: 'sync_failed' }
      await remote.manageSalesman(payload)
      await sync.syncNow()
      return { ok: true }
    } catch (error) { return { ok: false, code: error.kind === 'network' ? 'offline' : error.code || 'other' } }
  }
}
