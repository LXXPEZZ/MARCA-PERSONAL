import type { Timestamp } from 'firebase/firestore'

const longDate = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const shortDate = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })

export function todayLabel(date = new Date()): string {
  const text = longDate.format(date)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function formatDate(ts: Timestamp | null | undefined): string {
  return ts ? shortDate.format(ts.toDate()) : '—'
}

export function daysUntil(ts: Timestamp, now = Date.now()): number {
  return Math.ceil((ts.toMillis() - now) / (24 * 60 * 60 * 1000))
}

export function greeting(date = new Date()): string {
  const h = date.getHours()
  if (h < 6) return 'Buenas noches'
  if (h < 14) return 'Buenos días'
  if (h < 21) return 'Buenas tardes'
  return 'Buenas noches'
}
