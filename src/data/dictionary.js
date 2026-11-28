/**
 * Bilingual Dictionary for Sabzi Mandi Invoicing System
 * Provides English and Urdu mappings for vegetables, units, and invoice labels.
 * Exact Nastaliq labels matching the reference invoice.
 */

export const INITIAL_VEGETABLES = [
  { id: 'potato', en: 'Potato', ur: 'آلو', defaultUnit: 'kg' },
  { id: 'onion', en: 'Onion', ur: 'پیاز', defaultUnit: 'kg' },
  { id: 'tomato', en: 'Tomato', ur: 'ٹماٹر', defaultUnit: 'kg' },
  { id: 'ginger', en: 'Ginger', ur: 'ادرک', defaultUnit: 'kg' },
  { id: 'garlic', en: 'Garlic', ur: 'لہسن', defaultUnit: 'kg' },
  { id: 'green_chili', en: 'Green Chili', ur: 'ہری مرچ', defaultUnit: 'kg' },
  { id: 'coriander', en: 'Coriander', ur: 'دھنیا', defaultUnit: 'Bundle' },
  { id: 'mint', en: 'Mint', ur: 'پودینہ', defaultUnit: 'Bundle' },
  { id: 'lemon', en: 'Lemon', ur: 'لیموں', defaultUnit: 'kg' },
  { id: 'okra', en: 'Okra (Bhindi)', ur: 'بھنڈی', defaultUnit: 'kg' },
  { id: 'bitter_gourd', en: 'Bitter Gourd (Karela)', ur: 'کریلا', defaultUnit: 'kg' },
  { id: 'bottle_gourd', en: 'Bottle Gourd (Kaddu)', ur: 'کدو', defaultUnit: 'kg' },
  { id: 'eggplant', en: 'Eggplant (Baingan)', ur: 'بینگن', defaultUnit: 'kg' },
  { id: 'cauliflower', en: 'Cauliflower (Gobhi)', ur: 'گوبھی', defaultUnit: 'kg' },
  { id: 'cabbage', en: 'Cabbage (Band Gobhi)', ur: 'بند گوبھی', defaultUnit: 'kg' },
  { id: 'spinach', en: 'Spinach (Palak)', ur: 'پالک', defaultUnit: 'kg' },
  { id: 'peas', en: 'Peas (Matar)', ur: 'مٹر', defaultUnit: 'kg' },
  { id: 'carrot', en: 'Carrot (Gajar)', ur: 'گاجر', defaultUnit: 'kg' },
  { id: 'radish', en: 'Radish (Mooli)', ur: 'مولی', defaultUnit: 'kg' },
  { id: 'turnip', en: 'Turnip (Shaljam)', ur: 'شلجم', defaultUnit: 'kg' },
  { id: 'cucumber', en: 'Cucumber (Kheera)', ur: 'کھیرا', defaultUnit: 'kg' },
  { id: 'capsicum', en: 'Capsicum (Shimla Mirch)', ur: 'شملہ مرچ', defaultUnit: 'kg' },
  { id: 'tinda', en: 'Tinda (Round Gourd)', ur: 'ٹینڈا', defaultUnit: 'kg' },
  { id: 'arvi', en: 'Arvi (Taro Root)', ur: 'اروی', defaultUnit: 'kg' },
  { id: 'fenugreek', en: 'Fenugreek (Methi)', ur: 'میتھی', defaultUnit: 'Bundle' },
  { id: 'green_onion', en: 'Green Onion', ur: 'ہرا پیاز', defaultUnit: 'kg' },
  { id: 'tori', en: 'Ridge Gourd (Tori)', ur: 'توری', defaultUnit: 'kg' },
  { id: 'pumpkin', en: 'Pumpkin (Halwa Kaddu)', ur: 'حلوہ کدو', defaultUnit: 'kg' },
  { id: 'beetroot', en: 'Beetroot (Chukandar)', ur: 'چکندر', defaultUnit: 'kg' },
]

export const UNITS = [
  { id: 'kg', en: 'kg', ur: 'کلو' },
  { id: 'daari', en: 'Daari 5kg', ur: 'دھڑی' },
  { id: 'mann', en: 'Mann 40kg', ur: 'من' },
  { id: 'bundle', en: 'Bundle', ur: 'گڈی' },
  { id: 'bag', en: 'Bag', ur: 'بوری' },
  { id: 'dozen', en: 'Dozen', ur: 'درجن' },
  { id: 'piece', en: 'Piece', ur: 'عدد' },
]

export const INVOICE_LABELS = {
  en: {
    appTitle: 'Sabzi Mandi Invoicing',
    appSubtitle: 'Wholesale Supply Billing & Ledger',
    invoiceTitle: 'Daily Bill',
    defaultCompanyName: 'Wholesale Sabzi Supply',
    date: 'Date',
    shopkeeper: 'Shopkeeper',
    shopkeeperPlaceholder: 'Select or enter shopkeeper name',
    item: 'Item',
    qty: 'Qty',
    rate: 'Rate',
    total: 'Total',
    todayBill: "Today's Bill",
    previousBalance: 'Previous Balance',
    cashPaid: 'Cash Received',
    remainingBalance: 'Remaining Balance / Total Due',
    totalPayable: 'Total Payable',
    currencyPrefix: 'Rs.',
    rupees: 'Rs.',
    thankYou: 'Thank you for your business! Please keep this receipt.',
    note: 'Note: Please verify weight and quality upon delivery.',
    itemCount: 'Total Items',
    allRatesWholesale: 'All rates are wholesale',
    computerizedReceipt: 'Computerized Receipt',
    srNo: 'Sr.',
  },
  ur: {
    appTitle: 'سبزی منڈی بل میکر',
    appSubtitle: 'تھوک سبزی سپلائی بل اور کھاتہ',
    invoiceTitle: 'روزانہ بل',
    defaultCompanyName: 'ہول سیل سبزی سپلائی',
    date: 'تاریخ',
    shopkeeper: 'دکاندار',
    shopkeeperPlaceholder: 'دکاندار کا نام منتخب یا درج کریں',
    item: 'سبزی',
    qty: 'وزن',
    rate: 'ریٹ',
    total: 'رقم',
    todayBill: 'آج کا کل بل',
    previousBalance: 'سابقہ بقایا',
    cashPaid: 'وصول شدہ',
    remainingBalance: 'کل بقایا رقم / کل واجب الادا رقم',
    totalPayable: 'کل واجب الادا',
    currencyPrefix: 'روپے',
    rupees: 'روپے',
    thankYou: 'کاروبار کا شکریہ! برائے مہربانی رسید سنبھال کر رکھیں۔',
    note: 'نوٹ: مال وصول کرتے وقت وزن اور کوالٹی تسلی فرما لیں۔',
    itemCount: 'کل آئٹمز',
    allRatesWholesale: 'تمام ریٹس ہول سیل ہیں',
    computerizedReceipt: 'کمپیوٹرائزڈ رسید',
    srNo: 'نمبر',
  },
}

/**
 * Helper to get translated unit text (100% pure Urdu in ur mode, 100% English in en mode)
 */
export function getUnitLabel(unitValue, lang = 'en') {
  if (!unitValue) return ''
  const unit = UNITS.find(
    (u) =>
      u.id.toLowerCase() === unitValue.toLowerCase() ||
      u.en.toLowerCase() === unitValue.toLowerCase() ||
      u.ur === unitValue
  )
  if (!unit) return unitValue
  return lang === 'ur' ? unit.ur : unit.en
}

/**
 * Helper to get translated vegetable name (100% pure Urdu in ur mode, 100% English in en mode)
 */
export function getVegetableName(item, lang = 'en') {
  if (!item) return ''
  if (lang === 'ur') {
    return item.ur || item.name || item.en || ''
  }
  return item.en || item.name || item.ur || ''
}

/**
 * Clean shopkeeper name: in Urdu mode remove any English in parentheses so it is 100% Urdu
 */
export function formatShopkeeperForInvoice(name, lang = 'en') {
  if (!name || !name.trim()) {
    return lang === 'ur' ? 'خان صاحب سبزی فروش' : 'Valued Customer'
  }
  const str = name.trim()
  if (lang === 'ur') {
    const cleaned = str.replace(/\s*\([A-Za-z0-9\s-]+\)/g, '').trim()
    return cleaned || str
  }
  const engMatch = str.match(/\(([A-Za-z0-9\s-]+)\)/)
  if (engMatch && engMatch[1]) {
    return engMatch[1].trim()
  }
  return str
}

/**
 * Clean company name: in Urdu mode remove any English in parentheses so it is 100% Urdu
 */
export function formatCompanyForInvoice(name, lang = 'en') {
  if (!name || !name.trim()) {
    return lang === 'ur' ? 'ہول سیل سبزی سپلائی' : 'Wholesale Sabzi Supply'
  }
  const str = name.trim()
  if (lang === 'ur') {
    const cleaned = str.replace(/\s*\([A-Za-z0-9\s-]+\)/g, '').trim()
    return cleaned || str
  }
  const engMatch = str.match(/\(([A-Za-z0-9\s-]+)\)/)
  if (engMatch && engMatch[1]) {
    return engMatch[1].trim()
  }
  return str
}
