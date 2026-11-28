import React, { useState } from 'react'
import { X, Plus, Sparkles } from 'lucide-react'
import { UNITS } from '../data/dictionary'

export default function CustomVegModal({ isOpen, onClose, onAddVegetable }) {
  const [enName, setEnName] = useState('')
  const [urName, setUrName] = useState('')
  const [unit, setUnit] = useState('kg')
  const [error, setError] = useState('')

  if (!isOpen) return null

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!enName.trim() && !urName.trim()) {
      setError('Please provide at least an English or Urdu name.')
      return
    }

    const cleanEn = enName.trim() || urName.trim()
    const cleanUr = urName.trim() || enName.trim()
    const id = `custom_${Date.now()}_${cleanEn.toLowerCase().replace(/[^a-z0-9]/g, '_')}`

    onAddVegetable({
      id,
      en: cleanEn,
      ur: cleanUr,
      defaultUnit: unit,
      isCustom: true,
    })

    setEnName('')
    setUrName('')
    setUnit('kg')
    setError('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        <div className="bg-emerald-700 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">🥬</span>
            <div>
              <h3 className="font-bold text-base">Add New Vegetable / سبزی شامل کریں</h3>
              <p className="text-xs text-emerald-100">Saves automatically to your device dictionary</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-emerald-100 hover:text-white hover:bg-emerald-600 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              English Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Brocolli, Green Coriander"
              value={enName}
              onChange={(e) => {
                setEnName(e.target.value)
                setError('')
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Urdu Name (اردو نام) <span className="text-slate-400">(Optional but recommended)</span>
            </label>
            <input
              type="text"
              dir="rtl"
              placeholder="مثلاً بروکلی، بند گوبھی"
              value={urName}
              onChange={(e) => setUrName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-urdu text-right"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Default Unit / اکائی</label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-hidden bg-white"
            >
              {UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.en} ({u.ur})
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition shadow-sm flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Save Vegetable
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
