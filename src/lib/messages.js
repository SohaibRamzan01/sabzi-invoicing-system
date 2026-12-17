import { nameOf, translate } from '@/i18n/translate'
import { formatDate, formatNumber, formatQuantity, formatRate } from './format'
import { unitLabel } from './units'

const rupees = (value) => `Rs. ${Number(value) < 0 ? '-' : ''}${formatNumber(Math.abs(Number(value) || 0))}`

/** Only fields a customer may see are read here. Costs are never passed in. */
export function invoiceMessage({ invoice, items, salesman, business, lang }) {
  const t = (key, params) => translate(lang, key, params)
  const payable = Number(invoice.items_total) + Number(invoice.previous_balance) - Number(invoice.cash_paid)
  const lines = [
    `*${nameOf(business, lang) || t('app.name')}*`,
    `${t('receipt.title')} ${invoice.invoice_no}`.trim(),
    `${t('receipt.customer')}: ${nameOf(salesman, lang)}`,
    `${t('receipt.date')}: ${formatDate(invoice.invoice_date, lang)}`,
    '',
    ...items.map((item, i) => {
      const unit = unitLabel(item.unit, lang)
      const base = unitLabel(item.base_unit, lang)
      return `${i + 1}. ${nameOf(item, lang)}: ${formatQuantity(item.quantity)} ${unit} × Rs. ${formatRate(item.rate_per_base)}/${base} = ${rupees(item.line_total)}`
    }),
    '',
    `${t('receipt.todayBill')}: *${rupees(invoice.items_total)}*`,
  ]
  if (Number(invoice.previous_balance)) lines.push(`${t(Number(invoice.previous_balance) > 0 ? 'receipt.previous' : 'receipt.advance')}: ${rupees(Math.abs(invoice.previous_balance))}`)
  if (Number(invoice.cash_paid)) lines.push(`${t('receipt.cash')}: ${rupees(invoice.cash_paid)}`)
  lines.push(`${t('receipt.payable')}: *${rupees(payable)}*`)
  if (invoice.due_date) lines.push(`${t('receipt.due')}: *${formatDate(invoice.due_date, lang)}*`)
  return lines.join('\n')
}

export function rateListMessage({ rows, business, date, lang }) {
  const t = (key, params) => translate(lang, key, params)
  return [
    `*${nameOf(business, lang) || t('app.name')}*`,
    `${t('rates.title')} ${formatDate(date, lang)}`,
    '',
    ...rows.map((row) => `${nameOf(row, lang)}: Rs. ${formatRate(row.rate)}/${unitLabel(row.baseUnit, lang)}${row.isStale ? ` (${formatDate(row.sourceDate, lang, { year: false })})` : ''}`),
  ].join('\n')
}

export function orderMessage({ items, salesman, lang }) {
  const t = (key, params) => translate(lang, key, params)
  return [
    `*${t('order.message', { name: nameOf(salesman, lang) })}*`,
    ...items.map((item) => `${nameOf(item, lang)}: ${formatQuantity(item.quantity)} ${unitLabel(item.unit, lang)}`),
  ].join('\n')
}
