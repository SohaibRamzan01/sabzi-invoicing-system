import { withSupabase } from 'npm:@supabase/server@^1'

const reply = (status: number, code: string, message: string) =>
  Response.json({ ok: false, code, message }, { status })
const success = () => Response.json({ ok: true })

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    try {
      if (req.method !== 'POST') {
        return new Response(JSON.stringify({ ok: false, code: 'method_not_allowed', message: 'Use POST.' }), {
          status: 405, headers: { 'Content-Type': 'application/json', Allow: 'POST' },
        })
      }
      const db = ctx.supabaseAdmin
      const callerId = ctx.userClaims?.id
      if (!callerId) return reply(403, 'forbidden', 'Active admin required.')
      const { data: admin, error: adminError } = await db.from('profiles')
        .select('id').eq('id', callerId).eq('role', 'admin').eq('is_active', true)
        .is('deleted_at', null).maybeSingle()
      if (adminError) return reply(500, 'database_error', 'Could not verify the admin.')
      if (!admin) return reply(403, 'forbidden', 'Active admin required.')

      let body: Record<string, unknown>
      try {
        const parsed = await req.json()
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid JSON')
        body = parsed
      } catch {
        return reply(400, 'invalid_request', 'A JSON object is required.')
      }
      const { action, salesmanId } = body
      if (typeof action !== 'string' || !['create', 'reset', 'block', 'unblock', 'delete'].includes(action) ||
          typeof salesmanId !== 'string' || !salesmanId.trim()) {
        return reply(400, 'invalid_request', 'A valid action and salesmanId are required.')
      }
      const username = typeof body.username === 'string' ? body.username.toLowerCase() : ''
      const password = body.password
      if (action === 'create' && !/^[a-z0-9._-]{3,30}$/.test(username)) {
        return reply(400, 'invalid_username', 'Username must be 3–30 lowercase letters, numbers, dots, underscores or hyphens.')
      }
      if ((action === 'create' || action === 'reset') && (typeof password !== 'string' || password.length < 8)) {
        return reply(400, 'invalid_password', 'Password must contain at least 8 characters.')
      }

      const { data: salesman, error: salesmanError } = await db.from('salesmen')
        .select('id,name_en,name_ur').eq('id', salesmanId).is('deleted_at', null).maybeSingle()
      if (salesmanError) return reply(500, 'database_error', 'Could not load the salesman.')
      if (!salesman) return reply(404, 'salesman_not_found', 'Salesman not found.')
      const { data: profile, error: profileError } = await db.from('profiles')
        .select('id,role,is_active').eq('salesman_id', salesmanId).maybeSingle()
      if (profileError) return reply(500, 'database_error', 'Could not load the login.')
      // Defense in depth: no action in this endpoint may target an admin account.
      if (profile && (profile.role !== 'salesman' || profile.id === callerId)) {
        return reply(403, 'admin_protected', 'Admin accounts cannot be managed here.')
      }

      if (action === 'create') {
        if (profile) return reply(409, 'login_exists', 'This salesman already has a login.')
        const { data: taken, error: takenError } = await db.from('profiles').select('id').eq('username', username).maybeSingle()
        if (takenError) return reply(500, 'database_error', 'Could not check the username.')
        if (taken) return reply(409, 'username_taken', 'Username is already taken.')
        const { data: created, error: createError } = await db.auth.admin.createUser({
          email: `${username}@sabzi.local`, password: password as string, email_confirm: true,
        })
        if (createError || !created.user) {
          if (createError && ['email_exists', 'user_already_exists'].includes(createError.code ?? '')) {
            return reply(409, 'username_taken', 'Username is already taken.')
          }
          return reply(502, 'auth_error', 'Could not create the login.')
        }
        const userId = created.user.id
        const { error: insertError } = await db.from('profiles').insert({
          id: userId, role: 'salesman', username,
          display_name: salesman.name_en || salesman.name_ur, salesman_id: salesmanId,
        })
        if (insertError) {
          const { error: cleanupError } = await db.auth.admin.deleteUser(userId)
          if (cleanupError) return reply(502, 'cleanup_failed', 'Login creation failed and the incomplete auth account requires cleanup.')
          if (insertError.code === '23505') {
            const { data: collision, error: collisionError } = await db.from('profiles').select('id').eq('username', username).maybeSingle()
            if (collisionError) return reply(500, 'database_error', 'Could not check the username.')
            if (collision) return reply(409, 'username_taken', 'Username is already taken.')
            return reply(409, 'login_exists', 'This salesman already has a login.')
          }
          return reply(500, 'database_error', 'Could not create the profile.')
        }
        const { error: loginError } = await db.from('salesmen').update({ login_username: username, login_active: true }).eq('id', salesmanId)
        if (loginError) {
          const { error: cleanupError } = await db.auth.admin.deleteUser(userId)
          if (cleanupError) return reply(502, 'cleanup_failed', 'Login setup failed and the incomplete account requires cleanup.')
          return reply(500, 'database_error', 'Could not finish login setup; the new account was removed.')
        }
        return success()
      }

      if (!profile) return reply(404, 'login_not_found', 'This salesman has no login.')
      if (action === 'reset') {
        const { error } = await db.auth.admin.updateUserById(profile.id, { password: password as string })
        return error ? reply(502, 'auth_error', 'Could not reset the password.') : success()
      }
      if (action === 'delete') {
        const { error } = await db.auth.admin.deleteUser(profile.id)
        if (error) return reply(502, 'auth_error', 'Could not delete the login.')
        const { error: archiveError } = await db.from('salesmen')
          .update({ login_username: null, login_active: false, is_archived: true }).eq('id', salesmanId)
        return archiveError ? reply(500, 'database_error', 'Login removed, but archiving the salesman failed.') : success()
      }

      const active = action === 'unblock'
      // Disable RLS access before banning. Enable it last when unblocking.
      if (!active) {
        const { error } = await db.from('profiles').update({ is_active: false }).eq('id', profile.id).eq('role', 'salesman')
        if (error) return reply(500, 'database_error', 'Could not block the profile.')
      }
      const { error: authError } = await db.auth.admin.updateUserById(profile.id, { ban_duration: active ? 'none' : '876000h' })
      if (authError) return reply(502, 'auth_error', 'Could not update the auth login; retry the action.')
      const { error: loginError } = await db.from('salesmen').update({ login_active: active }).eq('id', salesmanId)
      if (loginError) return reply(500, 'database_error', 'Could not update the login status; retry the action.')
      if (active) {
        const { error } = await db.from('profiles').update({ is_active: true }).eq('id', profile.id).eq('role', 'salesman')
        if (error) return reply(500, 'database_error', 'Could not unblock the profile; retry the action.')
      }
      return success()
    } catch {
      return reply(500, 'internal_error', 'The operation failed; retry the action.')
    }
  }),
}
