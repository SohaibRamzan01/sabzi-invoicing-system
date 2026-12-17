import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { useRepo } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { invoiceMessage } from '@/lib/messages'
import { computeInvoiceTotals } from '@/lib/pricing'
import { openWhatsApp, printElement, saveImage, shareImage } from '@/lib/share'
import { Button, ConfirmDialog, Money, Panel, Row } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { FitWidth } from '@/components/print/FitWidth'
import { Receipt } from '@/components/print/Receipt'
import { DateText, DueBadge, ErrorText, LanguageChoice, ListEmpty, Loading, Status, sum, useAction, useAdminData } from './shared'

export default function InvoiceDetail() {
  const { id } = useParams()
  const { t, lang } = useI18n()
  const data = useAdminData()
  const repo = useRepo()
  const action = useAction()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [printLang, setPrintLang] = useState(lang)
  const [cancel, setCancel] = useState(false)
  if (!data.ready) return <Loading />
  const invoice = data.invoices.find(row => row.id === id)
  if (!invoice) return <ListEmpty title="notFound" text="invoiceMissing" to="/invoices" action="invoices" />
  const salesman = data.salesmen.find(row => row.id === invoice.salesman_id)
  const items = data.invoiceItems.filter(row => row.invoice_id === id).sort((a, b) => a.sort_order - b.sort_order)
  const costs = data.invoiceCosts.filter(row => row.invoice_id === id)
  const figures = computeInvoiceTotals([{ line_total: invoice.items_total, cost_total: sum(costs, 'cost_total') }])
  const allocation = data.ledgers.get(invoice.salesman_id)?.invoices.find(row => row.id === id)
  const caption = invoiceMessage({ invoice, items, salesman, business: data.business, lang: printLang })
  const fileName = invoice.invoice_no || id
  const share = async () => {
    const result = await action.run(() => shareImage('admin-receipt', fileName, caption), false)
    if (result && result !== 'cancelled') toast.success(t(result === 'downloaded' ? 'admin.shareDownloaded' : 'admin.imageShared'))
  }
  return <div className="grid gap-4">
    <PageHeader title={invoice.invoice_no || t('admin.status.draft')} back="/invoices" />
    {params.has('sent') ? <p role="status" className="text-success">{t('admin.sentOfferWhatsApp')}</p> : null}
    <Panel><Row title={<Status value={invoice.status} />} subtitle={<>{t('admin.dueDate')}: <DateText value={invoice.due_date} /></>} end={<><Money value={allocation?.outstanding || 0} /><DueBadge allocation={allocation} /></>} /></Panel>
    <LanguageChoice value={printLang} onChange={setPrintLang} />
    <div className="flex flex-wrap gap-2">
      {invoice.status === 'sent' ? <Button variant="accent" loading={action.busy} onClick={share}>{t('admin.shareWhatsApp')}</Button> : null}
      {invoice.status === 'draft' ? <Button asChild variant="accent"><Link to={`/invoices/${id}/edit`}>{t('admin.editAndSend')}</Link></Button> : null}
      {salesman?.phone ? <Button onClick={() => openWhatsApp(salesman.phone, caption)}>{t('admin.openChat')}</Button> : null}
      <Button loading={action.busy} onClick={() => action.run(() => saveImage('admin-receipt', fileName), 'imageSaved')}>{t('admin.saveImage')}</Button>
      <Button loading={action.busy} onClick={() => action.run(() => printElement('admin-receipt', fileName), false)}>{t('admin.print')}</Button>
      {invoice.status === 'sent' ? <><Button asChild><Link to={`/invoices/${id}/edit`}>{t('admin.edit')}</Link></Button><Button variant="dangerGhost" onClick={() => setCancel(true)}>{t('admin.voidInvoice')}</Button></> : null}
      {invoice.status === 'draft' ? <Button variant="dangerGhost" onClick={() => setCancel(true)}>{t('admin.deleteDraft')}</Button> : null}
    </div>
    <ErrorText error={action.error} />
    <div className="grid items-start gap-5 lg:grid-cols-2"><FitWidth width={400}><Receipt id="admin-receipt" invoice={invoice} items={items} salesman={salesman} business={data.business} lang={printLang} /></FitWidth>
      <details className="rounded-lg border border-line bg-panel"><summary className="min-h-11 p-4 font-semibold">{t('admin.privateFigures')}</summary><dl className="grid grid-cols-2 gap-3 border-t border-line p-4"><dt>{t('admin.cost')}</dt><dd className="text-end"><Money value={figures.costTotal} /></dd><dt>{t('admin.profit')}</dt><dd className="text-end"><Money value={figures.profit} /></dd></dl></details>
    </div>
    <ConfirmDialog open={cancel} onOpenChange={setCancel} title={t(invoice.status === 'draft' ? 'admin.deleteDraft' : 'admin.voidInvoice')} description={t(invoice.status === 'draft' ? 'admin.deleteDraftText' : 'admin.voidInvoiceText')} confirmLabel={t(invoice.status === 'draft' ? 'admin.delete' : 'admin.voidInvoice')} loading={action.busy} onConfirm={async () => {
      if (await action.run(() => invoice.status === 'draft' ? repo.deleteDraftInvoice(id) : repo.voidInvoice(id), invoice.status === 'draft' ? 'deleted' : 'invoiceVoided')) { setCancel(false); if (invoice.status === 'draft') navigate('/invoices', { replace: true }) }
    }} />
  </div>
}
