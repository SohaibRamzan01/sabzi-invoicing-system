import React from 'react'
import { X, Trash2, ArrowUpRight, Calendar, User, Receipt, CheckCircle } from 'lucide-react'
import { formatPKR, formatDisplayDate } from '../utils/calculations'

export default function HistoryModal({
  isOpen,
  onClose,
  history = [],
  onLoadInvoice,
  onDeleteInvoice,
}) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-slate-800 px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-bold text-base">Saved Invoices History / ریکارڈ شدہ بل</h3>
              <p className="text-xs text-slate-300">
                {history.length} invoice{history.length === 1 ? '' : 's'} stored on this device
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 divide-y divide-slate-100">
          {history.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <Receipt className="w-12 h-12 mx-auto stroke-1 mb-2 opacity-50" />
              <p className="text-sm font-medium">No saved invoices yet</p>
              <p className="text-xs text-slate-400 mt-1">
                When you create or save invoices, they will appear here for fast re-opening or printing.
              </p>
            </div>
          ) : (
            history.map((inv) => (
              <div
                key={inv.id}
                className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 hover:bg-slate-50 p-2.5 rounded-xl transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800 text-sm truncate">
                      {inv.shopName || 'Unnamed Shop'}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium shrink-0">
                      {inv.items?.length || 0} items
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {formatDisplayDate(inv.invoiceDate, 'en')}
                    </span>
                    <span className="font-semibold text-slate-700">
                      Total: {formatPKR(inv.totals?.todayBill || 0)}
                    </span>
                    {inv.totals?.remainingBalance > 0 && (
                      <span className="text-rose-600 font-semibold">
                        Due: {formatPKR(inv.totals?.remainingBalance)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onLoadInvoice(inv)
                      onClose()
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg flex items-center gap-1 transition shadow-xs"
                  >
                    <span>Load</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteInvoice(inv.id)}
                    title="Delete record"
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 text-right shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
