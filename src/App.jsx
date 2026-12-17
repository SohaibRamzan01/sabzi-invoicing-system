import { Component, Suspense, lazy } from 'react'
import '@/screens/admin/navigationGuard'
import { HashRouter, Navigate, Route, Routes, useRoutes } from 'react-router'
import { ClipboardList, Home, Leaf, Menu, Plus, ReceiptText, Settings, ShoppingBasket, Store, Users, Wallet } from 'lucide-react'
import { Toaster } from 'sonner'
import { I18nProvider, useI18n } from '@/i18n'
import { AuthProvider, useAuth } from '@/auth/AuthProvider'
import { DataProvider, useRows, useSync } from '@/db/DataProvider'
import { AppShell } from '@/components/layout/AppShell'
import { Button, SkeletonRows } from '@/components/ui'
import Login from '@/screens/Login'
import NewAlertWatcher from '@/screens/shared/NewAlertWatcher'

const HomeScreen = lazy(() => import('@/screens/salesman/Home'))
const OrderForm = lazy(() => import('@/screens/salesman/OrderForm'))
const Orders = lazy(() => import('@/screens/salesman/Orders'))
const OrderDetail = lazy(() => import('@/screens/salesman/OrderDetail'))
const Invoices = lazy(() => import('@/screens/salesman/Invoices'))
const InvoiceDetail = lazy(() => import('@/screens/salesman/InvoiceDetail'))
const Account = lazy(() => import('@/screens/salesman/Account'))
const Alerts = lazy(() => import('@/screens/shared/Alerts'))
const AdminScreens = lazy(() => import('@/screens/admin/routes').then(({ default: routes }) => ({
  default: function AdminRoutes() {
    return useRoutes([...routes, { path: '*', element: <Navigate to="/" replace /> }])
  },
})))

class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <main className="mx-auto grid min-h-dvh max-w-lg content-center gap-4 p-6">
      <h1 className="text-xl font-bold">{this.props.t('salesman.errorTitle')}</h1>
      <p>{this.props.t('salesman.errorHelp')}</p>
      <Button variant="accent" onClick={() => window.location.reload()}>{this.props.t('salesman.reload')}</Button>
    </main>
  }
}

function Workspace() {
  const { user } = useAuth()
  const { name, t } = useI18n()
  const business = useRows('business')
  const orders = useRows('orders')
  const notifications = useRows('notifications')
  const sync = useSync()
  const admin = user.role === 'admin'
  const items = admin ? [
    { to: '/', labelKey: 'nav.home', icon: Home },
    { to: '/orders', labelKey: 'nav.orders', icon: ClipboardList, badge: orders?.filter(row => row.status === 'sent').length },
    { to: '/mandi', labelKey: 'nav.mandi', icon: ShoppingBasket },
    { to: '/rates', labelKey: 'nav.rateList', icon: Store },
    { to: '/more', labelKey: 'nav.more', icon: Menu, desktop: false, covers: ['/invoices', '/salesmen', '/sabzi', '/settings', '/import'] },
    { to: '/invoices', labelKey: 'nav.invoices', icon: ReceiptText, phone: false },
    { to: '/salesmen', labelKey: 'nav.salesmen', icon: Users, phone: false },
    { to: '/sabzi', labelKey: 'nav.sabzi', icon: Leaf, phone: false },
    { to: '/settings', labelKey: 'nav.settings', icon: Settings, phone: false },
  ] : [
    { to: '/', labelKey: 'nav.home', icon: Home },
    { to: '/order/new', labelKey: 'nav.newOrder', icon: Plus },
    { to: '/invoices', labelKey: 'nav.invoices', icon: ReceiptText },
    { to: '/account', labelKey: 'nav.account', icon: Wallet },
  ]
  const unread = notifications?.filter(row => !row.read_at && row.recipient === user.role && (admin || row.salesman_id === user.salesmanId)).length ?? 0
  return <>
    <NewAlertWatcher />
    <Routes>
      <Route element={<AppShell items={items} businessName={name(business?.find(row => row.id === 'main')) || t('app.name')} unread={unread} sync={sync} />}>
        <Route path="/alerts" element={<Suspense fallback={<SkeletonRows />}><Alerts /></Suspense>} />
        {admin ? <Route path="*" element={<Suspense fallback={<SkeletonRows />}><AdminScreens /></Suspense>} /> : <>
          <Route index element={<Suspense fallback={<SkeletonRows />}><HomeScreen /></Suspense>} />
          <Route path="order/new" element={<Suspense fallback={<SkeletonRows />}><OrderForm key="new" /></Suspense>} />
          <Route path="order/:id/edit" element={<Suspense fallback={<SkeletonRows />}><OrderForm /></Suspense>} />
          <Route path="orders" element={<Suspense fallback={<SkeletonRows />}><Orders /></Suspense>} />
          <Route path="order/:id" element={<Suspense fallback={<SkeletonRows />}><OrderDetail /></Suspense>} />
          <Route path="invoices" element={<Suspense fallback={<SkeletonRows />}><Invoices /></Suspense>} />
          <Route path="invoices/:id" element={<Suspense fallback={<SkeletonRows />}><InvoiceDetail /></Suspense>} />
          <Route path="account" element={<Suspense fallback={<SkeletonRows />}><Account /></Suspense>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </>}
      </Route>
    </Routes>
  </>
}

function Content() {
  const { status } = useAuth()
  const { t, dir } = useI18n()
  return <ErrorBoundary t={t}>
    <Toaster position="top-center" dir={dir} toastOptions={{ style: { background: 'var(--color-panel)', color: 'var(--color-ink)', borderColor: 'var(--color-line)', fontFamily: 'var(--font-sans)' }, actionButtonStyle: { background: 'var(--color-brand)', color: 'var(--color-on-brand)' } }} />
    {status === 'loading' ? <main className="grid min-h-dvh place-content-center gap-4 bg-brand p-6 text-center text-on-brand" role="status">
      <img src="./icon-192.png" className="mx-auto size-20 rounded-lg" alt="" />
      <h1 className="text-2xl font-bold">{t('app.name')}</h1>
      <p className="text-on-brand-muted">{t('salesman.loading')}</p>
    </main> : status === 'ready' ? <DataProvider><Workspace /></DataProvider> : <><Navigate to="/" replace /><Login /></>}
  </ErrorBoundary>
}

export default function App() {
  return <I18nProvider><AuthProvider><HashRouter><Content /></HashRouter></AuthProvider></I18nProvider>
}
