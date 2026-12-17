const money = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 })
const quantity = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 3 })
const rate = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 })

const months = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ur: ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'],
}

export const formatNumber = (value) => money.format(Math.round(Number(value) || 0))
export const formatQuantity = (value) => quantity.format(Number(value) || 0)
export const formatRate = (value) => rate.format(Number(value) || 0)

/** '2026-12-25' -> '25 Dec 2026' / '25 دسمبر 2026'. Never goes through a time zone. */
export function formatDate(date, lang = 'en', { year = true } = {}) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '')
  if (!match) return ''
  const text = `${Number(match[3])} ${months[lang === 'ur' ? 'ur' : 'en'][Number(match[2]) - 1]}`
  return year ? `${text} ${match[1]}` : text
}

/** Pakistani numbers to the international form WhatsApp needs: 0300 1234567 -> 923001234567 */
export function whatsappNumber(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('00')) return digits.slice(2)
  if (digits.startsWith('0')) return `92${digits.slice(1)}`
  return digits.length === 10 && digits.startsWith('3') ? `92${digits}` : digits
}
