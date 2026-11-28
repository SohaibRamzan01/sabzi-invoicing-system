/**
 * LocalStorage management for Sabzi Invoicing System
 */

const STORAGE_KEYS = {
  COMPANY_NAME: 'sabzi_company_name',
  SHOPKEEPERS: 'sabzi_saved_shopkeepers',
  DEFAULT_MARGIN: 'sabzi_default_margin',
  ROUND_TO_FIVE: 'sabzi_round_to_five',
  CUSTOM_VEGETABLES: 'sabzi_custom_vegetables',
  ACTIVE_INVOICE: 'sabzi_active_invoice',
  SAVED_INVOICES: 'sabzi_saved_invoices_history',
}

const DEFAULT_SHOPKEEPERS = [
  'خان صاحب سبزی فروش (Khan Sabzi)',
  'ملک علی کریانہ اینڈ سبزی (Malik Store)',
  'حاجی بشیر سبزی شاپ (Haji Bashir)',
  'مدینہ ویجیٹیبلز (Madina Vegetables)',
  'چوہدری اکرم شاپ (Chaudhry Akram)',
  'بسم اللہ سبزی کارنر (Bismillah Corner)',
]

export function getStoredCompanyName() {
  return localStorage.getItem(STORAGE_KEYS.COMPANY_NAME) || 'بسم اللہ سبزی ہول سیل سپلائر (Bismillah Sabzi Supplier)'
}

export function setStoredCompanyName(name) {
  if (name !== undefined) {
    localStorage.setItem(STORAGE_KEYS.COMPANY_NAME, name)
  }
}

export function getStoredShopkeepers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SHOPKEEPERS)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch (e) {
    console.error('Error loading shopkeepers', e)
  }
  return DEFAULT_SHOPKEEPERS
}

export function saveShopkeeperName(name) {
  if (!name || !name.trim()) return
  const trimmed = name.trim()
  const list = getStoredShopkeepers()
  if (!list.includes(trimmed)) {
    const updated = [trimmed, ...list.slice(0, 49)] // Keep top 50
    localStorage.setItem(STORAGE_KEYS.SHOPKEEPERS, JSON.stringify(updated))
  }
}

export function getStoredDefaultMargin() {
  const val = localStorage.getItem(STORAGE_KEYS.DEFAULT_MARGIN)
  const num = Number(val)
  return !isNaN(num) && num > 0 ? num : 12
}

export function setStoredDefaultMargin(margin) {
  localStorage.setItem(STORAGE_KEYS.DEFAULT_MARGIN, String(margin))
}

export function getStoredRoundToFive() {
  const val = localStorage.getItem(STORAGE_KEYS.ROUND_TO_FIVE)
  return val === 'true'
}

export function setStoredRoundToFive(val) {
  localStorage.setItem(STORAGE_KEYS.ROUND_TO_FIVE, String(val))
}

export function getStoredCustomVegetables() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_VEGETABLES)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch (e) {
    console.error('Error loading custom vegetables', e)
  }
  return []
}

export function saveCustomVegetable(veg) {
  const list = getStoredCustomVegetables()
  const updated = [...list.filter((v) => v.id !== veg.id), veg]
  localStorage.setItem(STORAGE_KEYS.CUSTOM_VEGETABLES, JSON.stringify(updated))
  return updated
}

export function getStoredActiveInvoice() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ACTIVE_INVOICE)
    if (raw) return JSON.parse(raw)
  } catch (e) {
    console.error('Error loading active invoice', e)
  }
  return null
}

export function setStoredActiveInvoice(invoice) {
  if (invoice) {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_INVOICE, JSON.stringify(invoice))
  } else {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_INVOICE)
  }
}

export function getStoredInvoicesHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SAVED_INVOICES)
    if (raw) return JSON.parse(raw)
  } catch (e) {
    console.error('Error loading saved invoices', e)
  }
  return []
}

export function saveInvoiceToHistory(invoice) {
  try {
    const history = getStoredInvoicesHistory()
    const id = invoice.id || `inv_${Date.now()}`
    const invoiceWithId = { ...invoice, id, savedAt: new Date().toISOString() }
    const filtered = history.filter((inv) => inv.id !== id)
    const updated = [invoiceWithId, ...filtered].slice(0, 100) // keep last 100 invoices
    localStorage.setItem(STORAGE_KEYS.SAVED_INVOICES, JSON.stringify(updated))
    return invoiceWithId
  } catch (e) {
    console.error('Error saving invoice to history', e)
    return invoice
  }
}

export function deleteInvoiceFromHistory(id) {
  try {
    const history = getStoredInvoicesHistory()
    const updated = history.filter((inv) => inv.id !== id)
    localStorage.setItem(STORAGE_KEYS.SAVED_INVOICES, JSON.stringify(updated))
    return updated
  } catch (e) {
    console.error('Error deleting invoice', e)
    return []
  }
}
