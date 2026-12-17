// Local development only. Passwords and sessions live in memory, never use in production.
import { randomUUID } from 'node:crypto'
import { bootDatabase, USERS } from '../tests/db/helpers.js'
import { COLUMNS } from '../src/db/schema.js'
import { RemoteError, remoteError } from '../src/db/remote/errors.js'

const fail = (code, message, kind = 'rejected') => { throw new RemoteError(kind, code, message) }
export async function createDevService() {
  const harness = await bootDatabase()
  const { db, asUser } = harness
  const accounts = new Map()
  const sessions = new Map()
  const listeners = new Set()
  let version = 0
  await db.query('insert into auth.users (id,email) values ($1,$2),($3,$4)', [USERS.admin, 'owner@example.com', USERS.one, 'ali@sabzi.local'])
  await db.exec(`
    insert into salesmen (id,name_en,name_ur,opening_balance,login_username,login_active) values
      ('ali','Ali Traders','علی ٹریڈرز',2000,'ali',true), ('bilal','Bilal Store','بلال سٹور',0,null,false);
    insert into profiles (id,role,username,display_name,salesman_id) values
      ('${USERS.admin}','admin','admin','Admin',null), ('${USERS.one}','salesman','ali','Ali Traders','ali');
  `)
  accounts.set('owner@example.com', { userId: USERS.admin, password: 'admin1234' })
  accounts.set('ali@sabzi.local', { userId: USERS.one, password: 'ali12345' })
  const changes = () => {
    version++
    listeners.forEach(cb => cb())
  }
  const tableCheck = table => { if (!Object.hasOwn(COLUMNS, table)) fail('invalid_table', 'Unknown table') }
  async function manage(userId, body) {
    // This endpoint mirrors the privileged Edge Function, including its admin check.
    return db.transaction(async tx => {
      const admin = (await tx.query('select id from profiles where id=$1 and role=\'admin\' and is_active and deleted_at is null', [userId])).rows[0]
      if (!admin) fail('forbidden', 'Active admin required.')
      if (!body || typeof body !== 'object' || Array.isArray(body)) fail('invalid_request', 'A JSON object is required.')
      const { action, salesmanId, password } = body
      const username = typeof body.username === 'string' ? body.username.toLowerCase() : ''
      if (!['create', 'reset', 'block', 'unblock', 'delete'].includes(action) || typeof salesmanId !== 'string' || !salesmanId.trim()) fail('invalid_request', 'A valid action and salesmanId are required.')
      if (action === 'create' && !/^[a-z0-9._-]{3,30}$/.test(username)) fail('invalid_username', 'Invalid username.')
      if (['create', 'reset'].includes(action) && (typeof password !== 'string' || password.length < 8)) fail('invalid_password', 'Password must contain at least 8 characters.')
      const salesman = (await tx.query('select * from salesmen where id=$1 and deleted_at is null', [salesmanId])).rows[0]
      if (!salesman) fail('salesman_not_found', 'Salesman not found.')
      const profile = (await tx.query('select * from profiles where salesman_id=$1', [salesmanId])).rows[0]
      if (profile && (profile.role !== 'salesman' || profile.id === userId)) fail('admin_protected', 'Admin accounts cannot be managed here.')
      if (action === 'create') {
        if (profile) fail('login_exists', 'This salesman already has a login.')
        if ((await tx.query('select id from profiles where username=$1', [username])).rows.length || accounts.has(`${username}@sabzi.local`)) fail('username_taken', 'Username is already taken.')
        const id = randomUUID()
        await tx.query('insert into auth.users(id,email) values ($1,$2)', [id, `${username}@sabzi.local`])
        await tx.query('insert into profiles(id,role,username,display_name,salesman_id) values ($1,\'salesman\',$2,$3,$4)', [id, username, salesman.name_en || salesman.name_ur, salesmanId])
        await tx.query('update salesmen set login_username=$1,login_active=true where id=$2', [username, salesmanId])
        accounts.set(`${username}@sabzi.local`, { userId: id, password })
      } else {
        if (!profile) fail('login_not_found', 'This salesman has no login.')
        const email = `${profile.username}@sabzi.local`
        if (action === 'reset') accounts.get(email).password = password
        else if (action === 'delete') {
          await tx.query('delete from auth.users where id=$1', [profile.id])
          await tx.query('update salesmen set login_username=null,login_active=false,is_archived=true where id=$1', [salesmanId])
          accounts.delete(email)
        } else {
          const active = action === 'unblock'
          await tx.query('update profiles set is_active=$1 where id=$2', [active, profile.id])
          await tx.query('update salesmen set login_active=$1 where id=$2', [active, salesmanId])
        }
      }
      return { ok: true }
    })
  }
  async function request(path, body = {}, token) {
    try {
      if (path !== 'manage-salesman' && (!body || typeof body !== 'object' || Array.isArray(body))) fail('invalid_request', 'A JSON object is required.')
      if (path === 'sign-in') {
        const account = accounts.get(body.email?.toLowerCase())
        if (!account || account.password !== body.password) fail('invalid_credentials', 'Invalid credentials', 'auth')
        const profile = (await db.query('select is_active from profiles where id=$1', [account.userId])).rows[0]
        if (!profile?.is_active) fail('user_banned', 'Login blocked', 'auth')
        const nextToken = randomUUID()
        sessions.set(nextToken, account.userId)
        return { userId: account.userId, token: nextToken }
      }
      if (path === 'owner-sign-in') {
        // Mirrors the owner-login Edge Function.
        const owner = (await db.query("select id from profiles where username=$1 and role='admin' and is_active and deleted_at is null", [body.username?.toLowerCase()])).rows[0]
        const account = owner && [...accounts.values()].find(entry => entry.userId === owner.id)
        if (!account || account.password !== body.password) fail('invalid_credentials', 'Invalid credentials', 'auth')
        const nextToken = randomUUID()
        sessions.set(nextToken, owner.id)
        return { userId: owner.id, token: nextToken }
      }
      const userId = sessions.get(token)
      if (!userId) fail('unauthorized', 'Sign in required', 'auth')
      if (path === 'session') return { userId }
      if (path === 'changes') return { version }
      if (path === 'sign-out') {
        sessions.delete(token)
        return { ok: true }
      }
      if (['verify-password', 'update-password'].includes(path)) {
        const account = [...accounts.values()].find(entry => entry.userId === userId)
        if (account.password !== (path === 'verify-password' ? body.password : body.currentPassword)) fail('invalid_credentials', 'Invalid credentials', 'auth')
        if (path === 'update-password') {
          if (typeof body.password !== 'string' || body.password.length < 8) fail('weak_password', 'Password is too short.')
          if (body.password === account.password) fail('same_password', 'Choose a different password.')
          account.password = body.password
          for (const [other, owner] of sessions) if (owner === userId && other !== token) sessions.delete(other)
        }
        return { ok: true }
      }
      if (path === 'manage-salesman') {
        const value = await manage(userId, body)
        changes()
        return value
      }
      const value = await asUser(userId, async tx => {
        if (path === 'profile') return (await tx.query('select to_jsonb(p) as row from profiles p where id=$1', [body.userId || userId])).rows[0]?.row || null
        if (path === 'pull') {
          tableCheck(body.table)
          const since = body.since || '1970-01-01T00:00:00Z'
          const after = body.afterId
          // Postgres JSON preserves microsecond clocks and date-only strings, matching PostgREST.
          return (await tx.query(`select to_jsonb(t) as row from public.${body.table} t where updated_at >= $1 and (updated_at,id) > ($2::timestamptz,$3::text) order by updated_at,id limit $4`, [since, after?.updated_at || since, after?.id || '', Math.min(500, Math.max(1, body.limit || 500))])).rows.map(result => result.row)
        }
        if (path === 'upsert') {
          tableCheck(body.table)
          if (!Array.isArray(body.rows) || !body.rows.length || body.rows.length > 500) fail('invalid_request', 'Rows required')
          for (const row of body.rows) {
            if (!row || typeof row !== 'object' || Array.isArray(row)) fail('invalid_request', 'Rows must be objects')
            const keys = Object.keys(row)
            if (!row.id || keys.some(key => !COLUMNS[body.table].includes(key))) fail('invalid_column', 'Unknown column')
            const updates = keys.filter(key => key !== 'id').map(key => `${key}=excluded.${key}`).join(',')
            await tx.query(`insert into public.${body.table} (${keys.join(',')}) values (${keys.map((_, index) => `$${index + 1}`).join(',')}) on conflict(id) do update set ${updates || 'id=excluded.id'}`, keys.map(key => row[key]))
          }
          return { ok: true }
        }
        if (path === 'rpc') {
          if (body.name === 'register_device') return (await tx.query('select public.register_device($1) as value', [body.args?.p_device_id])).rows[0].value
          if (body.name === 'mark_notifications_read') {
            await tx.query('select public.mark_notifications_read($1::text[])', [body.args?.p_ids])
            return null
          }
          if (body.name === 'set_owner_username') return (await tx.query('select public.set_owner_username($1) as value', [body.args?.p_username])).rows[0].value
          fail('invalid_rpc', 'Unknown RPC')
        }
        fail('not_found', 'Unknown endpoint')
      })
      if (['upsert', 'rpc'].includes(path)) changes()
      return value
    } catch (error) { throw remoteError(error) }
  }
  function remote() {
    let session = null
    return {
      configured: true,
      async signIn(credentials) {
        session = await request('sign-in', credentials)
        return { userId: session.userId }
      },
      async signInOwner(credentials) {
        session = await request('owner-sign-in', credentials)
        return { userId: session.userId }
      },
      verifyPassword: password => request('verify-password', { password }, session?.token),
      updatePassword: payload => request('update-password', payload, session?.token),
      async signOut() { session = null },
      async getSession() { return session ? { userId: session.userId } : null },
      getProfile: userId => request('profile', { userId }, session?.token),
      pull: (table, options) => request('pull', { table, ...options }, session?.token),
      upsert: (table, rows) => request('upsert', { table, rows }, session?.token),
      rpc: (name, args) => request('rpc', { name, args }, session?.token),
      manageSalesman: payload => request('manage-salesman', payload, session?.token),
      subscribe(cb) {
        listeners.add(cb)
        return () => listeners.delete(cb)
      },
      onSignedOut() { return () => {} }
    }
  }
  return { ...harness, request, remote }
}
