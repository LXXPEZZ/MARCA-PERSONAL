import { computeResults, ageAt, type Sex } from './bodycomp'
import { startOfWeek } from './dashboard'
import { estimate1RM } from './performance'
import type { BodyMeasurementDoc, SessionDoc, Wellness } from './types'

/**
 * Seguimiento: todo se calcula en el navegador a partir de los entrenamientos y las medidas que ya se leen.
 * No hay colecciones nuevas ni lecturas extra.
 */

const DAY = 24 * 60 * 60 * 1000
type Session = Pick<SessionDoc, 'status' | 'startedAt' | 'exercises' | 'wellness'> & { finishedAt?: SessionDoc['finishedAt'] }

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
 * Nombre del ejercicio sin la letra del bloque de la rutina: «A. Sentadilla» y «B2. Sentadilla» → «Sentadilla».
 * Así el mismo ejercicio suma en la misma gráfica aunque cambie de bloque o se haga fuera de una rutina.
 */
export function baseExerciseName(name: string): string {
  return name.trim().replace(/^[A-Z]\d{0,2}\.\s+/, '').trim()
}

/** Clave para agrupar un ejercicio: sin letra de bloque, sin mayúsculas ni tildes. */
export function exerciseKey(name: string): string {
  return norm(baseExerciseName(name))
}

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
      const key = exerciseKey(e.name)
      if (!key) continue
      const entry = map.get(key) ?? { name: baseExerciseName(e.name), days: new Map() }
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

export type BodyMetric =
  | 'weight'
  | 'fat'
  | 'lean'
  | 'skinfolds'
  | 'scaleFat'
  | 'muscle'
  | 'waist'
  | 'hip'
  | 'chest'
  | 'arm'
  | 'thigh'

export interface BodyMetricDef {
  key: BodyMetric
  label: string
  unit: string
  decimals: number
  group: 'weight' | 'composition' | 'perimeter'
  /** Para colorear el cambio: true si subir es bueno, false si bajar es bueno, null si depende del objetivo. */
  goodIsHigh: boolean | null
  /** Cómo se obtiene, para explicarlo en pantalla. */
  source: string
}

export const BODY_METRICS: BodyMetricDef[] = [
  { key: 'weight', label: 'Peso', unit: 'kg', decimals: 1, group: 'weight', goodIsHigh: null, source: 'Báscula' },
  { key: 'fat', label: '% de grasa (pliegues)', unit: '%', decimals: 1, group: 'composition', goodIsHigh: false, source: 'Calculado con los pliegues (Jackson-Pollock y Siri)' },
  { key: 'lean', label: 'Masa magra (pliegues)', unit: 'kg', decimals: 1, group: 'composition', goodIsHigh: true, source: 'Peso menos masa grasa calculada con los pliegues' },
  { key: 'scaleFat', label: '% de grasa (báscula)', unit: '%', decimals: 1, group: 'composition', goodIsHigh: false, source: 'Lo que marca la báscula de bioimpedancia' },
  { key: 'muscle', label: 'Masa muscular (báscula)', unit: 'kg', decimals: 1, group: 'composition', goodIsHigh: true, source: 'Lo que marca la báscula de bioimpedancia' },
  { key: 'skinfolds', label: 'Suma de pliegues', unit: 'mm', decimals: 1, group: 'composition', goodIsHigh: false, source: 'Suma de los pliegues medidos' },
  { key: 'waist', label: 'Cintura', unit: 'cm', decimals: 1, group: 'perimeter', goodIsHigh: null, source: 'Cinta métrica' },
  { key: 'hip', label: 'Cadera', unit: 'cm', decimals: 1, group: 'perimeter', goodIsHigh: null, source: 'Cinta métrica' },
  { key: 'chest', label: 'Pecho', unit: 'cm', decimals: 1, group: 'perimeter', goodIsHigh: null, source: 'Cinta métrica' },
  { key: 'arm', label: 'Brazo', unit: 'cm', decimals: 1, group: 'perimeter', goodIsHigh: null, source: 'Cinta métrica' },
  { key: 'thigh', label: 'Muslo', unit: 'cm', decimals: 1, group: 'perimeter', goodIsHigh: null, source: 'Cinta métrica' },
]
export const BODY_METRIC_BY_KEY = new Map(BODY_METRICS.map((m) => [m.key, m]))

/** Una serie de medidas corporales en el tiempo (solo las tomas que tienen ese dato). */
export function bodySeries(list: (BodyMeasurementDoc & { id: string })[], metric: BodyMetric, sex: Sex | null, birthDate: string) {
  return [...list]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((m) => {
      const r = computeResults(m, sex, birthDate ? ageAt(birthDate, m.date) : null)
      const byKey: Record<BodyMetric, number | null | undefined> = {
        weight: m.weightKg,
        fat: r.fatPercent,
        lean: r.leanMassKg,
        skinfolds: r.sumSkinfolds,
        scaleFat: m.scaleFatPercent,
        muscle: m.muscleMassKg,
        waist: m.waistCm,
        hip: m.hipCm,
        chest: m.chestCm,
        arm: m.armCm,
        thigh: m.thighCm,
      }
      return { id: m.id, date: m.date, value: byKey[metric] ?? null, label: m.notes }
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

// ---------- Periodos ----------

export type PeriodKey = '7d' | '30d' | '3m' | '6m' | '1y' | 'all'

export const PERIODS: { key: PeriodKey; label: string; days: number | null }[] = [
  { key: '7d', label: '7 días', days: 7 },
  { key: '30d', label: '30 días', days: 30 },
  { key: '3m', label: '3 meses', days: 91 },
  { key: '6m', label: '6 meses', days: 182 },
  { key: '1y', label: '1 año', days: 365 },
  { key: 'all', label: 'Todo', days: null },
]

/** Inicio (incluido) del periodo, a medianoche. null = todo el historial. */
export function periodStart(key: PeriodKey, now = new Date()): Date | null {
  const days = PERIODS.find((p) => p.key === key)?.days
  if (days == null) return null
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1)
}

/** Filtra por fecha AAAA-MM-DD dentro del periodo. */
export function inPeriod(date: string, key: PeriodKey, now = new Date()): boolean {
  const from = periodStart(key, now)
  return !from || date >= isoDate(from.getTime())
}

/** Entrenamientos terminados en el periodo y en el periodo anterior de la misma duración (null si es «todo»). */
export function sessionsInPeriod(sessions: Session[], key: PeriodKey, now = new Date()): { now: number; before: number | null } {
  const done = sessions.filter((s) => s.status === 'completed')
  const from = periodStart(key, now)
  const days = PERIODS.find((p) => p.key === key)?.days
  if (!from || !days) return { now: done.length, before: null }
  const prev = new Date(from.getFullYear(), from.getMonth(), from.getDate() - days).getTime()
  return {
    now: done.filter((s) => time(s) >= from.getTime()).length,
    before: done.filter((s) => time(s) >= prev && time(s) < from.getTime()).length,
  }
}

// ---------- Actividad ----------

/** Minutos entre empezar y terminar (máximo 6 h, por si se quedó abierta). */
export function sessionMinutes(s: Session): number {
  const end = s.finishedAt?.toMillis?.()
  if (!end) return 0
  const min = (end - time(s)) / 60000
  return min > 0 ? Math.min(min, 360) : 0
}

export interface ActivityBucket {
  start: Date
  sessions: number
  sets: number
  volume: number
  minutes: number
}

/**
 * Actividad agrupada por semana (lunes a domingo) o por mes natural, cubriendo el periodo.
 * Semanas: entre 4 y 53. Meses: entre 3 y 24. «Todo» empieza en el primer entrenamiento.
 */
export function activityBuckets(sessions: Session[], unit: 'week' | 'month', key: PeriodKey, now = new Date()): ActivityBucket[] {
  const done = sessions.filter((s) => s.status === 'completed')
  const first = done.reduce((m, s) => Math.min(m, time(s) || m), now.getTime())
  const from = periodStart(key, now)?.getTime() ?? first
  const starts: number[] = []
  if (unit === 'week') {
    const thisWeek = startOfWeek(now).getTime()
    const n = Math.min(53, Math.max(4, Math.ceil((thisWeek - startOfWeek(new Date(from)).getTime()) / (7 * DAY)) + 1))
    for (let i = n - 1; i >= 0; i--) starts.push(startOfWeek(new Date(thisWeek - i * 7 * DAY + DAY / 2)).getTime())
  } else {
    const f = new Date(from)
    const months = (now.getFullYear() - f.getFullYear()) * 12 + now.getMonth() - f.getMonth() + 1
    const n = Math.min(24, Math.max(3, months))
    for (let i = n - 1; i >= 0; i--) starts.push(new Date(now.getFullYear(), now.getMonth() - i, 1).getTime())
  }
  return starts.map((start, i) => {
    const end = i + 1 < starts.length ? starts[i + 1] : unit === 'week' ? start + 7 * DAY + DAY / 2 : new Date(new Date(start).getFullYear(), new Date(start).getMonth() + 1, 1).getTime()
    const list = done.filter((s) => time(s) >= start && time(s) < end)
    return {
      start: new Date(start),
      sessions: list.length,
      sets: list.reduce((n, s) => n + doneSets(s).length, 0),
      volume: list.reduce((v, s) => v + sessionVolume(s), 0),
      minutes: list.reduce((m, s) => m + sessionMinutes(s), 0),
    }
  })
}

export interface HeatDay {
  date: string
  count: number
  future: boolean
}

/**
 * Mapa de actividad: semanas completas (lunes a domingo) hasta la actual, una columna por semana.
 * Solo cuentan los entrenamientos terminados. Días de descanso: desde el primer entrenamiento.
 */
export function activityHeatmap(sessions: Session[], weeks: number, now = new Date()): { weeks: HeatDay[][]; trainedDays: number; restDays: number } {
  const counts = new Map<string, number>()
  for (const s of sessions) if (s.status === 'completed') counts.set(isoDate(time(s)), (counts.get(isoDate(time(s))) ?? 0) + 1)
  const today = isoDate(now.getTime())
  // Los días antes del primer entrenamiento no cuentan como descanso.
  const first = [...counts.keys()].sort()[0] ?? today
  const monday = startOfWeek(now)
  const out: HeatDay[][] = []
  let trained = 0
  let rest = 0
  for (let w = weeks - 1; w >= 0; w--) {
    const col: HeatDay[] = []
    for (let d = 0; d < 7; d++) {
      const day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - w * 7 + d)
      const date = isoDate(day.getTime())
      const future = date > today
      const count = counts.get(date) ?? 0
      if (!future && count) trained++
      else if (!future && date >= first) rest++
      col.push({ date, count, future })
    }
    out.push(col)
  }
  return { weeks: out, trainedDays: trained, restDays: rest }
}

// ---------- Rendimiento ----------

/** Una serie de resultados comparables: la misma prueba (y, si la prueba pide ejercicio, el mismo ejercicio). */
export interface PerfSeries<T extends PerfResult = PerfResult> {
  key: string
  test: string
  category: string
  /** Ejercicio o variante, si la prueba lo pide. */
  label: string
  results: T[]
}

export interface PerfResult {
  id: string
  test: string
  category: string
  date: string
  value: number
  label: string
  extra: Record<string, number>
  createdAt?: { toMillis?: () => number } | null
}

export function perfSeriesKey(r: Pick<PerfResult, 'test' | 'label'>, withLabel: boolean): string {
  return withLabel && r.label.trim() ? `${r.test}|${norm(r.label)}` : r.test
}

/** Agrupa los resultados en series. `hasLabel(test)` dice si la prueba distingue ejercicio (p. ej. 1RM). */
export function perfSeries<T extends PerfResult>(results: T[], hasLabel: (test: string) => boolean): PerfSeries<T>[] {
  const map = new Map<string, PerfSeries<T>>()
  for (const r of results) {
    const key = perfSeriesKey(r, hasLabel(r.test))
    const s = map.get(key) ?? { key, test: r.test, category: r.category, label: hasLabel(r.test) ? r.label.trim() : '', results: [] }
    s.results.push(r)
    map.set(key, s)
  }
  for (const s of map.values())
    s.results.sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0))
  return [...map.values()]
}

/** Fechas en que hay al menos una prueba registrada (cada una es una «evaluación»), de la más antigua a la más reciente. */
export function evaluationDates(results: Pick<PerfResult, 'date'>[]): string[] {
  return [...new Set(results.map((r) => r.date))].sort()
}

/** El resultado vigente en una fecha: el último registrado ese día o antes. */
export function valueAt<T extends PerfResult>(s: PerfSeries<T>, date: string): T | null {
  let found: T | null = null
  for (const r of s.results) if (r.date <= date) found = r
  return found
}

/**
 * PUNTUACIÓN DEL RADAR (0-100), explicada también en pantalla:
 * - Para cada prueba, se compara el resultado vigente en la fecha con la MEJOR MARCA PERSONAL de esa prueba (de todo el historial).
 *   · Si más es mejor (saltos, 1RM, Cooper…): puntuación = resultado / mejor marca × 100.
 *   · Si menos es mejor (sprints, agilidad, FC en reposo): puntuación = mejor marca / resultado × 100.
 * - La puntuación de cada capacidad es la media de sus pruebas. 100 = estás en tu mejor nivel en todas.
 * - No usa baremos de población: compara a la persona consigo misma.
 * - Las pruebas con algún valor ≤ 0 (p. ej. sit and reach negativo) no entran, porque la proporción no tendría sentido.
 * - Si una capacidad no tiene ninguna prueba registrada en esa fecha o antes, es null («Sin datos»).
 */
export function radarScores<T extends PerfResult>(
  series: PerfSeries<T>[],
  date: string,
  betterOf: (test: string) => 'higher' | 'lower',
  categories: readonly string[],
): Record<string, { score: number | null; tests: number }> {
  const out: Record<string, { score: number | null; tests: number }> = {}
  for (const c of categories) {
    const scores: number[] = []
    for (const s of series) {
      if (s.category !== c) continue
      if (s.results.some((r) => r.value <= 0)) continue
      const now = valueAt(s, date)
      if (!now) continue
      const higher = betterOf(s.test) === 'higher'
      const best = s.results.reduce((b, r) => (higher ? Math.max(b, r.value) : Math.min(b, r.value)), s.results[0].value)
      scores.push(Math.min(100, (higher ? now.value / best : best / now.value) * 100))
    }
    out[c] = { score: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null, tests: scores.length }
  }
  return out
}
