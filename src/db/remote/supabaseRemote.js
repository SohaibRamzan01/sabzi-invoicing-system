import { createClient } from '@supabase/supabase-js'
import { RemoteError, remoteError } from './errors.js'

export function createSupabaseRemote(url, key) {
  const storageKey = `sabzi.auth:${url}`
  const client = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, storageKey } })
  async function result(request) {
    const { data, error, status } = await request
    if (error) throw remoteError(error, status)
    return data
  }
  // Without a valid token the SDK silently sends requests as an anonymous visitor. The refusal would
  // look like a rejected bill, so stop here instead and keep everything on the phone.
  async function signedIn(send) {
    const { data, error } = await client.auth.getSession()
    if (error?.name === 'AuthRetryableFetchError') throw new RemoteError('network', 'network', error.message)
    if (error || !data.session) throw new RemoteError('auth', error?.code || 'no_session', error?.message)
    return result(send())
  }
  async function invoke(name, body) {
    const { data, error } = await client.functions.invoke(name, { body })
    if (error) {
      let details
      try { details = await error.context.json() } catch { /* Transport errors have no response body. */ }
      throw remoteError(details || error, error.context?.status)
    }
    return data
  }
  return {
    configured: true,
    async signIn(credentials) {
      const data = await result(client.auth.signInWithPassword(credentials))
      return { userId: data.user.id }
    },
    async signInOwner(credentials) {
      const tokens = await invoke('owner-login', credentials)
      const data = await result(client.auth.setSession(tokens))
      return { userId: data.user.id }
    },
    async verifyPassword(password) {
      const { user } = await signedIn(() => client.auth.getUser())
      // A separate client keeps a wrong password from disturbing the saved session.
      const checker = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, storageKey: `${storageKey}:check` } })
      await result(checker.auth.signInWithPassword({ email: user.email, password }))
      try { await checker.auth.signOut({ scope: 'local' }) } catch { /* The check session expires by itself. */ }
    },
    async updatePassword({ currentPassword, password }) {
      await signedIn(() => client.auth.updateUser({ password, current_password: currentPassword }))
      // Anyone still signed in with the old password has to enter the new one.
      try { await client.auth.signOut({ scope: 'others' }) } catch { /* The password has already changed. */ }
    },
    async signOut() { await result(client.auth.signOut({ scope: 'local' })) },
    async getSession() {
      // Do not refresh an expired JWT here: opening an offline phone needs only its saved identity.
      try {
        const saved = JSON.parse(globalThis.localStorage?.getItem(storageKey) || 'null')
        if (saved?.user?.id) return { userId: saved.user.id }
      } catch { /* Fall back to the SDK for non-browser/custom storage environments. */ }
      const data = await result(client.auth.getSession())
      return data.session ? { userId: data.session.user.id } : null
    },
    getProfile: id => signedIn(() => client.from('profiles').select('*').eq('id', id).maybeSingle()),
    pull(table, { since, afterId, limit = 500 } = {}) {
      let query = client.from(table).select('*').order('updated_at').order('id').limit(limit)
      if (since) query = query.gte('updated_at', since)
      if (afterId) query = query.or(`updated_at.gt.${afterId.updated_at},and(updated_at.eq.${afterId.updated_at},id.gt.${afterId.id})`)
      return signedIn(() => query)
    },
    upsert: (table, rows) => signedIn(() => client.from(table).upsert(rows, { defaultToNull: false })),
    rpc: (name, args) => signedIn(() => client.rpc(name, args)),
    manageSalesman: payload => invoke('manage-salesman', payload),
    subscribe(onChange) {
      let timer
      const channel = client.channel(`sync-${Math.random()}`).on('postgres_changes', { event: '*', schema: 'public' }, () => {
        clearTimeout(timer)
        timer = setTimeout(onChange, 250)
      }).subscribe()
      return () => {
        clearTimeout(timer)
        void client.removeChannel(channel)
      }
    },
    onSignedOut(cb) {
      const { data } = client.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') cb() })
      return () => data.subscription.unsubscribe()
    }
  }
}
