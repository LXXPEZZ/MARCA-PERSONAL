import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc, writeBatch, type Firestore, type Timestamp } from 'firebase/firestore'

/**
 * Mi seguimiento: un registro por día en nutritionLogs/{uid}/days/{AAAA-MM-DD}.
 * El peso NO se guarda aquí: se lee y se apunta en bodyMeasurements (lo mismo que ve Progreso), sin duplicar.
 */

export interface NutritionLogDoc {
  /** AAAA-MM-DD, igual que el id del documento. */
  date: string
  /** Cuánto ha seguido su plan ese día, en %: 0, 25, 50, 75 o 100. */
  adherence: number | null
  /** Litros de agua (de 0 a 10). */
  waterLiters: number | null
  /** 1 (nada) a 5 (mucha). */
  hunger: number | null
  /** 1 (nada) a 5 (muy saciado). */
  satiety: number | null
  /** 1 (mala) a 5 (muy buena). */
  digestion: number | null
  notes: string
  updatedAt: Timestamp
}

export type LogFields = Omit<NutritionLogDoc, 'updatedAt'>

export const LOG_LIMITS = { notes: 300, maxWater: 10, days: 60 }

export const ADHERENCE_OPTIONS: [number, string][] = [
  [0, 'Nada'],
  [25, 'Poco'],
  [50, 'A medias'],
  [75, 'Casi todo'],
  [100, 'Todo'],
]

/** Escalas de 1 a 5 con el texto de cada punto. */
export const SCALES = {
  hunger: { title: 'Hambre', labels: ['Nada', 'Poca', 'Normal', 'Bastante', 'Mucha'] },
  satiety: { title: 'Saciedad', labels: ['Nada', 'Poca', 'Normal', 'Bastante', 'Mucha'] },
  digestion: { title: 'Digestión', labels: ['Mala', 'Regular', 'Normal', 'Buena', 'Muy buena'] },
} as const

export type ScaleKey = keyof typeof SCALES

export function emptyLog(date: string): LogFields {
  return { date, adherence: null, waterLiters: null, hunger: null, satiety: null, digestion: null, notes: '' }
}

export function isEmptyLog(l: LogFields): boolean {
  return l.adherence == null && l.waterLiters == null && l.hunger == null && l.satiety == null && l.digestion == null && !l.notes.trim()
}

/** Litros con un cuarto de litro de precisión, entre 0 y 10. */
export function roundWater(l: number): number {
  return Math.min(LOG_LIMITS.maxWater, Math.max(0, Math.round(l * 4) / 4))
}

/** Guarda el día (si queda vacío, lo borra). */
export function saveLog(db: Firestore, uid: string, log: LogFields) {
  const ref = doc(db, 'nutritionLogs', uid, 'days', log.date)
  if (isEmptyLog(log)) return deleteDoc(ref)
  return setDoc(ref, {
    date: log.date,
    adherence: log.adherence,
    waterLiters: log.waterLiters == null ? null : roundWater(log.waterLiters),
    hunger: log.hunger,
    satiety: log.satiety,
    digestion: log.digestion,
    notes: log.notes.trim().slice(0, LOG_LIMITS.notes),
    updatedAt: serverTimestamp(),
  })
}

/** Borra todos los días registrados (al borrar los datos de nutrición). */
export async function deleteAllLogs(db: Firestore, uid: string) {
  const snap = await getDocs(collection(db, 'nutritionLogs', uid, 'days'))
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = writeBatch(db)
    for (const d of snap.docs.slice(i, i + 400)) batch.delete(d.ref)
    await batch.commit()
  }
}

/** AAAA-MM-DD de hace n días (0 = hoy), en la hora local. */
export function daysAgo(n: number, from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() - n)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

type NumKey = 'adherence' | 'waterLiters' | ScaleKey

/** Media de un dato en los días que lo tienen; null si no hay ninguno. */
export function average(logs: LogFields[], key: NumKey): number | null {
  const v = logs.map((l) => l[key]).filter((x): x is number => typeof x === 'number')
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

/** Los últimos n días, del más antiguo al de hoy, con su registro si lo hay. */
export function lastDays(logs: LogFields[], n: number, today = new Date()): { date: string; log: LogFields | null }[] {
  const byDate = new Map(logs.map((l) => [l.date, l]))
  return Array.from({ length: n }, (_, i) => {
    const date = daysAgo(n - 1 - i, today)
    return { date, log: byDate.get(date) ?? null }
  })
}

/** Media de los últimos 7 días frente a los 7 anteriores, para decir si sube o baja. */
export function weekTrend(logs: LogFields[], key: NumKey, today = new Date()): { now: number | null; before: number | null } {
  const last = lastDays(logs, 14, today)
  const pick = (from: number, to: number) => last.slice(from, to).flatMap((d) => (d.log ? [d.log] : []))
  return { now: average(pick(7, 14), key), before: average(pick(0, 7), key) }
}
