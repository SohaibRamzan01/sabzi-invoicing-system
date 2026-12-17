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
  return {
    configured: true,
    async signIn(credentials) {
      const data = await result(client.auth.signInWithPassword(credentials))
      return { userId: data.user.id }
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
    async manageSalesman(payload) {
      const { data, error } = await client.functions.invoke('manage-salesman', { body: payload })
      if (error) {
        let body
        try { body = await error.context.json() } catch { /* Transport errors have no response body. */ }
        throw remoteError(body || error, error.context?.status)
      }
      return data
    },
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
