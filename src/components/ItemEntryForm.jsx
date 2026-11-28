import React, { useState, useEffect, useRef } from 'react'
import { Plus, Search, ChevronDown, Check, Sparkles, Tag, ArrowRight, CornerDownLeft } from 'lucide-react'
import { UNITS } from '../data/dictionary'
import { calculateSellingRate, calculateLineTotal, formatPKR } from '../utils/calculations'

export default function ItemEntryForm({
  vegetables = [],
  defaultMargin = 12,
  roundToFive = false,
  onAddItem,
  onOpenCustomVegModal,
}) {
  const [selectedVeg, setSelectedVeg] = useState(vegetables[0] || null)
  const [searchTerm, setSearchTerm] = useState('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [quantity, setQuantity] = useState('')
  const [unit, setUnit] = useState(vegetables[0]?.defaultUnit || 'kg')
  const [mandiRate, setMandiRate] = useState('')
  const [marginPercent, setMarginPercent] = useState(defaultMargin)
  const [error, setError] = useState('')

  const dropdownRef = useRef(null)
  const qtyInputRef = useRef(null)

  // Update default margin when parent changes
  useEffect(() => {
    setMarginPercent(defaultMargin)
  }, [defaultMargin])

  // Click outside to close vegetable dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Filter vegetables based on English or Urdu search
  const filteredVegetables = vegetables.filter((v) => {
    const term = searchTerm.toLowerCase().trim()
    if (!term) return true
    return (
      v.en.toLowerCase().includes(term) ||
      (v.ur && v.ur.includes(term)) ||
      (v.id && v.id.toLowerCase().includes(term))
    )
  })

  // Live calculated selling rate and line total
  const calculatedSellingRate = calculateSellingRate(mandiRate, marginPercent, roundToFive)
  const calculatedLineTotal = calculateLineTotal(quantity, calculatedSellingRate)
  const mandiCost = (Number(quantity) || 0) * (Number(mandiRate) || 0)
  const itemProfit = calculatedLineTotal - mandiCost

  // Quick picks: popular mandi vegetables
  const popularIds = ['onion', 'potato', 'tomato', 'garlic', 'ginger', 'green_chili', 'lemon', 'peas']
  const quickVegs = vegetables.filter((v) => popularIds.includes(v.id))

  const handleSelectVeg = (veg) => {
    setSelectedVeg(veg)
    setUnit(veg.defaultUnit || 'kg')
    setIsDropdownOpen(false)
    setSearchTerm('')
    // Auto-focus quantity input for super fast mandi entry
    if (qtyInputRef.current) {
      qtyInputRef.current.focus()
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!selectedVeg) {
      setError('Please select a vegetable')
      return
    }

    const qtyNum = parseFloat(quantity)
    if (!qtyNum || qtyNum <= 0) {
      setError('Please enter a valid quantity')
      return
    }

    const rateNum = parseFloat(mandiRate)
    if (!rateNum || rateNum <= 0) {
      setError('Please enter a valid Mandi purchase rate')
      return
    }

    const marginNum = parseFloat(marginPercent) || 0
    const finalSellingRate = calculateSellingRate(rateNum, marginNum, roundToFive)
    const lineTotal = calculateLineTotal(qtyNum, finalSellingRate)

    onAddItem({
      id: `item_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      vegetableId: selectedVeg.id,
      en: selectedVeg.en,
      ur: selectedVeg.ur,
      quantity: qtyNum,
      unit: unit,
      mandiRate: rateNum,
      marginPercent: marginNum,
      sellingRate: finalSellingRate,
      lineTotal: lineTotal,
    })

    // Reset inputs for next rapid entry, keep default margin & unit focus
    setQuantity('')
    setMandiRate('')
    setError('')
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200/90 p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span>Fast Sabzi Entry / سبزی انٹری</span>
        </h3>
        <button
          type="button"
          onClick={onOpenCustomVegModal}
          className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 px-2 py-1 rounded-lg transition border border-emerald-200 flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ New Sabzi</span>
        </button>
      </div>

      {error && (
        <div className="mb-3 p-2.5 text-xs font-semibold bg-rose-50 border border-rose-200 text-rose-700 rounded-xl">
          {error}
        </div>
      )}

      {/* Quick Sabzi Selection Chips */}
      {quickVegs.length > 0 && (
        <div className="mb-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Quick Select / فوری انتخاب:</span>
            </span>
            <span className="text-[10px] text-slate-400">1-tap select</span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            {quickVegs.map((qv) => {
              const isMatch = selectedVeg?.id === qv.id
              return (
                <button
                  key={qv.id}
                  type="button"
                  onClick={() => handleSelectVeg(qv)}
                  className={`px-2.5 py-1 text-xs rounded-xl transition-all whitespace-nowrap flex items-center gap-1 border shrink-0 ${
                    isMatch
                      ? 'bg-emerald-800 text-white border-emerald-900 shadow-sm scale-105 font-bold'
                      : 'bg-slate-50 hover:bg-emerald-50 text-slate-700 border-slate-200/90 hover:border-emerald-300'
                  }`}
                >
                  <span className="font-urdu text-sm font-semibold">{qv.ur}</span>
                  <span className="text-[10px] opacity-75 font-sans">({qv.en})</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Vegetable Search & Select */}
        <div className="relative" ref={dropdownRef}>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Vegetable / سبزی منتخب کریں <span className="text-rose-500">*</span>
          </label>

          <button
            type="button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm bg-slate-50 hover:bg-slate-100/80 border border-slate-300 rounded-xl transition text-left focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
          >
            {selectedVeg ? (
              <div className="flex items-center justify-between w-full pr-2">
                <span className="font-semibold text-slate-900">{selectedVeg.en}</span>
                <span className="font-urdu text-base text-emerald-700 font-bold">{selectedVeg.ur}</span>
              </div>
            ) : (
              <span className="text-slate-400">Select Sabzi...</span>
            )}
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {/* Search Dropdown Popover */}
          {isDropdownOpen && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white rounded-xl shadow-xl border border-slate-200 max-h-72 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100">
              <div className="p-2 border-b border-slate-100 bg-slate-50 sticky top-0 flex items-center gap-2">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Search potato, pyaaz, ٹماٹر..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full text-xs bg-transparent border-none outline-hidden focus:ring-0 text-slate-800"
                  autoFocus
                />
              </div>

              <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
                {filteredVegetables.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-400">
                    No matching vegetable found.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setIsDropdownOpen(false)
                        onOpenCustomVegModal()
                      }}
                      className="text-emerald-600 font-bold underline ml-1"
                    >
                      Add as custom vegetable
                    </button>
                  </div>
                ) : (
                  filteredVegetables.map((veg) => {
                    const isSelected = selectedVeg?.id === veg.id
                    return (
                      <button
                        key={veg.id}
                        type="button"
                        onClick={() => handleSelectVeg(veg)}
                        className={`w-full px-3 py-2.5 text-xs flex items-center justify-between text-left transition hover:bg-emerald-50 ${
                          isSelected ? 'bg-emerald-50/80 font-bold' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-slate-800 font-medium text-sm">{veg.en}</span>
                          {veg.isCustom && (
                            <span className="text-[10px] px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded font-normal">
                              Custom
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-urdu text-base text-emerald-800 font-bold">
                            {veg.ur}
                          </span>
                          {isSelected && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Quantity & Unit Row */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Quantity / مقدار <span className="text-rose-500">*</span>
            </label>
            <input
              ref={qtyInputRef}
              type="number"
              step="any"
              min="0.1"
              placeholder="e.g. 5, 10, 40"
              value={quantity}
              onChange={(e) => {
                setQuantity(e.target.value)
                setError('')
              }}
              className="w-full px-3 py-2 text-sm font-semibold border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Unit / اکائی
            </label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden bg-white font-medium"
            >
              {UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.en} — {u.ur}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mandi Purchase Rate & Margin % */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mandi Rate / منڈی ریٹ <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">Rs.</span>
              <input
                type="number"
                step="any"
                min="1"
                placeholder="0"
                value={mandiRate}
                onChange={(e) => {
                  setMandiRate(e.target.value)
                  setError('')
                }}
                className="w-full pl-9 pr-3 py-2 text-sm font-semibold border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">Purchase cost / unit</span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">Margin / منافع %</label>
              <span className="text-[10px] font-bold text-emerald-700">{marginPercent}%</span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                step="0.5"
                min="0"
                max="100"
                value={marginPercent}
                onChange={(e) => setMarginPercent(e.target.value)}
                className="w-full px-3 py-2 text-sm font-semibold border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
              <span className="text-xs font-bold text-slate-500">%</span>
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5 block">Default: {defaultMargin}%</span>
          </div>
        </div>

        {/* Live Selling Rate & Profit Calculation Preview Pill */}
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50/90 via-teal-50/50 to-slate-50 border border-emerald-200/90 shadow-2xs flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] text-emerald-900 font-bold block">
              Customer Selling Rate / فروخت ریٹ
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-lg font-black text-slate-900 font-mono tracking-tight">
                {calculatedSellingRate > 0 ? formatPKR(calculatedSellingRate) : 'Rs. 0'}
              </span>
              <span className="text-xs text-slate-500 font-medium">/ {unit}</span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[11px] text-slate-500 block font-medium">Line Total & Profit</span>
            <div className="flex items-baseline gap-1.5 justify-end mt-0.5">
              <span className="text-base font-black text-emerald-800 font-mono">
                {formatPKR(calculatedLineTotal)}
              </span>
              {itemProfit > 0 && (
                <span className="text-[11px] text-emerald-800 font-extrabold bg-emerald-200/80 border border-emerald-300 px-1.5 py-0.5 rounded-md shadow-2xs font-mono">
                  +{formatPKR(itemProfit)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.99] text-white font-black text-sm rounded-xl transition duration-150 shadow-md shadow-emerald-950/20 flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Add Sabzi to Bill / بل میں شامل کریں</span>
        </button>
      </form>
    </div>
  )
}
