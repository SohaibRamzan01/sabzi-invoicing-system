import { remoteError } from './errors.js'

export function createDevRemote(url, storage = globalThis.sessionStorage) {
  const key = `sabzi.dev.session:${url}`
  const read = () => {
    try { return JSON.parse(storage.getItem(key)) } catch { return null }
  }
  const listeners = new Set()
  async function request(path, body) {
    try {
      const response = await fetch(`${url}/${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${read()?.token || ''}` },
        body: JSON.stringify(body || {})
      })
      const data = await response.json()
      if (!response.ok) throw remoteError(data, response.status)
      return data
    } catch (error) { throw remoteError(error) }
  }
  async function start(path, credentials) {
    const session = await request(path, credentials)
    storage.setItem(key, JSON.stringify(session))
    return { userId: session.userId }
  }
  return {
    configured: true,
    signIn: credentials => start('sign-in', credentials),
    signInOwner: credentials => start('owner-sign-in', credentials),
    verifyPassword: password => request('verify-password', { password }),
    updatePassword: payload => request('update-password', payload),
    async signOut() {
      const token = read()?.token
      storage.removeItem(key)
      listeners.forEach(cb => cb())
      if (token) {
        try {
          await fetch(`${url}/sign-out`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' })
        } catch { /* A local sign-out also works offline. */ }
      }
    },
    async getSession() {
      const session = read()
      return session ? { userId: session.userId } : null
    },
    getProfile: userId => request('profile', { userId }),
    pull: (table, options) => request('pull', { table, ...options }),
    upsert: (table, rows) => request('upsert', { table, rows }),
    rpc: (name, args) => request('rpc', { name, args }),
    manageSalesman: payload => request('manage-salesman', payload),
    subscribe(onChange) {
      // Polling also recovers missed change events after a suspended mobile tab.
      let version
      let active = true
      let busy = false
      const timer = setInterval(async () => {
        if (busy) return
        busy = true
        try {
          const data = await request('changes')
          if (active && data.version !== version) {
            version = data.version
            onChange()
          }
        } catch { /* Sync retries connectivity failures independently. */ }
        finally { busy = false }
      }, 2000)
      return () => {
        active = false
        clearInterval(timer)
      }
    },
    onSignedOut(cb) {
      listeners.add(cb)
      return () => listeners.delete(cb)
    }
  }
}
