import React, { useState, useRef, useEffect } from 'react'
import {
  Building2,
  User,
  Calendar,
  Percent,
  ToggleLeft,
  ToggleRight,
  RotateCcw,
  Save,
  Check,
  ChevronDown,
  Info,
} from 'lucide-react'
import ProfitSummaryCard from './ProfitSummaryCard'
import ItemEntryForm from './ItemEntryForm'
import ActiveItemsList from './ActiveItemsList'
import KhataSection from './KhataSection'

export default function AdminDashboard({
  invoice,
  vegetables,
  savedShopkeepers,
  onUpdateInvoiceField,
  onAddItem,
  onDeleteItem,
  onResetInvoice,
  onSaveInvoice,
  onOpenCustomVegModal,
  roundToFive,
  onToggleRoundToFive,
}) {
  const [shopkeeperQuery, setShopkeeperQuery] = useState(invoice.shopName || '')
  const [isShopkeeperDropdownOpen, setIsShopkeeperDropdownOpen] = useState(false)
  const shopkeeperDropdownRef = useRef(null)

  // Keep internal query synchronized with active invoice
  useEffect(() => {
    setShopkeeperQuery(invoice.shopName || '')
  }, [invoice.shopName])

  // Click outside to close shopkeeper autocomplete
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        shopkeeperDropdownRef.current &&
        !shopkeeperDropdownRef.current.contains(event.target)
      ) {
        setIsShopkeeperDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Filter saved shopkeepers for autocomplete
  const filteredShopkeepers = savedShopkeepers.filter((name) =>
    name.toLowerCase().includes(shopkeeperQuery.toLowerCase().trim())
  )

  const handleSelectShopkeeper = (name) => {
    setShopkeeperQuery(name)
    onUpdateInvoiceField('shopName', name)
    setIsShopkeeperDropdownOpen(false)
  }

  return (
    <div className="space-y-4">
      {/* 1. Business & Shop Details Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/90 p-4 sm:p-5">
        <h2 className="text-sm font-extrabold text-slate-800 flex items-center gap-2 mb-3.5 pb-2.5 border-b border-slate-100">
          <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700">
            <Building2 className="w-4 h-4" />
          </div>
          <span>Business & Shop Details / دکان و منڈی معلومات</span>
        </h2>

        <div className="space-y-3.5">
          {/* Company / Supplier Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Your Business Name (کمپنی / منڈی کمیشن شاپ)
            </label>
            <input
              type="text"
              value={invoice.companyName}
              onChange={(e) => onUpdateInvoiceField('companyName', e.target.value)}
              placeholder="e.g. Bismillah Sabzi Commission Shop Mandi"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-medium text-slate-900"
            />
            <span className="text-[10px] text-slate-400 mt-0.5 block">
              Saved automatically — printed as invoice header
            </span>
          </div>

          {/* Shopkeeper Name & Invoice Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Shopkeeper with Autocomplete */}
            <div className="relative" ref={shopkeeperDropdownRef}>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Shopkeeper Name (دکاندار کا نام) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={shopkeeperQuery}
                  onFocus={() => setIsShopkeeperDropdownOpen(true)}
                  onChange={(e) => {
                    setShopkeeperQuery(e.target.value)
                    onUpdateInvoiceField('shopName', e.target.value)
                    setIsShopkeeperDropdownOpen(true)
                  }}
                  placeholder="Select or enter shopkeeper name..."
                  className="w-full px-3 py-2 text-sm font-medium border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={() => setIsShopkeeperDropdownOpen(!isShopkeeperDropdownOpen)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>

              {/* Autocomplete Dropdown */}
              {isShopkeeperDropdownOpen && savedShopkeepers.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white rounded-xl shadow-xl border border-slate-200 max-h-56 overflow-y-auto divide-y divide-slate-100">
                  <div className="p-1.5 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider px-3">
                    Recent Shopkeepers ({savedShopkeepers.length})
                  </div>
                  {filteredShopkeepers.length === 0 ? (
                    <div className="p-3 text-xs text-slate-400 text-center">
                      No matching shopkeeper found. Type to add new.
                    </div>
                  ) : (
                    filteredShopkeepers.map((name, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSelectShopkeeper(name)}
                        className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 transition flex items-center justify-between"
                      >
                        <span>{name}</span>
                        {invoice.shopName === name && (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Invoice Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Date (تاریخ)
              </label>
              <input
                type="date"
                value={invoice.invoiceDate}
                onChange={(e) => onUpdateInvoiceField('invoiceDate', e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden bg-white"
              />
            </div>
          </div>

          {/* Pricing Preferences Row: Default Margin & Round to Rs. 5 */}
          <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Profit Margin (ڈیفالٹ منافع %)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={invoice.defaultMargin}
                  onChange={(e) =>
                    onUpdateInvoiceField('defaultMargin', parseFloat(e.target.value) || 0)
                  }
                  className="w-24 px-3 py-1.5 text-sm font-semibold border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
                <span className="text-xs text-slate-500">Standard Mandi is 10–15%</span>
              </div>
            </div>

            {/* Round to Nearest Rs. 5 Toggle */}
            <div className="flex items-center justify-between sm:justify-end gap-3 bg-slate-50 p-2 rounded-xl border border-slate-200">
              <div className="text-left sm:text-right">
                <span className="text-xs font-semibold text-slate-800 block">Round up to Rs. 5</span>
                <span className="text-[10px] text-slate-400">مثلاً 142 روپے بنیں تو 145 کریں</span>
              </div>
              <button
                type="button"
                onClick={onToggleRoundToFive}
                className="text-emerald-700 transition"
              >
                {roundToFive ? (
                  <ToggleRight className="w-8 h-8 text-emerald-600 fill-emerald-100" />
                ) : (
                  <ToggleLeft className="w-8 h-8 text-slate-400" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Fast Item Entry Form */}
      <ItemEntryForm
        vegetables={vegetables}
        defaultMargin={invoice.defaultMargin}
        roundToFive={roundToFive}
        onAddItem={onAddItem}
        onOpenCustomVegModal={onOpenCustomVegModal}
      />

      {/* 3. Active Items List */}
      <ActiveItemsList items={invoice.items} onDeleteItem={onDeleteItem} />

      {/* 4. Private Profit Summary Card (Admin Only) */}
      <ProfitSummaryCard totals={invoice.totals} />

      {/* 5. Payment & Khata (Ledger) Inputs */}
      <KhataSection
        previousBalance={invoice.previousBalance}
        cashPaid={invoice.cashPaid}
        onChangePreviousBalance={(val) => onUpdateInvoiceField('previousBalance', val)}
        onChangeCashPaid={(val) => onUpdateInvoiceField('cashPaid', val)}
        totals={invoice.totals}
      />

      {/* 6. Form Action Buttons (Save Invoice, Reset) */}
      <div className="flex items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onResetInvoice}
          className="px-4 py-2.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition flex items-center gap-1.5"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Clear / New Invoice</span>
        </button>

        <button
          type="button"
          onClick={onSaveInvoice}
          className="px-5 py-2.5 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-xl transition shadow-sm flex items-center gap-1.5"
        >
          <Save className="w-4 h-4 text-emerald-400" />
          <span>Save to Device History</span>
        </button>
      </div>
    </div>
  )
}
