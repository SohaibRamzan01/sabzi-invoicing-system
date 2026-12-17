import { Capacitor, registerPlugin } from '@capacitor/core'
import { whatsappNumber } from './format'

const Native = registerPlugin('GallerySaver')
const isNative = () => Capacitor.isNativePlatform()

const safeName = (text) => String(text).replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'sabzi'

// The browser itself draws the image, so Nastaliq looks the same as on screen.
async function toCanvas(elementId) {
  const source = document.getElementById(elementId)
  if (!source) throw new Error(`Nothing to capture: #${elementId}`)
  await document.fonts.ready
  const { toCanvas: draw } = await import('html-to-image')
  return draw(source, {
    pixelRatio: source.offsetWidth > 600 ? 2 : 3,
    backgroundColor: '#ffffff',
    // Real size, not the scaled preview.
    width: source.offsetWidth,
    height: source.offsetHeight,
  })
}

const toBlob = (canvas) => new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Image could not be made'))), 'image/png'))

function download(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, download: fileName })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

/** Saves to the phone gallery (APK) or downloads (browser). Throws when it did not work. */
export async function saveImage(elementId, name) {
  const canvas = await toCanvas(elementId)
  const fileName = `${safeName(name)}.png`
  if (isNative()) {
    await Native.saveImageToGallery({ base64: canvas.toDataURL('image/png'), fileName })
    return 'gallery'
  }
  download(await toBlob(canvas), fileName)
  return 'downloaded'
}

/** Returns 'shared', 'cancelled', or 'downloaded' when the browser cannot share files. */
export async function shareImage(elementId, name, caption) {
  const canvas = await toCanvas(elementId)
  const fileName = `${safeName(name)}.png`
  if (isNative()) {
    await Native.shareToWhatsApp({ base64: canvas.toDataURL('image/png'), fileName, caption })
    return 'shared'
  }
  const blob = await toBlob(canvas)
  const file = new File([blob], fileName, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: caption })
      return 'shared'
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled'
    }
  }
  download(blob, fileName)
  return 'downloaded'
}

/** Opens the chat with the text ready. The user still presses send. */
export function openWhatsApp(phone, text) {
  const url = `https://wa.me/${whatsappNumber(phone)}?text=${encodeURIComponent(text)}`
  window.open(url, isNative() ? '_system' : '_blank', 'noopener')
}

/** Prints one element only, so private figures elsewhere on the screen can never reach paper. */
export async function printElement(elementId, name) {
  const source = document.getElementById(elementId)
  if (!source) throw new Error(`Nothing to print: #${elementId}`)
  await document.fonts.ready
  document.getElementById('print-root')?.remove()
  const root = document.createElement('div')
  root.id = 'print-root'
  const copy = source.cloneNode(true)
  copy.removeAttribute('id')
  root.append(copy)
  document.body.append(root)
  document.body.classList.add('printing')
  const title = document.title
  document.title = safeName(name)
  try {
    // Both wait until printing is over: some phone browsers return from window.print() at once.
    if (isNative()) await Native.print({ name: safeName(name) })
    else
      await new Promise((resolve) => {
        window.addEventListener('afterprint', resolve, { once: true })
        window.print()
      })
  } finally {
    document.title = title
    document.body.classList.remove('printing')
    root.remove()
  }
}
