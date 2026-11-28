/**
 * Calculation and formatting utilities for Sabzi Invoicing System
 */

/**
 * Format a number cleanly in Pakistani Rupees (PKR) with commas and no decimals
 * e.g., 1450 -> "Rs. 1,450" (or "1,450" if withoutPrefix)
 */
export function formatPKR(val, { withPrefix = true, lang = 'en' } = {}) {
  const num = Number(val) || 0
  const rounded = Math.round(num)
  const formatted = new Intl.NumberFormat('en-PK').format(rounded)

  if (!withPrefix) return formatted

  if (lang === 'ur') {
    return `${formatted} روپے`
  }
  return `Rs. ${formatted}`
}

/**
 * Calculate selling rate from mandi purchase rate, margin %, and optional Rs. 5 rounding
 * sellingRate = Math.round(mandiRate * (1 + marginPercent / 100))
 * If roundToFive is true, rounds up to the nearest Rs. 5
 */
export function calculateSellingRate(mandiRate, marginPercent = 12, roundToFive = false) {
  const rate = Number(mandiRate) || 0
  const margin = Number(marginPercent) || 0

  if (rate <= 0) return 0

  let sellingRate = Math.round(rate * (1 + margin / 100))

  if (roundToFive) {
    sellingRate = Math.ceil(sellingRate / 5) * 5
  }

  return sellingRate
}

/**
 * Calculate line item total: quantity * sellingRate
 */
export function calculateLineTotal(quantity, sellingRate) {
  const qty = Number(quantity) || 0
  const rate = Number(sellingRate) || 0
  return Math.round(qty * rate)
}

/**
 * Calculate invoice aggregate totals
 */
export function calculateInvoiceTotals(items = [], previousBalance = 0, cashPaid = 0) {
  let totalMandiCost = 0
  let todayBill = 0

  items.forEach((item) => {
    const qty = Number(item.quantity) || 0
    const mandiRate = Number(item.mandiRate) || 0
    const sellingRate = Number(item.sellingRate) || 0

    totalMandiCost += qty * mandiRate
    todayBill += qty * sellingRate
  })

  totalMandiCost = Math.round(totalMandiCost)
  todayBill = Math.round(todayBill)

  const netProfit = todayBill - totalMandiCost
  const profitMarginPercent =
    totalMandiCost > 0 ? ((netProfit / totalMandiCost) * 100).toFixed(1) : 0

  const prevBal = Math.max(0, Number(previousBalance) || 0)
  const paid = Math.max(0, Number(cashPaid) || 0)

  // Total payable is today's bill + previous balance
  const totalPayable = todayBill + prevBal
  // Remaining balance is total payable - cash paid
  const remainingBalance = totalPayable - paid

  return {
    totalItems: items.length,
    totalMandiCost,
    todayBill,
    netProfit,
    profitMarginPercent: Number(profitMarginPercent),
    previousBalance: prevBal,
    cashPaid: paid,
    totalPayable,
    remainingBalance,
  }
}

/**
 * Format today's date in YYYY-MM-DD for input[type="date"]
 */
export function getTodayDateString() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Format date for display in English or Urdu
 * e.g., 28 Nov 2026 or 28 نومبر 2026
 */
export function formatDisplayDate(dateStr, lang = 'en') {
  if (!dateStr) return ''
  try {
    const [year, month, day] = dateStr.split('-')
    if (!year || !month || !day) return dateStr

    const date = new Date(year, month - 1, day)
    if (isNaN(date.getTime())) return dateStr

    if (lang === 'ur') {
      const urduMonths = [
        'جنوری',
        'فروری',
        'مارچ',
        'اپریل',
        'مئی',
        'جون',
        'جولائی',
        'اگست',
        'ستمبر',
        'اکتوبر',
        'نومبر',
        'دسمبر',
      ]
      return `${parseInt(day, 10)} ${urduMonths[date.getMonth()]} ${year}`
    }

    const options = { day: 'numeric', month: 'short', year: 'numeric' }
    return date.toLocaleDateString('en-GB', options)
  } catch {
    return dateStr
  }
}
