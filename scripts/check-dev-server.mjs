import assert from 'node:assert/strict'
import { startServer } from './dev-server.mjs'

const { server, service } = await startServer()
const request = async (path, body, token) => {
  const response = await fetch(`http://127.0.0.1:8787/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` }, body: JSON.stringify(body)
  })
  return { status: response.status, body: await response.json() }
}
try {
  const admin = await request('sign-in', { email: 'admin@sabzi.local', password: 'admin1234' })
  const ali = await request('sign-in', { email: 'ali@sabzi.local', password: 'ali12345' })
  assert.equal(admin.status, 200)
  assert.equal(ali.status, 200)
  const vegetables = await request('pull', { table: 'vegetables', limit: 500 }, admin.body.token)
  assert.equal(vegetables.status, 200)
  assert.ok(vegetables.body.length > 0)
  const refused = await request('upsert', { table: 'purchases', rows: [{ id: 'forbidden', vegetable_id: 'potato', purchase_date: '2026-12-17', quantity: 1, unit: 'kg', price_per_unit: 10, base_unit: 'kg', base_quantity: 1, cost_per_base: 10 }] }, ali.body.token)
  assert.equal(refused.status, 400)
  assert.equal(refused.body.code, '42501')
  const invalid = await request('pull', { table: 'orders;drop table orders' }, admin.body.token)
  assert.equal(invalid.body.code, 'invalid_table')
  console.log(`Dev server verified: both logins, ${vegetables.body.length} vegetables pulled, RLS 42501 refusal, whitelist refusal`)
} finally {
  await new Promise(resolve => server.close(resolve))
  await service.db.close()
}
