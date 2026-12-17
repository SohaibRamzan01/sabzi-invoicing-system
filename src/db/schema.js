import Dexie from 'dexie'

const both = ['admin', 'salesman']
export const SYNC_TABLES = [
  ['salesmen', both], ['vegetables', both], ['vegetable_settings', ['admin']],
  ['business', both], ['settings', ['admin']], ['purchases', ['admin']],
  ['orders', both], ['order_items', both], ['invoices', both], ['invoice_items', both],
  ['invoice_costs', ['admin']], ['payments', both], ['rate_list_overrides', ['admin']], ['notifications', both]
].map(([name, roles]) => ({ name, roles }))

// login_username and login_active are written only by the manage-salesman function, so they are not sent.
const fields = {
  salesmen: 'name_en name_ur shop_name phone address opening_balance is_archived',
  vegetables: 'name_en name_ur default_unit sort_order is_active',
  vegetable_settings: 'invoice_margin shop_margin bag_kg',
  business: 'name_en name_ur phone address',
  settings: 'default_invoice_margin default_shop_margin default_due_days round_to_five',
  purchases: 'purchase_date vegetable_id quantity unit kg_per_unit price_per_unit base_unit base_quantity cost_per_base note',
  orders: 'salesman_id order_date status note invoice_id',
  order_items: 'order_id salesman_id vegetable_id name_en name_ur quantity unit sort_order',
  invoices: 'invoice_no salesman_id order_id invoice_date due_date status items_total previous_balance cash_paid note',
  invoice_items: 'invoice_id salesman_id vegetable_id name_en name_ur quantity unit kg_per_unit base_unit base_quantity rate_per_base line_total sort_order',
  invoice_costs: 'invoice_id price_per_unit cost_per_base margin_percent cost_total',
  payments: 'salesman_id invoice_id amount payment_date method note',
  rate_list_overrides: 'list_date vegetable_id override_rate hidden',
  notifications: 'recipient salesman_id type entity_id data read_at'
}
export const COLUMNS = Object.fromEntries(Object.entries(fields).map(([table, columns]) => [table, ['id', ...columns.split(' '), 'deleted_at']]))
export function cleanRow(table, row) {
  if (!Object.hasOwn(COLUMNS, table)) throw new Error('Unknown table')
  return Object.fromEntries(Object.entries(row).filter(([key, value]) => COLUMNS[table].includes(key) && value !== undefined))
}

export function createDb(userId) {
  const db = new Dexie(`sabzi_${userId}`)
  db.version(1).stores({
    ...Object.fromEntries(SYNC_TABLES.map(({ name }) => [name, ['id', ...COLUMNS[name].filter(key => /(_id|_date)$/.test(key) || key === 'status'), 'updated_at'].join(', ')])),
    outbox: '++seq, table, row_id, [table+row_id]',
    sync_state: 'key',
    sync_errors: '++id'
  })
  return db
}
