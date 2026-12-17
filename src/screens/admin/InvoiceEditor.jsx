import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useRepo } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { addDays, diffDays, todayString } from '@/lib/dates'
import { balanceBefore } from '@/lib/ledger'
import { computeInvoiceTotals } from '@/lib/pricing'
import { formatQuantity, formatRate } from '@/lib/format'
import { unitLabel } from '@/lib/units'
import { Button, Field, Money, Num, Panel, Row, Segmented, Sheet } from '@/components/ui'
import { ActionBar, PageHeader } from '@/components/layout/Page'
import { ErrorText, FormField, ListEmpty, Loading, Profit, SalesmanField, Search, matches, useAction, useAdminData, useUnsaved } from './shared'
import { calculateLine, prepareLine, restoreLine } from './invoiceModel'
import InvoiceLineSheet from './InvoiceLineSheet'

export default function InvoiceEditor() {
  const data = useAdminData()
  const { id } = useParams()
  const [params] = useSearchParams()
  if (!data.ready) return <Loading />
  const invoice = data.invoices.find(row => row.id === id)
  if (id && (!invoice || invoice.status === 'void')) return <ListEmpty title="notFound" text="invoiceMissing" to="/invoices" action="invoices" />
  const order = data.orders.find(row => row.id === params.get('order'))
  if (params.has('order') && (!order || !['sent', 'accepted'].includes(order.status))) return <ListEmpty title="notFound" text="orderMissing" to="/orders" action="orders" />
  return <Editor key={id || params.toString()} data={data} invoice={invoice} order={order} salesmanId={params.get('salesman') || ''} />
}

function Editor({ data, invoice, order, salesmanId }) {
  const { t, name, lang } = useI18n()
  const repo = useRepo()
  const navigate = useNavigate()
  const action = useAction()
  const [form, setForm] = useState(() => {
    const invoiceDate = invoice?.invoice_date || todayString()
    return { id: invoice?.id, orderId: invoice?.order_id || order?.id, salesmanId: invoice?.salesman_id || order?.salesman_id || salesmanId, invoiceDate, dueDate: invoice?.due_date || addDays(invoiceDate, data.settings.default_due_days ?? 5), cashPaid: String(invoice?.cash_paid || ''), note: invoice?.note || '', lines: invoice ? data.invoiceItems.filter(row => row.invoice_id === invoice.id).sort((a, b) => a.sort_order - b.sort_order).map(row => restoreLine(row, data.invoiceCosts, data.settings)) : order ? data.orderItems.filter(row => row.order_id === order.id).sort((a, b) => a.sort_order - b.sort_order).map(row => {
      const vegetable = data.vegetables.find(item => item.id === row.vegetable_id)
      return vegetable ? prepareLine(vegetable, data, invoiceDate, row) : { vegetableId: row.vegetable_id, name_en: row.name_en, name_ur: row.name_ur, quantity: String(row.quantity), unit: row.unit, pricePerUnit: '', marginPercent: '0', rateOverride: '' }
    }) : [] }
  })
  const [original] = useState(() => JSON.stringify(form))
  const [dueTouched, setDueTouched] = useState(Boolean(invoice))
  const [query, setQuery] = useState('')
  const [picking, setPicking] = useState(false)
  const [editing, setEditing] = useState(null)
  const guard = useUnsaved(JSON.stringify(form) !== original || editing !== null)
  const update = key => value => setForm(old => ({ ...old, [key]: value }))
  const salesman = data.salesmen.find(row => row.id === form.salesmanId)
  const previous = invoice?.status === 'sent' ? Number(invoice.previous_balance) : balanceBefore({ openingBalance: salesman?.opening_balance, invoices: data.invoices.filter(row => row.salesman_id === form.salesmanId), payments: data.payments.filter(row => row.salesman_id === form.salesmanId), excludeInvoiceId: invoice?.id })
  const calculated = form.lines.map(line => calculateLine(line, data.settings))
  const totals = computeInvoiceTotals(calculated, { previousBalance: previous, cashPaid: form.cashPaid })
  const save = async send => {
    if (!form.salesmanId) return action.setError({ field: 'salesmanId', message: t('admin.chooseSalesman') })
    if (!form.lines.length) return action.setError({ field: 'items', message: t('admin.addItemsFirst') })
    const missing = form.lines.findIndex((line, index) => !calculated[index].ratePerBase || !(Number(line.pricePerUnit) > 0 || Number(line.rateOverride) > 0))
    if (missing >= 0) { action.setError({ field: 'items', message: t('admin.lineNeedsPrice', { name: name(form.lines[missing]) }) }); setEditing({ index: missing, line: form.lines[missing], missingPrice: true }); return }
    const result = await action.run(async () => {
      const linked = data.orders.find(row => row.id === form.orderId)
      if (linked?.status === 'sent') await repo.acceptOrder(linked.id)
      return repo.saveInvoice({ ...form, cashPaid: form.cashPaid || '0', send, lines: form.lines.map(line => ({ ...line, rateOverride: line.rateOverride === '' ? null : line.rateOverride })) })
    }, send ? 'invoiceSent' : invoice?.status === 'sent' ? 'invoiceUpdated' : 'draftSaved')
    if (result) guard.leave(() => navigate(`/invoices/${result.id}${send ? '?sent=1' : ''}`, { replace: true }))
  }
  return <div className="grid gap-5">
    <PageHeader title={t(invoice ? 'admin.editInvoice' : 'admin.newInvoice')} back="/invoices" />
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <Panel padded className="lg:col-start-2"><div className="grid gap-4">
        <SalesmanField salesmen={data.salesmen} value={form.salesmanId} onChange={update('salesmanId')} disabled={Boolean(invoice || order)} error={action.error} />
        <div className="grid grid-cols-2 items-start gap-3 *:min-w-0">
          <FormField field="invoiceDate" type="date" value={form.invoiceDate} onChange={value => setForm(old => ({ ...old, invoiceDate: value, dueDate: dueTouched ? old.dueDate : addDays(value, data.settings.default_due_days ?? 5) || '' }))} error={action.error} />
          <FormField field="dueDate" type="date" value={form.dueDate} onChange={value => { setDueTouched(true); update('dueDate')(value) }} error={action.error} />
        </div>
        <Field label={t('admin.daysToPay')}><Segmented label={t('admin.daysToPay')} value={String(form.invoiceDate && form.dueDate ? diffDays(form.invoiceDate, form.dueDate) : '')} onChange={days => { setDueTouched(true); update('dueDate')(addDays(form.invoiceDate, Number(days)) || '') }} options={['0', '3', '5', '7', '10'].map(days => ({ value: days, label: days }))} /></Field>
      </div></Panel>
      <Panel title={t('admin.items')} className="lg:col-start-1 lg:row-span-2 lg:row-start-1" action={form.lines.length ? <Button variant="ghost" onClick={() => setPicking(true)}><Plus aria-hidden />{t('admin.addSabzi')}</Button> : null}>
        {form.lines.length ? form.lines.map((line, index) => <Row key={line.id || `${line.vegetableId}-${index}`} onClick={() => setEditing({ index, line })} title={name(line)} subtitle={<><Num>{formatQuantity(line.quantity)}</Num> {unitLabel(line.unit, lang)} · <Num>Rs. {formatRate(calculated[index].ratePerBase)}</Num> / {unitLabel(calculated[index].baseUnit, lang)}{!calculated[index].ratePerBase ? <span className="block text-warn">{t('admin.enterLinePrice')}</span> : null}</>} end={<Money value={calculated[index].lineTotal} />} />) : <div className="grid justify-items-start gap-3 p-4"><p className="text-muted">{t('admin.chooseItemsBelow')}</p><Button variant="brand" onClick={() => setPicking(true)}><Plus aria-hidden />{t('admin.addSabzi')}</Button></div>}
      </Panel>
      <Panel padded className="lg:col-start-2"><div className="grid gap-4">
        <p className="flex justify-between gap-3">{t('admin.previousBalance')} <Money value={previous} /></p>
        <FormField numeric field="cashPaid" value={form.cashPaid} onChange={update('cashPaid')} error={action.error} />
        <p className="flex justify-between gap-3 border-t border-line pt-3 font-bold" aria-live="polite">{t('admin.newBalance')} <Money value={totals.remaining} /></p>
        <FormField field="note" note value={form.note} onChange={update('note')} />
        <Profit value={<Money value={totals.profit} />} />
      </div></Panel>
    </div>
    <ErrorText error={action.error} />
    <ActionBar className="flex-wrap"><div aria-live="polite" className="min-w-0 flex-1"><p className="text-sm text-muted">{t('admin.invoiceTotal')}</p><Money value={totals.itemsTotal} className="text-2xl font-bold" /></div>{invoice?.status === 'sent' ? <Button variant="accent" loading={action.busy} onClick={() => save(false)}>{t('admin.saveChanges')}</Button> : <><Button loading={action.busy} onClick={() => save(false)}>{t('admin.saveDraft')}</Button><Button variant="accent" loading={action.busy} onClick={() => save(true)}>{t('admin.send')}</Button></>}</ActionBar>
    {picking ? <Sheet open title={t('admin.addSabzi')} onOpenChange={open => { if (!open) { setPicking(false); setQuery('') } }} footer={<Button onClick={() => { setPicking(false); setQuery('') }}>{t('admin.done')}</Button>}>
      <Search value={query} onChange={setQuery} label="searchSabzi" />
      <div className="grid grid-cols-2 gap-2">{data.vegetables.filter(row => row.is_active && matches(row, query)).sort((a, b) => a.sort_order - b.sort_order).map(row => {
        const added = form.lines.some(line => line.vegetableId === row.id)
        return <Button key={row.id} className="justify-between py-3 text-start whitespace-normal" onClick={() => { setPicking(false); setEditing({ index: -1, line: prepareLine(row, data, form.invoiceDate) }) }}>{name(row)}{added ? <Check aria-label={t('admin.onBill')} className="text-success" /> : null}</Button>
      })}</div>
      {!data.vegetables.some(row => row.is_active && matches(row, query)) ? <p className="text-muted">{t('admin.noSabzi')}</p> : null}
    </Sheet> : null}
    {editing ? <InvoiceLineSheet initial={editing.line} missingPrice={editing.missingPrice} settings={data.settings} onClose={() => setEditing(null)} onSave={line => { setForm(old => ({ ...old, lines: editing.index < 0 ? [...old.lines, line] : old.lines.map((item, index) => index === editing.index ? line : item) })); setEditing(null); if (editing.index < 0) { setQuery(''); setPicking(true) } }} onRemove={editing.index >= 0 ? () => { setForm(old => ({ ...old, lines: old.lines.filter((_, index) => index !== editing.index) })); setEditing(null) } : undefined} /> : null}
    {guard.dialog}
  </div>
}
