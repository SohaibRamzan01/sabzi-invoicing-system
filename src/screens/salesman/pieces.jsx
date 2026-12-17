import { Link } from 'react-router'
import { Badge, Button, Empty, Money, Row } from '@/components/ui'
import { useI18n } from '@/i18n'
import { formatDate } from '@/lib/format'
import { dueStatus } from '@/lib/dates'

export function NewOrderButton({ variant = 'accent' }) {
  const { t } = useI18n()
  return <Button variant={variant} asChild><Link to="/order/new">{t('nav.newOrder')}</Link></Button>
}

export function NoRows({ kind, action }) {
  const { t } = useI18n()
  return <Empty title={t(`salesman.empty.${kind}`)} text={t(`salesman.empty.${kind}Help`)} action={action === undefined ? <NewOrderButton variant="brand" /> : action} />
}

export function DueBadge({ due }) {
  const { t } = useI18n()
  if (!due) return null
  return <Badge tone={due.state === 'overdue' ? 'danger' : due.state === 'paid' ? 'success' : ['today', 'upcoming'].includes(due.state) ? 'warn' : 'neutral'}>
    {t(`salesman.due.${due.state}`, { count: due.days })}
  </Badge>
}

export function Balance({ ledger }) {
  const { t, lang } = useI18n()
  return <section aria-live="polite" className="grid gap-3 py-3">
    <h2 className="font-semibold">{t(ledger.balance < 0 ? 'salesman.advance' : 'salesman.balance')}</h2>
    <Money value={Math.abs(ledger.balance)} className="max-w-full text-[clamp(1.5rem,7vw,3rem)] font-extrabold" />
    {ledger.nextDueDate ? <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>{t('salesman.nextDue', { date: formatDate(ledger.nextDueDate, lang) })}</span>
      <DueBadge due={dueStatus({ dueDate: ledger.nextDueDate, outstanding: ledger.balance })} />
    </div> : null}
  </section>
}

export function OrderRow({ order }) {
  const { t, lang } = useI18n()
  return <Row to={`/order/${order.id}`} title={t('salesman.orderOn', { date: formatDate(order.order_date, lang) })} subtitle={order.note} end={<Badge tone={order.status === 'accepted' ? 'brand' : 'neutral'}>{t(`salesman.status.${order.status}`)}</Badge>} />
}

export function InvoiceRow({ invoice, ledger }) {
  const { t, lang } = useI18n()
  return <Row to={`/invoices/${invoice.id}`} title={t('salesman.billNumber', { number: invoice.invoice_no })} subtitle={invoice.due_date ? t('salesman.payBy', { date: formatDate(invoice.due_date, lang) }) : formatDate(invoice.invoice_date, lang)} end={<><Money value={invoice.items_total} />{invoice.status === 'void' ? <Badge>{t('salesman.status.cancelled')}</Badge> : <DueBadge due={ledger.invoices.find(row => row.id === invoice.id)?.due} />}</>} />
}
