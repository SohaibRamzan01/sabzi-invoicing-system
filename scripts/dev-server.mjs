// FOR LOCAL DEVELOPMENT ONLY: in-memory accounts, passwords and database.
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { createDevService } from './dev-service.mjs'

export async function startServer(port = 8787) {
  const service = await createDevService()
  const server = createServer(async (req, res) => {
    const origin = req.headers.origin
    if (origin && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      res.writeHead(403).end()
      return
    }
    if (origin) res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
    res.setHeader('Content-Type', 'application/json')
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end()
      return
    }
    if (req.method !== 'POST') {
      res.writeHead(405).end(JSON.stringify({ code: 'method_not_allowed', message: 'Use POST.' }))
      return
    }
    try {
      let raw = ''
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 1024 * 1024) throw Object.assign(new Error('Request too large'), { kind: 'rejected', code: 'invalid_request' })
      }
      let body
      try { body = JSON.parse(raw || '{}') } catch { throw Object.assign(new Error('A JSON object is required.'), { kind: 'rejected', code: 'invalid_request' }) }
      const data = await service.request(req.url.slice(1), body, req.headers.authorization?.replace(/^Bearer /, ''))
      res.end(JSON.stringify(data))
    } catch (error) {
      const codes = { forbidden: 403, admin_protected: 403, salesman_not_found: 404, login_not_found: 404, not_found: 404, login_exists: 409, username_taken: 409, auth_error: 502, cleanup_failed: 502 }
      const status = codes[error.code] || (error.kind === 'auth' ? 401 : error.kind === 'rejected' ? 400 : 500)
      res.writeHead(status).end(JSON.stringify({ code: error.code || 'internal_error', message: error.message }))
    }
  })
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve))
  return { server, service }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await startServer()
  console.log('Local Sabzi dev server: http://127.0.0.1:8787 (admin / admin1234, ali / ali12345)')
}
