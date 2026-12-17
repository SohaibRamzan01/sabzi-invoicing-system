/* oxlint-disable react/only-export-components -- Public provider and hooks share one API module. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { getRemote } from '../db/remote/index.js'
import { createDb } from '../db/schema.js'
import { newId } from '../db/repo.js'

const AuthContext = createContext(null)
const cacheKey = id => `sabzi.profile:${id}`
const toUser = profile => ({ id: profile.id, role: profile.role, salesmanId: profile.salesman_id, username: profile.username, displayName: profile.display_name })
function cachedProfile(id) {
  try { return JSON.parse(localStorage.getItem(cacheKey(id))) } catch { return null }
}
// The admin's phone may hold the only copy of unsent bills, so it is never wiped.
async function wipeSalesman(id, profile) {
  if ((profile || cachedProfile(id))?.role !== 'salesman') return
  await createDb(id).delete()
  localStorage.removeItem(cacheKey(id))
}
async function registerDevice(remote, profile) {
  if (profile.role !== 'admin') return
  const db = createDb(profile.id)
  try {
    if ((await db.sync_state.get('deviceCode'))?.value) return
    let id = (await db.sync_state.get('deviceId'))?.value
    if (!id) {
      id = newId()
      await db.sync_state.put({ key: 'deviceId', value: id })
    }
    const code = await remote.rpc('register_device', { p_device_id: id })
    await db.sync_state.put({ key: 'deviceCode', value: code })
  } finally { db.close() }
}

export function AuthProvider({ children, remote: suppliedRemote }) {
  const [value, setValue] = useState({ status: 'loading', user: null, signedOutReason: null })
  const remoteRef = useRef(null)
  const generation = useRef(0)
  const signOut = useCallback(async (reason = null) => {
    generation.current++
    setValue({ status: 'signedOut', user: null, signedOutReason: reason })
    try { await remoteRef.current?.signOut() } catch { /* Local sign-out remains effective offline. */ }
  }, [])
  useEffect(() => {
    const current = ++generation.current
    let mounted = true
    let unsubscribe
    const active = () => generation.current === current
    async function init() {
      const remote = suppliedRemote || await getRemote()
      if (!active()) return
      remoteRef.current = remote
      if (!remote.configured) {
        setValue({ status: 'unconfigured', user: null, signedOutReason: null })
        return
      }
      unsubscribe = remote.onSignedOut(() => { if (mounted) setValue(previous => ({ status: 'signedOut', user: null, signedOutReason: previous.signedOutReason })) })
      try {
        const session = await remote.getSession()
        if (!active()) return
        if (!session) {
          setValue({ status: 'signedOut', user: null, signedOutReason: null })
          return
        }
        let profile
        try { profile = await remote.getProfile(session.userId) } catch (error) {
          if (!['network', 'server'].includes(error.kind)) throw error
          profile = cachedProfile(session.userId)
          if (!profile) throw error
        }
        if (!active()) return
        if (!profile || !profile.is_active || profile.deleted_at) {
          await wipeSalesman(session.userId, profile)
          await signOut('blocked')
          return
        }
        localStorage.setItem(cacheKey(profile.id), JSON.stringify(profile))
        try { await registerDevice(remote, profile) } catch { /* Sync retries device registration after reconnection. */ }
        if (active()) setValue({ status: 'ready', user: toUser(profile), signedOutReason: null })
      } catch {
        if (active()) setValue({ status: 'signedOut', user: null, signedOutReason: null })
      }
    }
    void init()
    return () => {
      mounted = false
      if (generation.current === current) generation.current = current + 1
      unsubscribe?.()
    }
  }, [suppliedRemote, signOut])
  const signIn = useCallback(async (identifier, password) => {
    const remote = remoteRef.current
    if (!remote?.configured) return { ok: false, code: 'other' }
    const current = ++generation.current
    try {
      const trimmed = identifier.trim()
      const email = trimmed.includes('@') ? trimmed : `${trimmed.toLowerCase()}@sabzi.local`
      const session = await remote.signIn({ email, password })
      const profile = await remote.getProfile(session.userId)
      if (!profile || !profile.is_active || profile.deleted_at) {
        await wipeSalesman(session.userId, profile)
        await signOut('blocked')
        return { ok: false, code: 'blocked' }
      }
      localStorage.setItem(cacheKey(profile.id), JSON.stringify(profile))
      try { await registerDevice(remote, profile) } catch { /* Retry through sync. */ }
      if (generation.current === current) setValue({ status: 'ready', user: toUser(profile), signedOutReason: null })
      return { ok: true }
    } catch (error) {
      return { ok: false, code: error.kind === 'network' ? 'offline' : error.code === 'user_banned' ? 'blocked' : ['invalid_credentials', 'invalid_grant'].includes(error.code) || error.kind === 'auth' ? 'wrong' : 'other' }
    }
  }, [signOut])
  const context = useMemo(() => ({ ...value, signIn, signOut }), [value, signIn, signOut])
  return <AuthContext.Provider value={context}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth requires AuthProvider')
  return context
}
