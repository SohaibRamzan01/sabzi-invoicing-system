import React, { useState } from 'react'
import {
  X,
  Smartphone,
  Download,
  Check,
  Copy,
  ExternalLink,
  ArrowDownToLine,
  CheckCircle2,
} from 'lucide-react'

export default function PhoneAppModal({ isOpen, onClose }) {
  const [copied, setCopied] = useState(false)
  const [downloadStarted, setDownloadStarted] = useState(false)

  // Direct download link to the compiled Android APK in GitHub Releases
  const apkDownloadUrl =
    'https://github.com/SohaibRamzan01/sabzi-invoicing-system/releases/download/v1.0.0/SabziWholesale.apk'
  const githubReleasesUrl =
    'https://github.com/SohaibRamzan01/sabzi-invoicing-system/releases'

  // PWA web link for instant home screen install
  const pwaUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://sabzi-invoicing-system.vercel.app'

  if (!isOpen) return null

  const handleCopy = (text) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
          .then(() => {
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          })
          .catch(() => fallbackCopy(text))
      } else {
        fallbackCopy(text)
      }
    } catch {
      fallbackCopy(text)
    }
  }

  const fallbackCopy = (text) => {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.focus()
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      console.warn('Copy fallback failed', e)
    }
  }

  const handleDirectApkDownload = () => {
    setDownloadStarted(true)
    window.open(apkDownloadUrl, '_blank')
    setTimeout(() => setDownloadStarted(false), 4000)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#1B4326] px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl overflow-hidden border border-emerald-400/50 shadow-md shrink-0 bg-[#0A3F21]">
              <img
                src="/icon-192.png"
                alt="Sabzi Wholesale App Icon"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h3 className="font-bold text-base">Download Android App / موبائل ایپ</h3>
              <p className="text-xs text-emerald-200 font-urdu mt-0.5">
                براہ راست اینڈرائیڈ اے پی کے ڈاؤنلوڈ اور انسٹال کریں
              </p>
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
        <div className="p-5 space-y-4 overflow-y-auto text-xs sm:text-sm">
          {/* Main Option 1: Direct Android APK Download */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 to-emerald-100/60 border-2 border-emerald-500/60 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-emerald-950 flex items-center gap-1.5 text-sm">
                <ArrowDownToLine className="w-4 h-4 text-emerald-700" />
                <span>Option 1: Direct Android APK File</span>
              </span>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white shadow-xs">
                APK File
              </span>
            </div>

            <p className="text-emerald-900 text-xs leading-relaxed">
              Download the standalone Android package (<code>SabziWholesale.apk</code>) to install directly on any Android smartphone:
            </p>

            <button
              type="button"
              onClick={handleDirectApkDownload}
              className="w-full py-3 px-4 bg-[#1B4326] hover:bg-[#14321d] active:scale-[0.99] text-white font-extrabold text-sm rounded-xl transition duration-150 shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-300" />
              <span>Download SabziWholesale.apk (Direct)</span>
            </button>

            {downloadStarted && (
              <div className="p-2 text-xs font-semibold text-emerald-800 bg-emerald-200/60 border border-emerald-300 rounded-lg text-center animate-in fade-in flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>Downloading APK... Check your browser downloads.</span>
              </div>
            )}

            {/* Step-by-step install instructions */}
            <div className="bg-white/90 p-3 rounded-lg border border-emerald-200 text-xs space-y-1 text-emerald-950">
              <p className="font-bold text-emerald-900 mb-1">
                📲 How to install after downloading:
              </p>
              <p>1. Open your phone's notification or <strong>Downloads</strong> folder.</p>
              <p>2. Tap on <strong>SabziWholesale.apk</strong>.</p>
              <p>3. If prompted, tap <strong>Settings &rarr; Allow from this source</strong>.</p>
              <p>4. Tap <strong>Install</strong> &amp; start invoicing offline!</p>
            </div>
          </div>

          {/* Option 2: Instant PWA Install (No APK file required) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 flex items-center gap-1.5 text-xs sm:text-sm">
                <Smartphone className="w-4 h-4 text-slate-600" />
                <span>Option 2: Instant 1-Tap Browser Install (PWA)</span>
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                Zero Sideloading
              </span>
            </div>

            <p className="text-slate-600 text-xs leading-relaxed">
              If your phone restricts installing third-party APKs, open this web link in Chrome and tap <strong>"Install App"</strong>:
            </p>

            <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-slate-700 font-semibold select-all truncate">
                {pwaUrl}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(pwaUrl)}
                className="px-2.5 py-1 text-xs font-semibold bg-slate-800 hover:bg-slate-900 text-white rounded-md flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* GitHub Source Code & Releases Link */}
          <div className="flex items-center justify-between text-xs text-slate-500 pt-1 px-1">
            <span>Official Releases &amp; Source:</span>
            <a
              href={githubReleasesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 underline"
            >
              <span>GitHub Releases</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex items-center justify-between shrink-0">
          <span className="text-[11px] text-slate-500 font-medium">
            100% Free &amp; Offline Ready
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
