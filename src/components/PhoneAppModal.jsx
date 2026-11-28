import React, { useState } from 'react'
import { X, Smartphone, Download, QrCode, Check, Copy, ExternalLink, ShieldCheck, Cpu } from 'lucide-react'

export default function PhoneAppModal({ isOpen, onClose }) {
  const [copied, setCopied] = useState(false)
  const networkUrl = `${window.location.protocol}//192.168.1.12:${window.location.port || '5173'}/`

  if (!isOpen) return null

  const handleCopy = () => {
    navigator.clipboard.writeText(networkUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-[#1B4326] px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-emerald-300" />
            <div>
              <h3 className="font-bold text-base">Mobile App Options / موبائل ایپ</h3>
              <p className="text-xs text-emerald-100">Direct phone install &amp; Android APK details</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-emerald-200 hover:text-white hover:bg-emerald-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs sm:text-sm">
          {/* Method 1: Instant 1-Click Install to Phone (PWA - Recommended) */}
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-emerald-950 flex items-center gap-1.5 text-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                <span>Option 1: Direct 1-Click Phone Install (Instant)</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900">
                Recommended
              </span>
            </div>
            <p className="text-emerald-900/90 text-xs leading-relaxed">
              Open this app on your phone browser (Chrome/Samsung Internet) over your Wi-Fi, then tap{' '}
              <strong>"Install App"</strong> or <strong>"Add to Home Screen"</strong>. It installs
              instantly as a standalone app with an icon, full-screen view (no browser bar), and 100% offline Mandi capability!
            </p>

            <div className="p-2.5 bg-white rounded-lg border border-emerald-300 flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-slate-800 font-bold select-all truncate">
                {networkUrl}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="px-2.5 py-1 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-md flex items-center gap-1 shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>

            <div className="text-[11px] text-emerald-800 font-medium">
              📱 <strong>Steps on your phone:</strong> Open Chrome &rarr; Paste link &rarr; Tap menu (⋮) &rarr; Tap{' '}
              <strong>"Install app"</strong> (یا ہوم اسکرین میں شامل کریں).
            </div>
          </div>

          {/* Method 2: Standalone Native Android Project (Capacitor) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-slate-900 flex items-center gap-1.5 text-sm">
                <Cpu className="w-4 h-4 text-slate-700" />
                <span>Option 2: Native Android APK Project</span>
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-mono">
                /android
              </span>
            </div>
            <p className="text-slate-600 text-xs leading-relaxed">
              The full native Android Gradle project is generated and synced inside your project folder at{' '}
              <code className="bg-slate-200 px-1 py-0.5 rounded text-slate-800 font-mono font-semibold">
                Sabzi_Invoicing system/android
              </code>
              .
            </p>
            <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-xs space-y-1 text-slate-700 font-mono">
              <p className="font-sans font-bold text-slate-900">To build the physical .apk file:</p>
              <p>1. Open <strong>Android Studio</strong></p>
              <p>2. Select <strong>Open</strong> &rarr; choose folder <code className="text-emerald-700">android</code></p>
              <p>3. Click <strong>Build</strong> &rarr; <strong>Build APK(s)</strong></p>
              <p className="text-emerald-800 font-sans font-semibold pt-1">
                &rarr; Generates <code className="font-mono">app-debug.apk</code> to copy to any phone!
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex items-center justify-end">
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
