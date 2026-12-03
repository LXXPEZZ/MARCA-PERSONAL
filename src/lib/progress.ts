import { computeResults, ageAt, type Sex } from './bodycomp'
import { startOfWeek } from './dashboard'
import { estimate1RM } from './performance'
import type { BodyMeasurementDoc, SessionDoc, Wellness } from './types'

/**
 * Seguimiento: todo se calcula en el navegador a partir de los entrenamientos y las medidas que ya se leen.
 * No hay colecciones nuevas ni lecturas extra.
 */

const DAY = 24 * 60 * 60 * 1000
type Session = Pick<SessionDoc, 'status' | 'startedAt' | 'exercises' | 'wellness'>

const time = (s: Session) => s.startedAt?.toMillis?.() ?? 0
const isoDate = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Series hechas con peso y repeticiones: lo que cuenta para volumen y fuerza. */
function doneSets(s: Session) {
  return s.exercises.flatMap((e) => e.sets.filter((x) => x.done).map((x) => ({ exercise: e.name, weight: x.weightKg ?? 0, reps: x.reps ?? 0 })))
}

/** Volumen = suma de kg × repeticiones de las series hechas. */
export function sessionVolume(s: Session): number {
  return doneSets(s).reduce((v, x) => v + (x.weight > 0 && x.reps > 0 ? x.weight * x.reps : 0), 0)
}

export interface WeekStats {
  start: Date
  sessions: number
  sets: number
  volume: number
}

/** Entrenamientos terminados por semana (lunes a domingo), de hace `weeks - 1` semanas a esta. */
export function weeklyStats(sessions: Session[], weeks = 12, now = new Date()): WeekStats[] {
  const done = sessions.filter((s) => s.status === 'completed')
  const thisWeek = startOfWeek(now).getTime()
  return Array.from({ length: weeks }, (_, i) => {
    const start = new Date(thisWeek - (weeks - 1 - i) * 7 * DAY)
    // Recalcula el lunes por si hay cambio de hora en medio.
    const from = startOfWeek(new Date(start.getTime() + DAY / 2)).getTime()
    const to = from + 7 * DAY
    const inWeek = done.filter((s) => time(s) >= from && time(s) < to)
    return {
      start: new Date(from),
      sessions: inWeek.length,
      sets: inWeek.reduce((n, s) => n + doneSets(s).length, 0),
      volume: inWeek.reduce((v, s) => v + sessionVolume(s), 0),
    }
  })
}

export interface Consistency {
  last4: number
  previous4: number
  perWeek: number
  /** Semanas seguidas (hasta esta, o la anterior si esta aún no ha entrenado) con al menos un entrenamiento. */
  streak: number
  volume4: number
  volumePrev4: number
}

export function consistency(sessions: Session[], now = new Date()): Consistency {
  const w = weeklyStats(sessions, 52, now)
  const sum = (list: WeekStats[], k: 'sessions' | 'volume') => list.reduce((n, x) => n + x[k], 0)
  const last4 = w.slice(-4)
  const prev4 = w.slice(-8, -4)
  let streak = 0
  let i = w.length - 1
  if (w[i].sessions === 0) i-- // la semana en curso aún puede llegar
  for (; i >= 0 && w[i].sessions > 0; i--) streak++
  return {
    last4: sum(last4, 'sessions'),
    previous4: sum(prev4, 'sessions'),
    perWeek: sum(last4, 'sessions') / 4,
    streak,
    volume4: sum(last4, 'volume'),
    volumePrev4: sum(prev4, 'volume'),
  }
}

export interface ExercisePoint {
  id: string
  date: string
  /** Mejor 1RM estimado del día (series de 1 a 12 repeticiones). */
  e1rm: number
  /** Serie con la que sale: «100 kg × 5». */
  best: string
  topWeight: number
  volume: number
}

export interface ExerciseHistory {
  key: string
  name: string
  points: ExercisePoint[]
}

const norm = (name: string) => name.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/**
 * Evolución de la fuerza por ejercicio, a partir de las series registradas.
 * Un punto por día; se agrupan los ejercicios con el mismo nombre (sin importar mayúsculas ni tildes).
 * Ordenados por cuántos días se han hecho (los más trabajados primero).
 */
export function exerciseHistory(sessions: (Session & { id: string })[]): ExerciseHistory[] {
  const map = new Map<string, { name: string; days: Map<string, ExercisePoint> }>()
  for (const s of sessions) {
    if (s.status !== 'completed') continue
    const date = isoDate(time(s))
    for (const e of s.exercises) {
      const sets = e.sets.filter((x) => x.done && (x.weightKg ?? 0) > 0 && (x.reps ?? 0) > 0)
      if (!sets.length) continue
      const key = norm(e.name)
      if (!key) continue
      const entry = map.get(key) ?? { name: e.name.trim(), days: new Map() }
      let bestE = 0
      let best = ''
      let top = 0
      let vol = 0
      for (const x of sets) {
        const w = x.weightKg!
        const r = x.reps!
        vol += w * r
        top = Math.max(top, w)
        if (r <= 12) {
          const e1 = estimate1RM(w, r)
          if (e1 > bestE) {
            bestE = e1
            best = `${w.toLocaleString('es-ES')} kg × ${r}`
          }
        }
      }
      const prev = entry.days.get(date)
      if (prev) {
        prev.volume += vol
        prev.topWeight = Math.max(prev.topWeight, top)
        if (bestE > prev.e1rm) {
          prev.e1rm = bestE
          prev.best = best
        }
      } else if (bestE > 0 || top > 0) {
        entry.days.set(date, { id: `${key}-${date}`, date, e1rm: bestE, best, topWeight: top, volume: vol })
      }
      map.set(key, entry)
    }
  }
  return [...map.entries()]
    .map(([key, v]) => ({ key, name: v.name, points: [...v.days.values()].filter((p) => p.e1rm > 0).sort((a, b) => a.date.localeCompare(b.date)) }))
    .filter((h) => h.points.length > 0)
    .sort((a, b) => b.points.length - a.points.length || a.name.localeCompare(b.name, 'es'))
}

export type BodyMetric = 'weight' | 'fat' | 'lean' | 'waist' | 'skinfolds'

export const BODY_METRICS: { key: BodyMetric; label: string; unit: string; decimals: number }[] = [
  { key: 'weight', label: 'Peso', unit: 'kg', decimals: 1 },
  { key: 'fat', label: '% de grasa', unit: '%', decimals: 1 },
  { key: 'lean', label: 'Masa magra', unit: 'kg', decimals: 1 },
  { key: 'waist', label: 'Cintura', unit: 'cm', decimals: 1 },
  { key: 'skinfolds', label: 'Suma de pliegues', unit: 'mm', decimals: 1 },
]

/** Una serie de medidas corporales en el tiempo (solo las tomas que tienen ese dato). */
export function bodySeries(list: (BodyMeasurementDoc & { id: string })[], metric: BodyMetric, sex: Sex | null, birthDate: string) {
  return [...list]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((m) => {
      const r = computeResults(m, sex, birthDate ? ageAt(birthDate, m.date) : null)
      const value =
        metric === 'weight' ? m.weightKg : metric === 'waist' ? m.waistCm : metric === 'fat' ? r.fatPercent : metric === 'lean' ? r.leanMassKg : r.sumSkinfolds
      return { id: m.id, date: m.date, value, label: m.notes }
    })
    .filter((p): p is { id: string; date: string; value: number; label: string } => p.value != null)
}

export const WELLNESS_KEYS: { key: keyof Wellness; label: string; goodIsHigh: boolean }[] = [
  { key: 'energy', label: 'Energía', goodIsHigh: true },
  { key: 'sleep', label: 'Sueño', goodIsHigh: true },
  { key: 'soreness', label: 'Agujetas', goodIsHigh: false },
  { key: 'stress', label: 'Estrés', goodIsHigh: false },
]

/** Media de cada sensación en los últimos 28 días y en los 28 anteriores (null si no hay datos). */
export function wellnessAverages(sessions: Session[], now = new Date()) {
  const end = now.getTime()
  const avg = (from: number, to: number, k: keyof Wellness) => {
    const vals = sessions
      .filter((s) => s.status === 'completed' && time(s) >= from && time(s) < to)
      .map((s) => s.wellness?.[k])
      .filter((v): v is number => typeof v === 'number')
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
  }
  return WELLNESS_KEYS.map((w) => ({ ...w, now: avg(end - 28 * DAY, end + DAY, w.key), before: avg(end - 56 * DAY, end - 28 * DAY, w.key) }))
}
