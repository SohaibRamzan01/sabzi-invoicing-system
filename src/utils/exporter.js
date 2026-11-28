/**
 * Exporter and WhatsApp Sharing utilities
 * Uses html2canvas to capture invoice as crisp 3x PNG
 * Directly integrates with Android Native GallerySaver and FileProvider for saving to phone Gallery and WhatsApp sharing
 */
import html2canvas from 'html2canvas'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { Share } from '@capacitor/share'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { formatPKR, formatDisplayDate } from './calculations'
import { getVegetableName, getUnitLabel } from '../data/dictionary'

// Register our native Android GallerySaver plugin
const GallerySaver = registerPlugin('GallerySaver')

/**
 * Clean filename slug for shopkeeper name
 */
function sanitizeFileName(name) {
  if (!name) return 'Shopkeeper'
  const cleaned = name.replace(/[\s]+/g, '_').replace(/[/\\?%*:|"<>]/g, '').trim()
  if (!cleaned) return 'Shopkeeper'
  const hasLatin = /[a-zA-Z0-9]/.test(cleaned)
  if (hasLatin) {
    return cleaned.slice(0, 30)
  }
  return `Sabzi_${cleaned.slice(0, 20)}`
}

/**
 * Generate standard invoice image filename:
 * {ShopName}-{YYYY-MM-DD}-{UR|EN}.png
 */
export function getInvoiceFileName(shopName, invoiceDate, lang = 'ur') {
  const safeShop = sanitizeFileName(shopName)
  const dateStr = invoiceDate || new Date().toISOString().slice(0, 10)
  const langTag = lang.toUpperCase()
  return `${safeShop}-${dateStr}-${langTag}.png`
}

/**
 * Helper to convert any CSS color string to sRGB rgba using 2D canvas context
 */
function toRgb(colorStr, tempCtx) {
  if (!colorStr || typeof colorStr !== 'string') return 'rgba(15, 23, 42, 1)'
  if (
    !colorStr.includes('oklch') &&
    !colorStr.includes('lab') &&
    !colorStr.includes('color(')
  ) {
    return colorStr
  }
  try {
    tempCtx.clearRect(0, 0, 1, 1)
    tempCtx.fillStyle = colorStr
    tempCtx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = tempCtx.getImageData(0, 0, 1, 1).data
    return `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(2)})`
  } catch {
    return 'rgba(15, 23, 42, 1)'
  }
}

/**
 * Capture #invoice-capture element to a high-resolution PNG canvas
 */
export async function captureInvoiceCanvas(elementId = 'invoice-capture') {
  const element = document.getElementById(elementId)
  if (!element) {
    throw new Error(`Element #${elementId} not found`)
  }

  // Ensure all Google fonts (especially Noto Nastaliq Urdu) are fully loaded before rasterizing
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready
  }

  // Brief pause to allow fonts and layout to settle
  await new Promise((resolve) => setTimeout(resolve, 100))

  const canvas = await html2canvas(element, {
    scale: 3, // 3x scale for razor-sharp typography after WhatsApp compression
    backgroundColor: '#ffffff',
    useCORS: true,
    allowTaint: true,
    logging: false,
    imageTimeout: 15000,
    onclone: (clonedDoc) => {
      // 1. Sanitize all stylesheet text in clonedDoc so html2canvas never sees "oklch"
      clonedDoc.querySelectorAll('style').forEach((styleEl) => {
        if (styleEl.textContent && styleEl.textContent.includes('oklch')) {
          styleEl.textContent = styleEl.textContent
            .replace(/oklch\([^)]+\)/gi, '#0f172a')
            .replace(/oklab\([^)]+\)/gi, '#0f172a')
        }
      })

      // 2. Isolate only the invoice element in the cloned document body
      const clonedTarget = clonedDoc.getElementById(elementId)
      if (clonedTarget) {
        // Clear everything else from cloned body (admin dashboard, header, etc.)
        clonedDoc.body.innerHTML = ''
        clonedDoc.body.style.backgroundColor = '#ffffff'
        clonedDoc.body.style.margin = '0'
        clonedDoc.body.style.padding = '0'
        clonedDoc.body.appendChild(clonedTarget)

        clonedTarget.style.width = '400px'
        clonedTarget.style.maxWidth = '400px'
        clonedTarget.style.minWidth = '400px'
        clonedTarget.style.margin = '0 auto'
        clonedTarget.style.boxShadow = 'none'

        // 3. Convert any remaining computed oklch colors on elements inside clonedTarget to rgb
        const tempCanvas = clonedDoc.createElement('canvas')
        tempCanvas.width = 1
        tempCanvas.height = 1
        const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true })

        const colorProps = [
          'color',
          'backgroundColor',
          'borderColor',
          'borderTopColor',
          'borderRightColor',
          'borderBottomColor',
          'borderLeftColor',
        ]

        const allTargetEls = [clonedTarget, ...clonedTarget.querySelectorAll('*')]
        const view = clonedDoc.defaultView || window

        allTargetEls.forEach((el) => {
          try {
            const computed = view.getComputedStyle(el)
            colorProps.forEach((prop) => {
              const val = computed[prop]
              if (
                val &&
                (val.includes('oklch') || val.includes('lab') || val.includes('color('))
              ) {
                el.style[prop] = toRgb(val, tempCtx)
              }
            })
          } catch {
            // ignore
          }
        })
      }
    },
  })

  return canvas
}

/**
 * Download invoice as PNG file & save to phone Gallery on mobile
 */
export async function downloadInvoiceImage(invoice, lang = 'ur', elementId = 'invoice-capture') {
  const canvas = await captureInvoiceCanvas(elementId)
  const fileName = getInvoiceFileName(invoice.shopName, invoice.invoiceDate, lang)
  const base64Data = canvas.toDataURL('image/png')

  // 1. Android Native APK / Capacitor environment: Save directly to phone's Gallery
  if (Capacitor.isNativePlatform()) {
    try {
      if (GallerySaver && typeof GallerySaver.saveImageToGallery === 'function') {
        const res = await GallerySaver.saveImageToGallery({
          base64: base64Data,
          fileName: fileName,
        })
        return {
          success: true,
          method: 'native-gallery',
          fileName,
          message:
            lang === 'ur'
              ? 'بل تصویر موبائل گیلری (Gallery) میں محفوظ ہو گئی ہے!'
              : 'Invoice image saved directly to your phone Gallery!',
        }
      }
    } catch (nativeErr) {
      console.warn('Native GallerySaver failed, trying Filesystem fallback:', nativeErr)
    }

    // Secondary Android fallback via @capacitor/filesystem
    try {
      const cleanBase64 = base64Data.replace(/^data:image\/png;base64,/, '')
      await Filesystem.writeFile({
        path: fileName,
        data: cleanBase64,
        directory: Directory.Documents,
      })
      return {
        success: true,
        method: 'native-filesystem',
        fileName,
        message:
          lang === 'ur'
            ? 'بل تصویر Documents فولڈر میں محفوظ ہو گئی ہے!'
            : 'Invoice image saved to your Documents folder!',
      }
    } catch (fsErr) {
      console.error('Filesystem write failed:', fsErr)
    }
  }

  // 2. Web browser: standard <a> download trigger
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to create image blob'))
          return
        }
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = fileName
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        setTimeout(() => URL.revokeObjectURL(url), 1000)
        resolve({
          success: true,
          method: 'browser-download',
          fileName,
          message: lang === 'ur' ? 'بل ڈاؤنلوڈ ہو گیا!' : 'Invoice downloaded successfully!',
        })
      },
      'image/png',
      1.0
    )
  })
}

/**
 * Check if Web Share API with image files is supported in the current browser
 */
export function canShareInvoiceImage() {
  if (typeof navigator === 'undefined' || !navigator.share) return false
  if (typeof File === 'undefined') return false
  try {
    const testFile = new File(['test'], 'test.png', { type: 'image/png' })
    return !!(navigator.canShare && navigator.canShare({ files: [testFile] }))
  } catch {
    return false
  }
}

/**
 * Share invoice PNG via WhatsApp / System Share Sheet
 */
export async function shareInvoiceImage(invoice, lang = 'ur', elementId = 'invoice-capture') {
  const canvas = await captureInvoiceCanvas(elementId)
  const fileName = getInvoiceFileName(invoice.shopName, invoice.invoiceDate, lang)
  const base64Data = canvas.toDataURL('image/png')
  const caption = generateWhatsAppTextMessage(invoice, lang)

  // 1. Android Native APK / Capacitor: Send image directly to WhatsApp
  if (Capacitor.isNativePlatform()) {
    try {
      if (GallerySaver && typeof GallerySaver.shareToWhatsApp === 'function') {
        await GallerySaver.shareToWhatsApp({
          base64: base64Data,
          fileName: fileName,
          caption: caption,
        })
        return {
          success: true,
          method: 'native-whatsapp',
          fileName,
          message: lang === 'ur' ? 'واٹس ایپ کھل رہا ہے...' : 'Opening WhatsApp...',
        }
      }
    } catch (nativeShareErr) {
      console.warn('GallerySaver.shareToWhatsApp failed, trying Capacitor Share:', nativeShareErr)
    }

    // Secondary native fallback: Write to cache and use @capacitor/share
    try {
      const cleanBase64 = base64Data.replace(/^data:image\/png;base64,/, '')
      const savedFile = await Filesystem.writeFile({
        path: fileName,
        data: cleanBase64,
        directory: Directory.Cache,
      })
      await Share.share({
        title: `${invoice.companyName || 'سبزی بل'} - ${invoice.shopName || 'دکاندار'}`,
        text: caption,
        url: savedFile.uri,
        dialogTitle: 'Share Invoice via WhatsApp',
      })
      return {
        success: true,
        method: 'capacitor-share',
        fileName,
        message: lang === 'ur' ? 'کامیابی سے شیئر کیا گیا!' : 'Shared successfully!',
      }
    } catch (capShareErr) {
      console.error('Capacitor Share failed:', capShareErr)
    }
  }

  // 2. Web browser: standard Web Share API with image file
  if (canShareInvoiceImage()) {
    try {
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png', 1.0))
      if (blob) {
        const file = new File([blob], fileName, { type: 'image/png' })
        const title = `${invoice.companyName || 'سبزی بل'} - ${invoice.shopName || 'دکاندار'}`
        await navigator.share({
          title,
          text: caption,
          files: [file],
        })
        return {
          success: true,
          method: 'web-share',
          fileName,
          message: lang === 'ur' ? 'کامیابی سے شیئر کیا گیا!' : 'Shared successfully!',
        }
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        return { success: false, aborted: true }
      }
      console.warn('Web Share failed, falling back to download and WhatsApp chat', err)
    }
  }

  // 3. Web Fallback: download PNG image and open WhatsApp with formatted text
  await downloadInvoiceImage(invoice, lang, elementId)
  openWhatsAppWithMessage(invoice, lang)
  return {
    success: true,
    method: 'download-fallback',
    fileName,
    message:
      lang === 'ur'
        ? 'بل ڈاؤنلوڈ ہو گیا اور واٹس ایپ اوپن ہو گیا!'
        : 'Invoice downloaded and WhatsApp opened!',
  }
}

/**
 * Generate formatted text message for WhatsApp
 */
export function generateWhatsAppTextMessage(invoice, lang = 'ur') {
  const { companyName, shopName, invoiceDate, items = [], totals = {} } = invoice
  const formattedDate = formatDisplayDate(invoiceDate, lang)

  if (lang === 'ur') {
    let msg = `*${companyName || 'سبزی سپلائی بل'}*\n`
    msg += `دکاندار: *${shopName || 'محترم گاہک'}*\n`
    msg += `تاریخ: ${formattedDate}\n`
    msg += `-----------------------------\n`
    msg += `*سبزی | وزن | ریٹ | کل رقم*\n`
    items.forEach((item, idx) => {
      const name = getVegetableName(item, 'ur')
      const unit = getUnitLabel(item.unit, 'ur')
      const lineTotal = formatPKR(item.lineTotal, { withPrefix: false })
      msg += `${idx + 1}. ${name}: ${item.quantity} ${unit} × Rs.${item.sellingRate} = Rs.${lineTotal}\n`
    })
    msg += `-----------------------------\n`
    msg += `آج کا کل بل: *${formatPKR(totals.todayBill || 0, { lang: 'ur' })}*\n`
    if (totals.previousBalance > 0) {
      msg += `سابقہ بقایا: ${formatPKR(totals.previousBalance, { lang: 'ur' })}\n`
    }
    if (totals.cashPaid > 0) {
      msg += `وصول شدہ: ${formatPKR(totals.cashPaid, { lang: 'ur' })}\n`
    }
    msg += `*کل بقایا رقم: ${formatPKR(totals.remainingBalance || 0, { lang: 'ur' })}*\n`
    msg += `-----------------------------\n`
    msg += `شکریہ! برائے مہربانی رسید چیک کر لیں۔`
    return msg
  }

  // English format
  let msg = `*${companyName || 'SABZI WHOLESALE INVOICE'}*\n`
  msg += `Shopkeeper: *${shopName || 'Customer'}*\n`
  msg += `Date: ${formattedDate}\n`
  msg += `-----------------------------\n`
  msg += `*Item | Qty | Rate | Total*\n`
  items.forEach((item, idx) => {
    const name = getVegetableName(item, 'en')
    const unit = getUnitLabel(item.unit, 'en')
    const lineTotal = formatPKR(item.lineTotal, { withPrefix: false })
    msg += `${idx + 1}. ${name}: ${item.quantity} ${unit} @ Rs.${item.sellingRate} = Rs.${lineTotal}\n`
  })
  msg += `-----------------------------\n`
  msg += `Today's Bill: *${formatPKR(totals.todayBill || 0)}*\n`
  if (totals.previousBalance > 0) {
    msg += `Previous Balance: ${formatPKR(totals.previousBalance)}\n`
  }
  if (totals.cashPaid > 0) {
    msg += `Cash Paid: ${formatPKR(totals.cashPaid)}\n`
  }
  msg += `*Remaining Balance: ${formatPKR(totals.remainingBalance || 0)}*\n`
  msg += `-----------------------------\n`
  msg += `Thank you for your business!`
  return msg
}

/**
 * Open WhatsApp directly with text message
 */
export function openWhatsAppWithMessage(invoice, lang = 'ur', phone = '') {
  const text = generateWhatsAppTextMessage(invoice, lang)
  const encoded = encodeURIComponent(text)
  const cleanPhone = phone.replace(/[^\d]/g, '')

  // In Android APK, direct intent or whatsapp:// URI works cleanly
  const waSchemeUrl = cleanPhone
    ? `whatsapp://send?phone=${cleanPhone}&text=${encoded}`
    : `whatsapp://send?text=${encoded}`
  const webUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`

  try {
    if (Capacitor.isNativePlatform()) {
      window.location.href = waSchemeUrl
      setTimeout(() => {
        // Fallback if whatsapp scheme isn't captured
        window.open(webUrl, '_system')
      }, 600)
    } else {
      window.open(webUrl, '_blank')
    }
  } catch {
    window.open(webUrl, '_blank')
  }
}
