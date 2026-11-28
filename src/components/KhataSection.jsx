import React from 'react'
import { Wallet, ArrowDownRight, CreditCard, AlertCircle } from 'lucide-react'
import { formatPKR } from '../utils/calculations'

export default function KhataSection({
  previousBalance = 0,
  cashPaid = 0,
  onChangePreviousBalance,
  onChangeCashPaid,
  totals,
}) {
  const { todayBill = 0, totalPayable = 0, remainingBalance = 0 } = totals

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200/90 p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
          <Wallet className="w-4 h-4 text-emerald-600" />
          <span>Payment & Khata Ledger / کھاتہ و ادائیگی</span>
        </h3>
        <span className="text-[11px] font-medium text-slate-500 font-urdu">
          سابقہ بقایا اور وصولی
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        {/* Previous Balance */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Previous Balance / سابقہ بقایا
          </label>
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">Rs.</span>
            <input
              type="number"
              step="any"
              min="0"
              placeholder="0"
              value={previousBalance === 0 ? '' : previousBalance}
              onChange={(e) => onChangePreviousBalance(parseFloat(e.target.value) || 0)}
              className="w-full pl-9 pr-3 py-2 text-sm font-semibold border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
            />
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">
            Old credit from previous supplies
          </span>
        </div>

        {/* Cash Paid Today */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Cash Paid Today / وصول شدہ رقم
          </label>
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-xs font-bold text-emerald-600">Rs.</span>
            <input
              type="number"
              step="any"
              min="0"
              placeholder="0"
              value={cashPaid === 0 ? '' : cashPaid}
              onChange={(e) => onChangeCashPaid(parseFloat(e.target.value) || 0)}
              className="w-full pl-9 pr-3 py-2 text-sm font-bold text-emerald-800 border border-emerald-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden bg-emerald-50/30"
            />
          </div>
          <span className="text-[10px] text-emerald-600 mt-0.5 block font-medium">
            Cash handed over today by shopkeeper
          </span>
        </div>
      </div>

      {/* Auto Calculated Summary Strip */}
      <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-r from-slate-50 via-emerald-50/30 to-slate-50 p-3 grid grid-cols-3 gap-2 text-center shadow-2xs">
        <div className="p-1">
          <span className="text-[11px] text-slate-500 block font-medium">Today's Bill</span>
          <span className="text-xs sm:text-sm font-extrabold text-slate-800 font-mono">
            {formatPKR(todayBill)}
          </span>
        </div>

        <div className="p-1">
          <span className="text-[11px] text-slate-500 block font-medium">Total Payable</span>
          <span className="text-xs sm:text-sm font-extrabold text-slate-800 font-mono">
            {formatPKR(totalPayable)}
          </span>
        </div>

        <div className="bg-[#FCA5A5]/40 border border-[#FCA5A5] rounded-xl p-1.5 shadow-2xs">
          <span className="text-[11px] font-bold text-[#7F1D1D] block font-urdu">کل بقایا رقم</span>
          <span className="text-xs sm:text-sm font-black text-[#7F1D1D] font-mono">
            {formatPKR(remainingBalance)}
          </span>
        </div>
      </div>
    </div>
  )
}
