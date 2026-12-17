import { useState } from 'react'
import { Link } from 'react-router'
import { useI18n } from '@/i18n'
import { Button, Field, Money, Num, Panel, Row, Select, SkeletonRows } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { DateText, DueBadge, Filter, ListEmpty, Search, Status, matches, newest, useAdminData } from './shared'

export default function Invoices() {
  const { t, name } = useI18n()
  const data = useAdminData()
  const [filter, setFilter] = useState('all')
  const [salesmanId, setSalesmanId] = useState('')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(50)
  const allocations = new Map([...data.ledgers.values()].flatMap(ledger => ledger.invoices).map(row => [row.id, row]))
  const rows = data.invoices.filter(row => (!salesmanId || row.salesman_id === salesmanId) && (filter === 'all' || filter === 'drafts' && row.status === 'draft' || filter === 'due' && allocations.get(row.id)?.outstanding > 0) && (matches(row, query) || matches(data.salesmen.find(item => item.id === row.salesman_id) || {}, query))).sort(newest)
  return <div className="grid gap-4"><PageHeader title={t('admin.invoices')} actions={<Button asChild variant="accent"><Link to="/invoices/new">{t('admin.newInvoice')}</Link></Button>} />
    <Filter value={filter} onChange={value => { setFilter(value); setLimit(50) }} values={['all', 'due', 'drafts']} />
    <div className="grid gap-3 lg:grid-cols-2"><Search value={query} onChange={value => { setQuery(value); setLimit(50) }} label="searchInvoices" /><Field label={t('admin.salesman')}><Select value={salesmanId} onChange={event => { setSalesmanId(event.target.value); setLimit(50) }}><option value="">{t('admin.allSalesmen')}</option>{data.salesmen.map(row => <option key={row.id} value={row.id}>{name(row)}</option>)}</Select></Field></div>
    <Panel>{!data.ready ? <SkeletonRows /> : rows.length ? rows.slice(0, limit).map(row => <Row key={row.id} to={`/invoices/${row.id}`} title={name(data.salesmen.find(item => item.id === row.salesman_id))} subtitle={<>{row.invoice_no ? <><Num>{row.invoice_no}</Num> · </> : null}<DateText value={row.invoice_date} /></>} end={<><Money value={row.items_total} />{row.status === 'sent' && allocations.has(row.id) ? <DueBadge allocation={allocations.get(row.id)} /> : <Status value={row.status} />}</>} />) : <ListEmpty title="noInvoices" text="invoicesEmpty" />}</Panel>
    {rows.length > limit ? <Button onClick={() => setLimit(old => old + 50)}>{t('admin.loadMore')}</Button> : null}
  </div>
}
