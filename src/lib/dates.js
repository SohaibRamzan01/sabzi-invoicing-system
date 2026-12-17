const DAY = 86400000

function timestamp(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return NaN
  const [year, month, day] = str.split('-').map(Number)
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  date.setUTCHours(0, 0, 0, 0)
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date.getTime() : NaN
}

export function todayString(now = new Date()) {
  return `${String(now.getFullYear()).padStart(4, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export const isValidDate = str => Number.isFinite(timestamp(str))

export function addDays(dateStr, n) {
  const time = timestamp(dateStr)
  if (!Number.isFinite(time) || !Number.isFinite(Number(n))) return null
  return new Date(time + Math.trunc(Number(n)) * DAY).toISOString().slice(0, 10)
}

export function diffDays(from, to) {
  const distance = (timestamp(to) - timestamp(from)) / DAY
  return Number.isFinite(distance) ? distance : null
}

export const dueDate = (invoiceDate, days) => addDays(invoiceDate, days)

export function dueStatus({ dueDate, today = todayString(), outstanding }) {
  if (Number(outstanding) <= 0) return { state: 'paid', days: 0 }
  const distance = diffDays(today, dueDate)
  if (distance === null) return { state: 'none', days: 0 }
  return { state: distance < 0 ? 'overdue' : distance > 0 ? 'upcoming' : 'today', days: Math.abs(distance) }
}
