/* oxlint-disable react/only-export-components -- This module exports route configuration. */
import { lazy } from 'react'

const Home = lazy(() => import('./Home'))
const Orders = lazy(() => import('./Orders'))
const OrderDetail = lazy(() => import('./Orders').then(module => ({ default: module.OrderDetail })))
const Mandi = lazy(() => import('./Mandi'))
const Rates = lazy(() => import('./Rates'))
const RatesPrint = lazy(() => import('./Rates').then(module => ({ default: module.RatesPrint })))
const Invoices = lazy(() => import('./Invoices'))
const InvoiceEditor = lazy(() => import('./InvoiceEditor'))
const InvoiceDetail = lazy(() => import('./InvoiceDetail'))
const Salesmen = lazy(() => import('./Salesmen'))
const SalesmanDetail = lazy(() => import('./Salesmen').then(module => ({ default: module.SalesmanDetail })))
const Sabzi = lazy(() => import('./Sabzi'))
const Settings = lazy(() => import('./Settings'))
const More = lazy(() => import('./More'))
const Import = lazy(() => import('./Import'))

export default [
  { path: '/', element: <Home /> },
  { path: '/orders', element: <Orders /> },
  { path: '/orders/:id', element: <OrderDetail /> },
  { path: '/mandi', element: <Mandi /> },
  { path: '/rates', element: <Rates /> },
  { path: '/rates/print', element: <RatesPrint /> },
  { path: '/invoices', element: <Invoices /> },
  { path: '/invoices/new', element: <InvoiceEditor /> },
  { path: '/invoices/:id/edit', element: <InvoiceEditor /> },
  { path: '/invoices/:id', element: <InvoiceDetail /> },
  { path: '/salesmen', element: <Salesmen /> },
  { path: '/salesmen/:id', element: <SalesmanDetail /> },
  { path: '/sabzi', element: <Sabzi /> },
  { path: '/settings', element: <Settings /> },
  { path: '/more', element: <More /> },
  { path: '/import', element: <Import /> },
]
