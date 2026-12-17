import { useAuth } from '@/auth/AuthProvider'
import { useRows } from '@/db/DataProvider'
import { computeLedger } from '@/lib/ledger'

export function useSalesmanData() {
  const { user } = useAuth()
  const salesmen = useRows('salesmen')
  const allInvoices = useRows('invoices')
  const allPayments = useRows('payments')
  const allOrders = useRows('orders')
  const salesman = salesmen?.find(row => row.id === user.salesmanId)
  const invoices = allInvoices?.filter(row => row.salesman_id === user.salesmanId && row.status !== 'draft')
  const payments = allPayments?.filter(row => row.salesman_id === user.salesmanId)
  const orders = allOrders?.filter(row => row.salesman_id === user.salesmanId)
  return {
    salesman, invoices, payments, orders,
    loading: [salesmen, allInvoices, allPayments, allOrders].some(rows => rows === undefined),
    ledger: computeLedger({ openingBalance: salesman?.opening_balance, invoices, payments }),
  }
}
