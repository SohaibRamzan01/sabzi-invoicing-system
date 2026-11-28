import React from 'react'
import { ShieldCheck, TrendingUp, DollarSign, Wallet, EyeOff } from 'lucide-react'
import { formatPKR } from '../utils/calculations'

export default function ProfitSummaryCard({ totals }) {
  const { totalMandiCost = 0, todayBill = 0, netProfit = 0, profitMarginPercent = 0 } = totals

  const isProfitable = netProfit >= 0

  return (
    <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white rounded-2xl p-4 sm:p-5 shadow-xl border border-emerald-500/30 relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute -right-10 -top-10 w-44 h-44 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -left-10 -bottom-10 w-36 h-36 bg-teal-500/10 rounded-full blur-2xl pointer-events-none" />

      {/* Header with strict privacy badge */}
      <div className="flex items-center justify-between mb-4 border-b border-slate-700/60 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-950/40">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold tracking-tight text-white flex items-center gap-1.5">
              <span>Admin Profit Summary</span>
              <span className="text-[11px] font-normal text-emerald-200/90 font-urdu">(خفیہ منافع)</span>
            </h3>
            <p className="text-[11px] text-slate-400">Strictly private to admin — hidden on printed/shared invoice</p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[11px] font-bold shrink-0 shadow-inner">
          <EyeOff className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Hidden on Invoice</span>
        </div>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {/* Total Mandi Cost */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-2.5 sm:p-3">
          <span className="text-[11px] text-slate-400 font-medium block">Mandi Cost (خرید)</span>
          <p className="text-sm sm:text-base font-bold text-slate-100 mt-0.5 truncate">
            {formatPKR(totalMandiCost)}
          </p>
          <span className="text-[10px] text-slate-500 mt-1 block">Your purchase cost</span>
        </div>

        {/* Total Shopkeeper Bill */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-2.5 sm:p-3">
          <span className="text-[11px] text-slate-400 font-medium block">Shop Bill (فروخت)</span>
          <p className="text-sm sm:text-base font-bold text-emerald-300 mt-0.5 truncate">
            {formatPKR(todayBill)}
          </p>
          <span className="text-[10px] text-slate-500 mt-1 block">Customer total</span>
        </div>

        {/* Net Profit & Margin */}
        <div
          className={`border rounded-xl p-2.5 sm:p-3 ${
            isProfitable
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
          }`}
        >
          <span className="text-[11px] font-medium block text-emerald-400">Net Profit (منافع)</span>
          <p className="text-sm sm:text-base font-extrabold text-white mt-0.5 truncate">
            {formatPKR(netProfit)}
          </p>
          <span
            className={`text-[11px] font-semibold mt-1 inline-block px-1.5 py-0.2 rounded ${
              isProfitable ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {profitMarginPercent}% margin
          </span>
        </div>
      </div>
    </div>
  )
}
