import React from 'react'
import { Trash2, Edit3, ShoppingBag, ArrowUpRight } from 'lucide-react'
import { formatPKR } from '../utils/calculations'
import { getUnitLabel } from '../data/dictionary'

export default function ActiveItemsList({ items = [], onDeleteItem, onEditItem }) {
  if (items.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/90 p-8 text-center text-slate-400">
        <ShoppingBag className="w-12 h-12 mx-auto stroke-1 text-slate-300 mb-2" />
        <p className="text-sm font-medium text-slate-600">No vegetables added yet</p>
        <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
          Add vegetables from the form above to build the bill. Each item calculates customer rates automatically.
        </p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200/90 overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          <h3 className="text-sm font-bold text-slate-800">
            Active Items ({items.length}) / آئٹمز کی تفصیل
          </h3>
        </div>
        <span className="text-xs text-slate-500 font-medium hidden sm:inline">
          Admin View (Includes Mandi Rates)
        </span>
      </div>

      {/* Mobile Card View (Optimized for One-Handed Phone Use in Mandi) */}
      <div className="block sm:hidden divide-y divide-slate-100">
        {items.map((item, idx) => (
          <div key={item.id} className="p-3.5 hover:bg-slate-50/80 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center justify-center font-mono mt-0.5 shrink-0">
                  {idx + 1}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-urdu text-lg text-emerald-900 font-bold leading-tight">
                      {item.ur}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">({item.en})</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-700 mt-0.5">
                    {item.quantity} {getUnitLabel(item.unit, 'en')} @ {formatPKR(item.sellingRate)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black text-emerald-700 font-mono">
                  {formatPKR(item.lineTotal)}
                </span>
                <button
                  type="button"
                  onClick={() => onDeleteItem(item.id)}
                  title="Remove item"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Admin Cost & Margin Ribbon */}
            <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 bg-slate-50/70 -mx-3.5 -mb-3.5 px-3.5 py-1.5 rounded-b-xl">
              <span>
                Mandi: <strong className="font-mono text-slate-700">{formatPKR(item.mandiRate)}</strong>
              </span>
              <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded font-semibold text-[10px]">
                +{item.marginPercent}% margin
              </span>
              <span>
                Profit:{' '}
                <strong className="font-mono text-emerald-700">
                  {formatPKR(item.lineTotal - (item.quantity * item.mandiRate))}
                </strong>
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop / Tablet Table View */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100/70 text-slate-600 uppercase font-semibold text-[10px] tracking-wider border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">#</th>
              <th className="py-2.5 px-3">Item / سبزی</th>
              <th className="py-2.5 px-3 text-center">Qty</th>
              <th className="py-2.5 px-3 text-right">Mandi Rate</th>
              <th className="py-2.5 px-3 text-center">Margin</th>
              <th className="py-2.5 px-3 text-right">Selling Rate</th>
              <th className="py-2.5 px-3 text-right">Line Total</th>
              <th className="py-2.5 px-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {items.map((item, idx) => (
              <tr key={item.id} className="hover:bg-slate-50/80 transition">
                <td className="py-2.5 px-3 text-slate-400 font-mono">{idx + 1}</td>
                <td className="py-2.5 px-3">
                  <div className="font-bold text-slate-900">{item.en}</div>
                  <div className="font-urdu text-sm text-emerald-800 font-semibold">{item.ur}</div>
                </td>
                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                  <span className="font-bold text-slate-800">{item.quantity}</span>{' '}
                  <span className="text-[11px] text-slate-500 font-normal">{getUnitLabel(item.unit, 'en')}</span>
                </td>
                <td className="py-2.5 px-3 text-right whitespace-nowrap font-mono text-slate-600">
                  {formatPKR(item.mandiRate)}
                </td>
                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                  <span className="inline-block px-1.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {item.marginPercent}%
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right whitespace-nowrap font-bold text-slate-900 font-mono">
                  {formatPKR(item.sellingRate)}
                </td>
                <td className="py-2.5 px-3 text-right whitespace-nowrap font-extrabold text-emerald-700 font-mono">
                  {formatPKR(item.lineTotal)}
                </td>
                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    title="Remove item"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
