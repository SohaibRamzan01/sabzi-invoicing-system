import React, { useState, useEffect, useMemo } from 'react'
import { Download } from 'lucide-react'
import Header from './components/Header'
import AdminDashboard from './components/AdminDashboard'
import InvoicePreview from './components/InvoicePreview'
import CustomVegModal from './components/CustomVegModal'
import HistoryModal from './components/HistoryModal'
import PhoneAppModal from './components/PhoneAppModal'
import { INITIAL_VEGETABLES } from './data/dictionary'
import { isInstalledApp } from './utils/platform'
import {
  calculateInvoiceTotals,
  getTodayDateString,
  calculateSellingRate,
  calculateLineTotal,
} from './utils/calculations'
import {
  getStoredCompanyName,
  setStoredCompanyName,
  getStoredShopkeepers,
  saveShopkeeperName,
  getStoredDefaultMargin,
  setStoredDefaultMargin,
  getStoredRoundToFive,
  setStoredRoundToFive,
  getStoredCustomVegetables,
  saveCustomVegetable,
  getStoredActiveInvoice,
  setStoredActiveInvoice,
  getStoredInvoicesHistory,
  saveInvoiceToHistory,
  deleteInvoiceFromHistory,
} from './utils/storage'

export default function App() {
  // Mobile Tab State: 'admin' or 'preview'
  const [mobileTab, setMobileTab] = useState('admin')

  // Modals
  const [isCustomVegModalOpen, setIsCustomVegModalOpen] = useState(false)
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false)
  const [isPhoneAppModalOpen, setIsPhoneAppModalOpen] = useState(false)

  // Custom vegetables from localStorage
  const [customVegetables, setCustomVegetables] = useState(() => getStoredCustomVegetables())

  // Saved shopkeepers from localStorage
  const [savedShopkeepers, setSavedShopkeepers] = useState(() => getStoredShopkeepers())

  // Rounding setting from localStorage
  const [roundToFive, setRoundToFive] = useState(() => getStoredRoundToFive())

  // History from localStorage
  const [invoicesHistory, setInvoicesHistory] = useState(() => getStoredInvoicesHistory())

  // Full vegetable list = initial 29 items + user's custom vegetables
  const allVegetables = useMemo(() => {
    return [...INITIAL_VEGETABLES, ...customVegetables]
  }, [customVegetables])

  // Active Invoice State (Database-ready JSON object)
  const [invoice, setInvoice] = useState(() => {
    const saved = getStoredActiveInvoice()
    if (saved && saved.items) {
      const totals = calculateInvoiceTotals(
        saved.items,
        saved.previousBalance || 0,
        saved.cashPaid || 0
      )
      return {
        ...saved,
        totals,
      }
    }

    const defaultMargin = getStoredDefaultMargin()
    return {
      id: `inv_${Date.now()}`,
      companyName: getStoredCompanyName(),
      shopName: '',
      invoiceDate: getTodayDateString(),
      defaultMargin: defaultMargin,
      previousBalance: 0,
      cashPaid: 0,
      items: [],
      totals: calculateInvoiceTotals([], 0, 0),
    }
  })

  // Toast / notification feedback
  const [toast, setToast] = useState(null)
  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  // Synchronize company name in localStorage when it changes
  useEffect(() => {
    if (invoice.companyName) {
      setStoredCompanyName(invoice.companyName)
    }
  }, [invoice.companyName])

  // Synchronize default margin in localStorage
  useEffect(() => {
    if (invoice.defaultMargin) {
      setStoredDefaultMargin(invoice.defaultMargin)
    }
  }, [invoice.defaultMargin])

  // Synchronize active invoice in localStorage
  useEffect(() => {
    setStoredActiveInvoice(invoice)
  }, [invoice])

  // Recalculate totals whenever items, previousBalance, or cashPaid change
  const updateTotals = (newItems, newPrevBal, newCashPaid) => {
    return calculateInvoiceTotals(newItems, newPrevBal, newCashPaid)
  }

  // Update specific top-level field in invoice
  const handleUpdateInvoiceField = (field, value) => {
    setInvoice((prev) => {
      let updated = { ...prev, [field]: value }
      if (field === 'previousBalance' || field === 'cashPaid') {
        const prevBal = field === 'previousBalance' ? value : prev.previousBalance
        const paid = field === 'cashPaid' ? value : prev.cashPaid
        updated.totals = updateTotals(prev.items, prevBal, paid)
      }
      return updated
    })
  }

  // Toggle Round to Nearest Rs. 5
  const handleToggleRoundToFive = () => {
    const nextVal = !roundToFive
    setRoundToFive(nextVal)
    setStoredRoundToFive(nextVal)

    // Re-evaluate existing items with the new rounding preference
    setInvoice((prev) => {
      const updatedItems = prev.items.map((item) => {
        const sellingRate = calculateSellingRate(item.mandiRate, item.marginPercent, nextVal)
        const lineTotal = calculateLineTotal(item.quantity, sellingRate)
        return {
          ...item,
          sellingRate,
          lineTotal,
        }
      })
      return {
        ...prev,
        items: updatedItems,
        totals: updateTotals(updatedItems, prev.previousBalance, prev.cashPaid),
      }
    })

    showToast(nextVal ? 'Rounding up to Rs. 5 enabled' : 'Rounding to Rs. 5 disabled', 'info')
  }

  // Add Item
  const handleAddItem = (newItem) => {
    setInvoice((prev) => {
      const updatedItems = [newItem, ...prev.items]
      return {
        ...prev,
        items: updatedItems,
        totals: updateTotals(updatedItems, prev.previousBalance, prev.cashPaid),
      }
    })
    showToast(`${newItem.en} (${newItem.ur}) added to bill`)
  }

  // Delete Item
  const handleDeleteItem = (itemId) => {
    setInvoice((prev) => {
      const updatedItems = prev.items.filter((item) => item.id !== itemId)
      return {
        ...prev,
        items: updatedItems,
        totals: updateTotals(updatedItems, prev.previousBalance, prev.cashPaid),
      }
    })
    showToast('Item removed')
  }

  // Reset / New Invoice
  const handleResetInvoice = () => {
    if (invoice.items.length > 0 && !window.confirm('Start a new bill? Current unsaved items will be cleared.')) {
      return
    }

    const defaultMargin = getStoredDefaultMargin()
    const company = getStoredCompanyName()
    setInvoice({
      id: `inv_${Date.now()}`,
      companyName: company,
      shopName: '',
      invoiceDate: getTodayDateString(),
      defaultMargin: defaultMargin,
      previousBalance: 0,
      cashPaid: 0,
      items: [],
      totals: calculateInvoiceTotals([], 0, 0),
    })
    showToast('New blank invoice ready', 'info')
  }

  // Save current invoice to history & save shopkeeper name
  const handleSaveInvoice = () => {
    if (!invoice.shopName || !invoice.shopName.trim()) {
      showToast('Please enter shopkeeper name before saving', 'error')
      return
    }

    if (invoice.items.length === 0) {
      showToast('Please add at least one item before saving', 'error')
      return
    }

    // Save shopkeeper name to autocomplete list
    saveShopkeeperName(invoice.shopName)
    setSavedShopkeepers(getStoredShopkeepers())

    // Save to history
    saveInvoiceToHistory(invoice)
    setInvoicesHistory(getStoredInvoicesHistory())

    showToast('Invoice saved to device history!')
  }

  // Load invoice from history
  const handleLoadInvoice = (historicInvoice) => {
    const totals = updateTotals(
      historicInvoice.items || [],
      historicInvoice.previousBalance || 0,
      historicInvoice.cashPaid || 0
    )
    setInvoice({
      ...historicInvoice,
      totals,
    })
    showToast(`Loaded invoice for ${historicInvoice.shopName}`)
  }

  // Delete invoice from history
  const handleDeleteFromHistory = (id) => {
    const updated = deleteInvoiceFromHistory(id)
    setInvoicesHistory(updated)
    showToast('Invoice deleted from history', 'info')
  }

  // Add custom vegetable
  const handleAddVegetable = (newVeg) => {
    const updated = saveCustomVegetable(newVeg)
    setCustomVegetables(updated)
    showToast(`Custom vegetable ${newVeg.en} added to dictionary`)
  }

  // Load quick realistic sample mandi data matching user reference image
  const handleLoadSample = () => {
    const sampleItems = [
      {
        id: 'sample_1',
        vegetableId: 'onion',
        en: 'Onion',
        ur: 'پیاز',
        quantity: 15,
        unit: 'kg',
        mandiRate: 103,
        marginPercent: 12,
        sellingRate: 115,
        lineTotal: 1725,
      },
      {
        id: 'sample_2',
        vegetableId: 'potato',
        en: 'Potato',
        ur: 'آلو',
        quantity: 5,
        unit: 'kg',
        mandiRate: 215,
        marginPercent: 12,
        sellingRate: 241,
        lineTotal: 1205,
      },
    ]

    const prevBal = 0
    const paid = 0
    const totals = updateTotals(sampleItems, prevBal, paid)

    setInvoice({
      id: `sample_${Date.now()}`,
      companyName: 'ہول سیل سبزی سپلائی',
      shopName: 'خان صاحب سبزی فروش',
      invoiceDate: getTodayDateString(),
      defaultMargin: 12,
      previousBalance: prevBal,
      cashPaid: paid,
      items: sampleItems,
      totals,
    })

    showToast('Sample Bill Loaded (matching reference image)!')
  }

  // Detect whether running inside standalone app / installed APK
  const isApp = useMemo(() => isInstalledApp(), [])

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-emerald-50/20 to-slate-200/70 flex flex-col text-slate-800 antialiased selection:bg-emerald-500 selection:text-white">
      {/* App Header */}
      <Header
        companyName={invoice.companyName}
        mobileTab={mobileTab}
        setMobileTab={setMobileTab}
        onResetInvoice={handleResetInvoice}
        onOpenHistory={() => setIsHistoryModalOpen(true)}
        onLoadSample={handleLoadSample}
        onOpenPhoneApp={() => setIsPhoneAppModalOpen(true)}
        itemsCount={invoice.items.length}
        isInstalledApp={isApp}
      />

      {/* Main Content Area: Responsive 2-Column Desktop, Stacked / Tabbed on Mobile */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-5 lg:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Admin Entry Dashboard */}
          <section
            className={`lg:col-span-7 space-y-4 ${
              mobileTab === 'admin' ? 'block' : 'hidden lg:block'
            }`}
          >
            <AdminDashboard
              invoice={invoice}
              vegetables={allVegetables}
              savedShopkeepers={savedShopkeepers}
              onUpdateInvoiceField={handleUpdateInvoiceField}
              onAddItem={handleAddItem}
              onDeleteItem={handleDeleteItem}
              onResetInvoice={handleResetInvoice}
              onSaveInvoice={handleSaveInvoice}
              onOpenCustomVegModal={() => setIsCustomVegModalOpen(true)}
              roundToFive={roundToFive}
              onToggleRoundToFive={handleToggleRoundToFive}
            />
          </section>

          {/* Right Column: Live WhatsApp-Optimized Invoice Preview */}
          <section
            className={`lg:col-span-5 lg:sticky lg:top-20 ${
              mobileTab === 'preview' ? 'block' : 'hidden lg:block'
            }`}
          >
            <InvoicePreview invoice={invoice} />
          </section>
        </div>
      </main>

      {/* Floating Download APK Button: Shown ONLY in browser, HIDDEN in installed APK/App */}
      {!isApp && (
        <button
          type="button"
          onClick={() => setIsPhoneAppModalOpen(true)}
          className="fixed bottom-5 left-4 z-40 bg-gradient-to-r from-emerald-900 to-teal-900 hover:from-emerald-800 hover:to-teal-800 active:scale-95 text-white px-4 py-2.5 rounded-full shadow-2xl border-2 border-emerald-400/60 flex items-center gap-2.5 transition duration-150 hover:shadow-emerald-900/40 group"
          title="Download Android APK"
        >
          <span className="p-1 rounded-full bg-emerald-500/25 text-emerald-300 group-hover:scale-110 transition-transform">
            <Download className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs font-black tracking-tight">Download APK</span>
        </button>
      )}

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 text-xs py-4 px-4 text-center border-t border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            🥦 <strong>سبزی منڈی بل میکر</strong> — 100% Client-Side &amp; Private. Data stays in your browser.
          </p>
          <p className="font-mono text-[11px] text-slate-500">
            Mandi Rates Protected • Instant WhatsApp PNG Export
          </p>
        </div>
      </footer>

      {/* Custom Vegetable Modal */}
      <CustomVegModal
        isOpen={isCustomVegModalOpen}
        onClose={() => setIsCustomVegModalOpen(false)}
        onAddVegetable={handleAddVegetable}
      />

      {/* Invoices History Modal */}
      <HistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        history={invoicesHistory}
        onLoadInvoice={handleLoadInvoice}
        onDeleteInvoice={handleDeleteFromHistory}
      />

      {/* Phone App & APK Modal */}
      <PhoneAppModal
        isOpen={isPhoneAppModalOpen}
        onClose={() => setIsPhoneAppModalOpen(false)}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-in slide-in-from-bottom-5 duration-200">
          <div
            className={`px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold border flex items-center gap-2 ${
              toast.type === 'error'
                ? 'bg-rose-900 text-rose-100 border-rose-700'
                : toast.type === 'info'
                ? 'bg-slate-800 text-slate-100 border-slate-700'
                : 'bg-emerald-900 text-emerald-100 border-emerald-700'
            }`}
          >
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  )
}
