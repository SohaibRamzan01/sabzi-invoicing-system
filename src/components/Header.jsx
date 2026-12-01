import React from 'react'
import { Store, History, RefreshCw, Sparkles, FileText, Smartphone, Download, CheckCircle2 } from 'lucide-react'

export default function Header({
  companyName,
  mobileTab,
  setMobileTab,
  onResetInvoice,
  onOpenHistory,
  onLoadSample,
  onOpenPhoneApp,
  itemsCount = 0,
  isInstalledApp = false,
}) {
  return (
    <header className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 text-white shadow-lg sticky top-0 z-30 border-b border-emerald-800/60 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3.5 py-2.5 sm:px-6 sm:py-3">
        <div className="flex items-center justify-between gap-2">
          {/* Brand Info */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl overflow-hidden shadow-md shadow-emerald-950/40 border border-emerald-400/40 shrink-0 transform hover:rotate-3 transition-transform bg-[#0A3F21]">
              <img
                src="/icon-192.png"
                alt="Sabzi Wholesale Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight leading-snug line-clamp-1 drop-shadow-xs">
                  {companyName || 'سبزی منڈی بل میکر'}
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold bg-emerald-800/90 rounded-full border border-emerald-500/40 text-emerald-200 shadow-inner">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>Wholesale Mandi</span>
                </span>
              </div>
              <p className="text-xs text-emerald-200/90 font-medium font-urdu leading-none mt-0.5">
                تھوک سبزی بلنگ و کھاتہ جات
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Show Download APK button ONLY when running in web browser, NOT inside installed APK/App */}
            {!isInstalledApp ? (
              <button
                type="button"
                onClick={onOpenPhoneApp}
                title="Download Android APK / Install Mobile App"
                className="px-3 py-1.5 text-xs font-extrabold bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 active:scale-95 text-slate-950 rounded-xl transition-all flex items-center gap-1.5 shadow-md shadow-amber-950/20 border border-amber-200"
              >
                <Download className="w-3.5 h-3.5 stroke-[2.8]" />
                <span className="font-black">Download APK</span>
                <span className="hidden sm:inline font-urdu font-normal text-[11px]">(اینڈرائیڈ ایپ)</span>
              </button>
            ) : (
              <div className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-emerald-800/80 rounded-xl border border-emerald-600/40 text-emerald-200 shadow-inner">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span>App Mode (آف لائن تیار)</span>
              </div>
            )}

            <button
              type="button"
              onClick={onLoadSample}
              title="Load Sample Mandi Data (پیاز اور آلو)"
              className="px-2.5 py-1.5 text-xs font-medium bg-emerald-800/70 hover:bg-emerald-700/80 text-emerald-100 rounded-xl transition-all flex items-center gap-1 border border-emerald-600/40 shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden md:inline">Sample Bill</span>
            </button>

            <button
              type="button"
              onClick={onOpenHistory}
              title="Saved Invoices History"
              className="px-2.5 py-1.5 text-xs font-medium bg-emerald-800/70 hover:bg-emerald-700/80 text-emerald-100 rounded-xl transition-all flex items-center gap-1 border border-emerald-600/40 shadow-xs"
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">History</span>
            </button>

            <button
              type="button"
              onClick={onResetInvoice}
              title="New Invoice / Reset"
              className="px-2.5 py-1.5 text-xs font-semibold bg-rose-700/80 hover:bg-rose-600 active:scale-95 text-white rounded-xl transition-all flex items-center gap-1 border border-rose-500/40 shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Bill</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="flex lg:hidden mt-2.5 pt-2 border-t border-emerald-800/80">
          <div className="grid grid-cols-2 gap-1.5 w-full bg-emerald-950/70 p-1 rounded-2xl border border-emerald-800/50">
            <button
              type="button"
              onClick={() => setMobileTab('admin')}
              className={`py-2 px-3 text-xs sm:text-sm font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                mobileTab === 'admin'
                  ? 'bg-white text-emerald-950 shadow-md font-extrabold'
                  : 'text-emerald-200/90 hover:text-white hover:bg-emerald-800/50'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>1. منڈی ڈیٹا انٹری (Admin)</span>
              {itemsCount > 0 && (
                <span className="ml-1 px-1.5 py-0.2 bg-emerald-600 text-white text-[10px] font-bold rounded-full shadow-xs">
                  {itemsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('preview')}
              className={`py-2 px-3 text-xs sm:text-sm font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                mobileTab === 'preview'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md font-extrabold'
                  : 'text-emerald-200/90 hover:text-white hover:bg-emerald-800/50'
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
