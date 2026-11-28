import React, { useState } from 'react'
import {
  Download,
  Share2,
  Printer,
  MessageCircle,
  Copy,
  Check,
} from 'lucide-react'
import {
  INVOICE_LABELS,
  getVegetableName,
  getUnitLabel,
  formatShopkeeperForInvoice,
  formatCompanyForInvoice,
} from '../data/dictionary'
import { formatPKR, formatDisplayDate } from '../utils/calculations'
import {
  downloadInvoiceImage,
  shareInvoiceImage,
  openWhatsAppWithMessage,
  generateWhatsAppTextMessage,
} from '../utils/exporter'

export default function InvoicePreview({ invoice }) {
  const [lang, setLang] = useState('ur') // 'ur' or 'en'
  const [isExporting, setIsExporting] = useState(false)
  const [copiedText, setCopiedText] = useState(false)
  const [feedbackMsg, setFeedbackMsg] = useState('')

  const t = INVOICE_LABELS[lang]
  const isUrdu = lang === 'ur'
  const totals = invoice.totals || {}
  const items = invoice.items || []

  // Clean company & shopkeeper names (strictly 100% pure Urdu or 100% English)
  const displayCompanyName = formatCompanyForInvoice(invoice.companyName, lang)
  const displayShopkeeperName = formatShopkeeperForInvoice(invoice.shopName, lang)

  // Handle Download PNG
  const handleDownload = async () => {
    try {
      setIsExporting(true)
      setFeedbackMsg(isUrdu ? 'تصویر تیار ہو رہی ہے...' : 'Generating 3x high-res image...')
      await downloadInvoiceImage(invoice, lang, 'invoice-capture')
      setFeedbackMsg(isUrdu ? 'بل ڈاؤنلوڈ ہو گیا!' : 'Invoice downloaded successfully!')
      setTimeout(() => setFeedbackMsg(''), 3000)
    } catch (err) {
      console.error('Download error', err)
      setFeedbackMsg(err.message || 'Failed to download image. Try again.')
    } finally {
      setIsExporting(false)
    }
  }

  // Handle WhatsApp / Phone Share
  const handleShare = async () => {
    try {
      setIsExporting(true)
      setFeedbackMsg(isUrdu ? 'شیئر مینو کھل رہا ہے...' : 'Preparing image for share...')
      const result = await shareInvoiceImage(invoice, lang, 'invoice-capture')

      if (result.method === 'web-share' && result.success) {
        setFeedbackMsg(isUrdu ? 'کامیابی سے شیئر کیا گیا!' : 'Shared successfully!')
      } else if (result.method === 'download-fallback') {
        setFeedbackMsg(
          isUrdu
            ? 'بل ڈاؤنلوڈ ہو گیا! براہ راست واٹس ایپ پر بھیجیں۔'
            : 'Downloaded! Ready to send on WhatsApp.'
        )
      }
      setTimeout(() => setFeedbackMsg(''), 3500)
    } catch (err) {
      console.error('Share error', err)
      setFeedbackMsg(err.message || 'Could not share image. Download fallback triggered.')
    } finally {
      setIsExporting(false)
    }
  }

  // Handle WhatsApp direct message
  const handleWhatsAppChat = () => {
    openWhatsAppWithMessage(invoice, lang)
  }

  // Handle copy text breakdown
  const handleCopyText = () => {
    const text = generateWhatsAppTextMessage(invoice, lang)
    navigator.clipboard.writeText(text)
    setCopiedText(true)
    setTimeout(() => setCopiedText(false), 2000)
  }

  // Handle browser print
  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="space-y-4">
      {/* Top Controls Bar: Language Toggle and Export Buttons */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/90 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Prominent 1-click Language Toggle */}
          <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setLang('ur')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                isUrdu
                  ? 'bg-gradient-to-r from-emerald-900 to-teal-900 text-white shadow-sm'
                  : 'text-slate-700 hover:text-black font-semibold hover:bg-slate-200/60'
              }`}
            >
              <span className="font-urdu text-sm font-bold">اردو</span>
              <span className="text-[10px] opacity-80">(Urdu)</span>
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                !isUrdu
                  ? 'bg-gradient-to-r from-emerald-900 to-teal-900 text-white shadow-sm'
                  : 'text-slate-700 hover:text-black font-semibold hover:bg-slate-200/60'
              }`}
            >
              <span>English</span>
              <span className="text-[10px] opacity-80">(EN)</span>
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleDownload}
              disabled={isExporting || items.length === 0}
              className="px-3 py-1.5 text-xs font-extrabold bg-[#1B4326] hover:bg-[#14321d] disabled:opacity-50 text-white rounded-xl transition-all flex items-center gap-1.5 shadow-sm active:scale-95 border border-emerald-900"
              title="Download 3x High-Res PNG"
            >
              <Download className="w-3.5 h-3.5 text-emerald-300" />
              <span>Download PNG</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              disabled={isExporting || items.length === 0}
              className="px-3.5 py-1.5 text-xs font-extrabold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 text-white rounded-xl transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
              title="Share via WhatsApp / Phone"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleWhatsAppChat}
              disabled={items.length === 0}
              className="p-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 border border-emerald-300 rounded-xl transition active:scale-95"
              title="Open WhatsApp with Text Summary"
            >
              <MessageCircle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              disabled={items.length === 0}
              className="p-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 border border-slate-300 rounded-xl transition active:scale-95"
              title="Copy bill text for WhatsApp"
            >
              {copiedText ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              disabled={items.length === 0}
              className="p-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 border border-slate-300 rounded-xl transition active:scale-95"
              title="Print Receipt"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Feedback Message Banner */}
        {feedbackMsg && (
          <div className="mt-2.5 p-2 text-xs font-semibold text-emerald-900 bg-emerald-100 border border-emerald-300 rounded-xl text-center animate-in fade-in">
            {feedbackMsg}
          </div>
        )}
      </div>

      {/* Invoice Card Container with Realistic Presentation Mat */}
      <div className="bg-gradient-to-b from-slate-200/60 via-slate-100/40 to-slate-200/60 p-3 sm:p-5 rounded-3xl border border-slate-300/60 shadow-inner flex justify-center overflow-x-auto pb-6">
        {/*
          THE INVOICE RECEIPT CONTAINER (#invoice-capture)
          - Exactly 400px fixed width
          - Pure white (#FFFFFF) background
          - Typography: Authentic Noto Nastaliq Urdu (matching reference image)
          - No Bismillah
          - 100% Urdu in Urdu mode, 100% English in English mode
          - STRICT PRIVACY: Zero Mandi Rates or Margins are present!
        */}
        <div
          id="invoice-capture"
          dir={isUrdu ? 'rtl' : 'ltr'}
          style={{
            width: '400px',
            maxWidth: '400px',
            minWidth: '400px',
            backgroundColor: '#ffffff',
            color: '#000000',
            lineHeight: isUrdu ? '2.1' : '1.5',
            letterSpacing: '0px',
          }}
          className={`inv-container capture-container p-4 shadow-xl rounded-2xl text-sm ${
            isUrdu ? 'font-urdu' : 'font-sans'
          }`}
        >
          {/* 1. TOP HEADER BANNER: Pale Sage (#EFF5E6) with rounded-b-2xl */}
          <div className="inv-header-banner pt-7 pb-9 px-4 text-center">
            {/* Dynamic Company Name in large bold dark forest green (#1B4326) Nastaliq */}
            <h1
              style={{
                color: '#1B4326',
                letterSpacing: '0px',
                lineHeight: isUrdu ? '2.3' : '1.3',
              }}
              className="inv-company-title text-2xl sm:text-3xl font-bold px-2 pb-1"
            >
              {displayCompanyName}
            </h1>

            {/* Overlapping Solid Forest Green Pill Badge: روزانہ بل / Daily Bill */}
            <div className="absolute left-0 right-0 -bottom-4 flex justify-center">
              <span
                style={{
                  backgroundColor: '#1B4326',
                  color: '#FFFFFF',
                  padding: '6px 26px 8px 26px',
                  letterSpacing: '0px',
                  lineHeight: isUrdu ? '1.9' : '1.5',
                }}
                className="inv-daily-badge text-sm font-bold rounded-full uppercase"
              >
                {t.invoiceTitle}
              </span>
            </div>
          </div>

          {/* 2. SHOPKEEPER & DATE CARD: White box with 1.5px solid #1B4326 border */}
          <div className="inv-meta-card mt-8 p-3.5 rounded-xl space-y-1 text-sm">
            {/* Top row: Shopkeeper */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span style={{ color: '#000000' }} className="font-extrabold text-base">
                  {t.shopkeeper}:
                </span>
                <span style={{ color: '#000000' }} className="font-bold text-base">
                  {displayShopkeeperName}
                </span>
              </div>
            </div>

            {/* Bottom row: Date */}
            <div className="flex items-center justify-between pt-1">
              <span style={{ color: '#000000' }} className="font-bold text-sm">
                {t.date}:
              </span>
              <span style={{ color: '#000000' }} className="font-bold text-sm">
                {formatDisplayDate(invoice.invoiceDate, lang)}
              </span>
            </div>
          </div>

          {/* 3. STRUCTURED 4-COLUMN KHATA TABLE (Clear 1px solid #1B4326 grid lines) */}
          <div className="mt-4">
            <table className="inv-table w-full text-sm border-collapse">
              <thead>
                <tr className="font-bold text-base">
                  <th
                    style={{
                      border: '1px solid #1B4326',
                      borderBottom: '2px solid #1B4326',
                      padding: '8px 6px',
                      color: '#000000',
                    }}
                    className={isUrdu ? 'text-center' : 'text-left'}
                  >
                    {t.item}
                  </th>
                  <th
                    style={{
                      border: '1px solid #1B4326',
                      borderBottom: '2px solid #1B4326',
                      padding: '8px 4px',
                      color: '#000000',
                    }}
                    className="text-center whitespace-nowrap"
                  >
                    {t.qty}
                  </th>
                  <th
                    style={{
                      border: '1px solid #1B4326',
                      borderBottom: '2px solid #1B4326',
                      padding: '8px 6px',
                      color: '#000000',
                    }}
                    className="text-center whitespace-nowrap"
                  >
                    {t.rate}
                  </th>
                  <th
                    style={{
                      border: '1px solid #1B4326',
                      borderBottom: '2px solid #1B4326',
                      padding: '8px 6px',
                      color: '#000000',
                    }}
                    className="text-center whitespace-nowrap"
                  >
                    {t.total}
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      style={{ color: '#94a3b8', border: '1px solid #1B4326' }}
                      className="py-8 text-center font-medium"
                    >
                      {isUrdu ? 'کوئی سبزی شامل نہیں ہے' : 'No items added yet'}
                    </td>
                  </tr>
                ) : (
                  items.map((item, index) => {
                    const vegName = getVegetableName(item, lang)
                    const unitName = getUnitLabel(item.unit, lang)

                    return (
                      <tr key={item.id || index}>
                        {/* Vegetable Name */}
                        <td
                          style={{
                            border: '1px solid #1B4326',
                            padding: '10px 8px',
                            color: '#000000',
                          }}
                          className={`font-bold text-base ${isUrdu ? 'text-center' : 'text-left'}`}
                        >
                          <span>{vegName}</span>
                        </td>

                        {/* Quantity with Unit */}
                        <td
                          style={{
                            border: '1px solid #1B4326',
                            padding: '10px 6px',
                            color: '#000000',
                          }}
                          className="text-center whitespace-nowrap font-bold text-base"
                        >
                          <span className="num-font">{item.quantity}</span>
                          <span className="mx-1">{unitName}</span>
                        </td>

                        {/* Customer Selling Rate (Never Mandi Cost) */}
                        <td
                          style={{
                            border: '1px solid #1B4326',
                            padding: '10px 6px',
                            color: '#000000',
                          }}
                          className="text-center font-bold whitespace-nowrap text-base num-font"
                        >
                          {formatPKR(item.sellingRate, { withPrefix: false })}
                        </td>

                        {/* Line Total */}
                        <td
                          style={{
                            border: '1px solid #1B4326',
                            padding: '10px 6px',
                            color: '#000000',
                          }}
                          className="text-center font-extrabold whitespace-nowrap text-base num-font"
                        >
                          {formatPKR(item.lineTotal, { withPrefix: false })}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* 4. META INFO STRIP: Clean borderless row matching image */}
          <div
            style={{ color: '#000000' }}
            className="inv-strip flex items-center justify-between text-sm font-bold px-1 py-2 my-1"
          >
            <span>{t.allRatesWholesale}</span>
            <span className="flex items-center gap-1">
              <span>{t.itemCount}:</span>
              <span className="num-font font-extrabold">{items.length}</span>
            </span>
          </div>

          {/* 5. COLOR-CODED SUMMARY BARS (Stacked Rounded Pills matching reference) */}
          <div className="space-y-2.5">
            {/* Today's Bill: Neutral gray #E2E4E6 with bold black text */}
            <div
              style={{
                backgroundColor: '#E2E4E6',
                color: '#000000',
              }}
              className="inv-bar-today rounded-xl px-4 py-3 flex justify-between items-center"
            >
              <span className="text-base font-bold">{t.todayBill}</span>
              <span className="text-lg font-extrabold flex items-baseline gap-1">
                <span className="num-font">{formatPKR(totals.todayBill || 0, { withPrefix: false })}</span>
                <span className="text-sm font-bold">{t.rupees}</span>
              </span>
            </div>

            {/* Previous Balance: Light amber #FEF3C7 with dark amber text #92400E (Only if > 0) */}
            {totals.previousBalance > 0 && (
              <div
                style={{
                  backgroundColor: '#FEF3C7',
                  color: '#92400E',
                }}
                className="inv-bar-prev rounded-xl px-4 py-3 flex justify-between items-center"
              >
                <span className="text-sm font-bold">{t.previousBalance}</span>
                <span className="text-base font-extrabold flex items-baseline gap-1">
                  <span className="num-font">{formatPKR(totals.previousBalance, { withPrefix: false })}</span>
                  <span className="text-sm font-bold">{t.rupees}</span>
                </span>
              </div>
            )}

            {/* Cash Received: Pastel green #C2EABD with dark green text #14532D */}
            <div
              style={{
                backgroundColor: '#C2EABD',
                color: '#000000',
              }}
              className="inv-bar-paid rounded-xl px-4 py-3 flex justify-between items-center"
            >
              <span className="text-base font-bold">{t.cashPaid}</span>
              <span className="text-lg font-extrabold flex items-baseline gap-1">
                <span className="num-font">{formatPKR(totals.cashPaid || 0, { withPrefix: false })}</span>
                <span className="text-sm font-bold">{t.rupees}</span>
              </span>
            </div>

            {/* Remaining Balance: Pastel coral/red #FCA5A5 with dark red text #7F1D1D */}
            <div
              style={{
                backgroundColor: '#FCA5A5',
                color: '#7F1D1D',
              }}
              className="inv-bar-due rounded-xl px-4 py-3 flex justify-between items-center shadow-xs"
            >
              <span className="text-base font-black">{t.remainingBalance}</span>
              <span className="text-xl font-black flex items-baseline gap-1">
                <span className="num-font">{formatPKR(totals.remainingBalance || 0, { withPrefix: false })}</span>
                <span className="text-base font-bold">{t.rupees}</span>
              </span>
            </div>
          </div>

          {/* 6. CLEAN FOOTER */}
          <div className="mt-6 space-y-2 text-center">
            {/* Centered bold note */}
            <p style={{ color: '#000000' }} className="inv-footer-note text-sm font-bold px-1">
              {t.thankYou}
            </p>

            {/* Smaller centered sub-note */}
            <p style={{ color: '#1E293B' }} className="inv-footer-sub text-xs font-semibold px-2">
              {t.note}
            </p>

            {/* Bottom-most split row */}
            <div
              style={{ color: '#000000' }}
              className="inv-footer-meta pt-4 mt-2 border-t border-dashed border-slate-300 flex justify-between items-center text-xs font-bold px-1"
            >
              <span className="num-font">{invoice.invoiceDate}</span>
              <span>{t.computerizedReceipt}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
