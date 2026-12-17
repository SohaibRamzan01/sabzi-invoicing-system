import { nameOf, translate } from '@/i18n'
import { formatDate, formatNumber, formatQuantity, formatRate } from '@/lib/format'
import { unitLabel } from '@/lib/units'

const GREEN = '#1b4326'
const cell = { border: `1px solid ${GREEN}`, padding: '6px 5px', verticalAlign: 'middle' }

function Amount({ value, size = 18 }) {
  return <span dir="ltr" className="num-font" style={{ fontSize: size, fontWeight: 800, whiteSpace: 'nowrap' }}>Rs. {Number(value) < 0 ? '−' : ''}{formatNumber(Math.abs(value))}</span>
}

function Bar({ label, value, background, color = '#000000', strong }) {
  return (
    <div style={{ background, color, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, borderRadius: 10, padding: strong ? '10px 14px' : '6px 14px' }}>
      <span style={{ fontSize: strong ? 17 : 15, fontWeight: 700 }}>{label}</span>
      <Amount value={value} size={strong ? 22 : 17} />
    </div>
  )
}

/**
 * Customer receipt, fixed 400 px so every saved image looks the same.
 * Takes invoice rows only: mandi cost and profit have no way in.
 */
export function Receipt({ id = 'receipt', invoice, items, salesman, business, lang }) {
  const t = (key, params) => translate(lang, key, params)
  const urdu = lang === 'ur'
  const previous = Number(invoice.previous_balance) || 0
  const cash = Number(invoice.cash_paid) || 0
  const payable = Number(invoice.items_total) + previous - cash
  const lh = urdu ? 2 : 1.45
  return (
    <div id={id} lang={lang} dir={urdu ? 'rtl' : 'ltr'} className={urdu ? 'font-urdu' : 'num-font'} style={{ width: 400, boxSizing: 'border-box', padding: 14, background: '#ffffff', color: '#000000', fontSize: 14, lineHeight: lh, letterSpacing: 0 }}>
      <div style={{ background: '#eff5e6', color: GREEN, borderRadius: 12, textAlign: 'center', padding: '10px 12px 12px' }}>
        <div style={{ fontSize: 25, fontWeight: 700, lineHeight: urdu ? 2.1 : 1.3 }}>{nameOf(business, lang) || t('app.name')}</div>
        {business?.phone || business?.address ? (
          <div style={{ fontSize: 13 }}>
            {business.address ? <span>{business.address} </span> : null}
            {business.phone ? <span dir="ltr" className="num-font" style={{ display: 'inline-block' }}>{business.phone}</span> : null}
          </div>
        ) : null}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 4px' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, color: '#3d463f' }}>{t('receipt.customer')}</div>
          <div style={{ fontSize: 17, fontWeight: 700 }}>{nameOf(salesman, lang)}</div>
        </div>
        <div style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
          <div style={{ fontWeight: 700 }}>{formatDate(invoice.invoice_date, lang)}</div>
          {invoice.invoice_no ? <div style={{ fontSize: 12, color: '#3d463f' }}>{t('receipt.number')} <span dir="ltr" className="num-font" style={{ display: 'inline-block' }}>{invoice.invoice_no}</span></div> : null}
          {invoice.status === 'void' ? <div style={{ color: '#ab2419', fontWeight: 700 }}>{t('receipt.void')}</div> : null}
        </div>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#eff5e6', color: GREEN }}>
            {['item', 'quantity', 'rate', 'amount'].map((key) => (
              <th key={key} style={{ ...cell, fontSize: 13, fontWeight: 700, textAlign: key === 'item' ? 'start' : 'center' }}>{t(`receipt.${key}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td style={{ ...cell, fontSize: 15, fontWeight: 700 }}>{nameOf(item, lang)}</td>
              <td style={{ ...cell, textAlign: 'center', whiteSpace: 'nowrap' }}>
                <div style={{ fontWeight: 700 }}><span className="num-font">{formatQuantity(item.quantity)}</span> {unitLabel(item.unit, lang)}</div>
                {item.unit !== item.base_unit ? <div style={{ fontSize: 12, color: '#3d463f' }}><span className="num-font">{formatQuantity(item.base_quantity)}</span> {unitLabel(item.base_unit, lang)}</div> : null}
              </td>
              <td style={{ ...cell, textAlign: 'center', whiteSpace: 'nowrap' }}>
                <span className="num-font" style={{ fontSize: 15, fontWeight: 700 }}>{formatRate(item.rate_per_base)}</span>
                <span style={{ fontSize: 12, color: '#3d463f' }}> /{unitLabel(item.base_unit, lang)}</span>
              </td>
              <td className="num-font" style={{ ...cell, textAlign: 'center', fontSize: 15, fontWeight: 800 }}>{formatNumber(item.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ fontSize: 13, padding: '4px 4px 8px' }}>{t('receipt.count')}: <span className="num-font" style={{ fontWeight: 700 }}>{items.length}</span></div>

      <div style={{ display: 'grid', gap: 6 }}>
        <Bar label={t('receipt.todayBill')} value={invoice.items_total} background="#e9ebe6" />
        {previous ? <Bar label={t(previous > 0 ? 'receipt.previous' : 'receipt.advance')} value={Math.abs(previous)} background="#fcf0d3" color="#6b4500" /> : null}
        {cash ? <Bar label={t('receipt.cash')} value={cash} background="#d5ecd0" /> : null}
        <Bar strong label={t(payable < 0 ? 'receipt.credit' : 'receipt.payable')} value={Math.abs(payable)} background={GREEN} color="#ffffff" />
        {invoice.due_date && payable > 0 ? (
          <div style={{ border: '2px solid #ab2419', color: '#ab2419', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 12px', fontWeight: 700 }}>
            <span>{t('receipt.due')}</span>
            <span style={{ fontSize: 17 }}>{formatDate(invoice.due_date, lang)}</span>
          </div>
        ) : null}
      </div>
      {invoice.note ? <div style={{ padding: '8px 4px 0', overflowWrap: 'anywhere' }}>{invoice.note}</div> : null}
      <div style={{ textAlign: 'center', fontSize: 12, color: '#3d463f', paddingTop: 10 }}>{t('receipt.thanks')}</div>
    </div>
  )
}
