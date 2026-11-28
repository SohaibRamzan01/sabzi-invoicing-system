import React from 'react'
import { Store, History, RefreshCw, Sparkles, FileText, Smartphone, Download } from 'lucide-react'

export default function Header({
  companyName,
  mobileTab,
  setMobileTab,
  onResetInvoice,
  onOpenHistory,
  onLoadSample,
  onOpenPhoneApp,
  itemsCount = 0,
}) {
  return (
    <header className="bg-emerald-800 text-white shadow-md sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          {/* Brand Info */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-2xl shadow-inner border border-emerald-400/30 shrink-0">
              🥦
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight leading-snug line-clamp-1">
                  {companyName || 'سبزی منڈی بل میکر'}
                </h1>
                <span className="hidden sm:inline-block px-2 py-0.5 text-xs font-semibold bg-emerald-700/80 rounded-full border border-emerald-500/40 text-emerald-100">
                  Wholesale Mandi
                </span>
              </div>
              <p className="text-xs text-emerald-200/90 font-medium font-urdu leading-none mt-0.5">
                تھوک سبزی بلنگ و کھاتہ جات
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenPhoneApp}
              title="Download Android APK / Install Mobile App"
              className="px-3 py-1.5 text-xs font-extrabold bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 active:scale-95 text-slate-950 rounded-lg transition-all flex items-center gap-1.5 shadow-sm border border-amber-300"
            >
              <Download className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Download APK</span>
              <span className="hidden sm:inline font-urdu font-normal text-[11px]">(اینڈرائیڈ ایپ)</span>
            </button>

            <button
              type="button"
              onClick={onLoadSample}
              title="Load Sample Mandi Data"
              className="px-2.5 py-1.5 text-xs font-medium bg-emerald-700/80 hover:bg-emerald-600 text-emerald-100 rounded-lg transition-colors flex items-center gap-1 border border-emerald-500/30"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden md:inline">Sample Bill</span>
            </button>

            <button
              type="button"
              onClick={onOpenHistory}
              title="Saved Invoices History"
              className="px-2.5 py-1.5 text-xs font-medium bg-emerald-700/80 hover:bg-emerald-600 text-emerald-100 rounded-lg transition-colors flex items-center gap-1 border border-emerald-500/30"
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">History</span>
            </button>

            <button
              type="button"
              onClick={onResetInvoice}
              title="New Invoice / Reset"
              className="px-2.5 py-1.5 text-xs font-medium bg-rose-700/90 hover:bg-rose-600 text-white rounded-lg transition-colors flex items-center gap-1 shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Bill</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="flex lg:hidden mt-2.5 pt-2 border-t border-emerald-700/70">
          <div className="grid grid-cols-2 gap-1.5 w-full bg-emerald-900/60 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setMobileTab('admin')}
              className={`py-2 px-3 text-xs sm:text-sm font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                mobileTab === 'admin'
                  ? 'bg-white text-emerald-900 shadow-sm font-bold'
                  : 'text-emerald-200 hover:text-white hover:bg-emerald-800/60'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>1. منڈی ڈیٹا انٹری (Admin)</span>
              {itemsCount > 0 && (
                <span className="ml-1 px-1.5 py-0.2 bg-emerald-600 text-white text-[11px] rounded-full">
                  {itemsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('preview')}
              className={`py-2 px-3 text-xs sm:text-sm font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                mobileTab === 'preview'
                  ? 'bg-emerald-500 text-white shadow-sm font-bold'
                  : 'text-emerald-200 hover:text-white hover:bg-emerald-800/60'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>2. رسید اور واٹس ایپ (Receipt)</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
