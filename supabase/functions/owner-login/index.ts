import { withSupabase } from 'npm:@supabase/server@^1'

// Signs the owner in by username. Salesmen use <username>@sabzi.local directly, but the owner has a
// real email, so it is looked up here and never revealed to someone who does not know the password.
const reply = (status: number, code: string, message: string) =>
  Response.json({ ok: false, code, message }, { status })
const wrong = () => reply(400, 'invalid_credentials', 'Invalid login credentials')

export default {
  fetch: withSupabase({ auth: 'publishable:*' }, async (req, ctx) => {
    try {
      if (req.method !== 'POST') return reply(405, 'method_not_allowed', 'Use POST.')
      let body: Record<string, unknown> | null
      try { body = await req.json() } catch { body = null }
      const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : ''
      const password = body?.password
      if (!/^[a-z0-9._-]{3,30}$/.test(username) || typeof password !== 'string' || !password) return wrong()

      const { data: profile, error } = await ctx.supabaseAdmin.from('profiles').select('id')
        .eq('username', username).eq('role', 'admin').eq('is_active', true).is('deleted_at', null).maybeSingle()
      if (error) return reply(500, 'database_error', 'Could not check the login.')
      if (!profile) return wrong()
      const { data: owner, error: ownerError } = await ctx.supabaseAdmin.auth.admin.getUserById(profile.id)
      if (ownerError || !owner.user?.email) return reply(502, 'auth_error', 'Could not check the login.')

      // Use the visitor's client here. Signing in on the admin client would replace its privileges.
      const { data, error: signInError } = await ctx.supabase.auth.signInWithPassword({ email: owner.user.email, password })
      if (signInError || !data.session) {
        if (signInError?.status === 429) return reply(429, 'over_request_rate_limit', 'Too many attempts. Try later.')
        return signInError?.code === 'invalid_credentials' ? wrong() : reply(502, 'auth_error', 'Could not sign in.')
      }
      return Response.json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token })
    } catch {
      return reply(500, 'internal_error', 'Could not sign in.')
    }
  }),
}
