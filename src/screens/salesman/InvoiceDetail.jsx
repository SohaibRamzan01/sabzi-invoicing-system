import { useRef, useState } from 'react'
import { useParams } from 'react-router'
import { toast } from 'sonner'
import { Button, SkeletonRows } from '@/components/ui'
import { PageHeader } from '@/components/layout/Page'
import { FitWidth } from '@/components/print/FitWidth'
import { Receipt } from '@/components/print/Receipt'
import { useRows } from '@/db/DataProvider'
import { useI18n } from '@/i18n'
import { formatDate } from '@/lib/format'
import { invoiceMessage } from '@/lib/messages'
import { printElement, saveImage, shareImage } from '@/lib/share'
import { useSalesmanData } from './useSalesmanData'
import { DueBadge, NoRows } from './pieces'
import { LanguageChoice } from './LanguageChoice'

export default function InvoiceDetail() {
  const { id } = useParams()
  const { t, lang } = useI18n()
  const [receiptLang, setReceiptLang] = useState(lang)
  const [busy, setBusy] = useState('')
  const lock = useRef(false)
  const { invoices, salesman, ledger, loading } = useSalesmanData()
  const allItems = useRows('invoice_items')
  const businesses = useRows('business')
  if (loading || !allItems || !businesses) return <SkeletonRows />
  const invoice = invoices.find(row => row.id === id)
  if (!invoice) return <NoRows kind="missing" />
  const items = allItems.filter(row => row.invoice_id === id).sort((a, b) => a.sort_order - b.sort_order)
  const business = businesses.find(row => row.id === 'main')
  const run = async action => {
    if (lock.current) return
    lock.current = true
    setBusy(action)
    try {
      const filename = invoice.invoice_no || invoice.id
      let result
      if (action === 'save') result = await saveImage('salesman-receipt', filename)
      if (action === 'share') result = await shareImage('salesman-receipt', filename, invoiceMessage({ invoice, items, salesman, business, lang: receiptLang }))
      if (action === 'print') await printElement('salesman-receipt', filename)
      if (result && result !== 'cancelled') toast.success(t(result === 'shared' ? 'salesman.shared' : 'salesman.imageSaved'))
    } catch { toast.error(t('salesman.exportFailed')) }
    finally {
      setBusy('')
      lock.current = false
    }
  }
  return <div className="grid gap-5">
    <PageHeader title={t('salesman.billNumber', { number: invoice.invoice_no })} back="/invoices" />
    <div className="flex flex-wrap items-center gap-3" aria-live="polite">
      <p className="text-lg font-bold">{invoice.due_date ? t('salesman.payBy', { date: formatDate(invoice.due_date, lang) }) : t('salesman.due.none')}</p>
      {invoice.status === 'void' ? <p>{t('salesman.status.cancelled')}</p> : <DueBadge due={ledger.invoices.find(row => row.id === id)?.due} />}
    </div>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <FitWidth width={400}><Receipt id="salesman-receipt" invoice={invoice} items={items} salesman={salesman} business={business} lang={receiptLang} /></FitWidth>
      <div className="grid gap-4">
        <LanguageChoice value={receiptLang} onChange={setReceiptLang} />
        <Button variant="accent" loading={busy === 'save'} disabled={Boolean(busy)} onClick={() => run('save')}>{t('salesman.saveImage')}</Button>
        <Button loading={busy === 'share'} disabled={Boolean(busy)} onClick={() => run('share')}>{t('salesman.share')}</Button>
        <Button loading={busy === 'print'} disabled={Boolean(busy)} onClick={() => run('print')}>{t('salesman.print')}</Button>
      </div>
    </div>
  </div>
}
