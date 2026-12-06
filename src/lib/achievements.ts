import { TEST_BY_KEY, isImprovement } from './performance'
import { consistency, exerciseHistory, perfSeries, sessionVolume, weeklyStats } from './progress'
import type { BodyMeasurementDoc, GoalDoc, PerformanceTestDoc, SessionDoc, WithId } from './types'

/**
 * LOGROS: medallas, rachas y récords calculados en el navegador con los datos reales que ya se leen en Mi Progreso.
 * No se guarda nada nuevo (ni colecciones ni reglas): si se borra un dato, el logro se recalcula.
 */

export type Tier = 'bronze' | 'silver' | 'gold'
export type AchievementGroup = 'constancia' | 'fuerza' | 'rendimiento' | 'cuerpo' | 'objetivos'

export interface Achievement {
  key: string
  group: AchievementGroup
  tier: Tier
  title: string
  /** Qué hay que hacer, en una frase. */
  how: string
  /** Valor actual y meta, para la barra de progreso. */
  value: number
  target: number
  unlocked: boolean
  /** Fecha (AAAA-MM-DD) en que se consiguió, si se puede saber. */
  date: string | null
}

export interface PersonalRecord {
  name: string
  /** «100 kg × 5» */
  best: string
  e1rm: number
  date: string
  /** Récord conseguido en los últimos 30 días. */
  recent: boolean
}

export interface AchievementsData {
  sessions: WithId<SessionDoc>[]
  measurements: WithId<BodyMeasurementDoc>[]
  tests: WithId<PerformanceTestDoc>[]
  goals: WithId<GoalDoc>[]
}

export const GROUPS: { key: AchievementGroup; label: string }[] = [
  { key: 'constancia', label: 'Constancia' },
  { key: 'fuerza', label: 'Fuerza' },
  { key: 'rendimiento', label: 'Rendimiento' },
  { key: 'cuerpo', label: 'Seguimiento físico' },
  { key: 'objetivos', label: 'Objetivos' },
]

const pad = (n: number) => String(n).padStart(2, '0')
const isoOf = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const ms = (s: Pick<SessionDoc, 'startedAt'>) => s.startedAt?.toMillis?.() ?? 0

/** Escalera bronce, plata y oro de un mismo contador. `dates[i]` = fecha en que se llegó a i + 1. */
function ladder(
  key: string,
  group: AchievementGroup,
  value: number,
  steps: [number, number, number],
  title: (n: number) => string,
  how: (n: number) => string,
  dateAt: (n: number) => string | null = () => null,
): Achievement[] {
  const tiers: Tier[] = ['bronze', 'silver', 'gold']
  return steps.map((target, i) => ({
    key: `${key}-${target}`,
    group,
    tier: tiers[i],
    title: title(target),
    how: how(target),
    value: Math.min(value, target),
    target,
    unlocked: value >= target,
    date: value >= target ? dateAt(target) : null,
  }))
}

/** Racha más larga de semanas seguidas (lunes a domingo) con al menos un entreno, en todo el historial. */
export function bestWeekStreak(sessions: Pick<SessionDoc, 'status' | 'startedAt' | 'exercises' | 'wellness'>[], now = new Date()): number {
  const done = sessions.filter((s) => s.status === 'completed' && ms(s) > 0)
  if (!done.length) return 0
  const first = Math.min(...done.map(ms))
  const weeks = Math.min(520, Math.ceil((now.getTime() - first) / (7 * 86400000)) + 2)
  let best = 0
  let run = 0
  for (const w of weeklyStats(done, weeks, now)) {
    run = w.sessions > 0 ? run + 1 : 0
    best = Math.max(best, run)
  }
  return best
}

/** Récords personales de fuerza: mejor 1RM estimado de cada ejercicio con al menos dos días registrados. */
export function personalRecords(sessions: WithId<SessionDoc>[], now = new Date()): PersonalRecord[] {
  const monthAgo = isoOf(now.getTime() - 30 * 86400000)
  return exerciseHistory(sessions)
    .filter((h) => h.points.length >= 2)
    .map((h) => {
      const best = h.points.reduce((a, p) => (p.e1rm > a.e1rm ? p : a))
      const firstBest = h.points.findIndex((p) => p === best)
      // Récord «nuevo» solo si supera a lo anterior (no la primera vez que se hace).
      const beat = firstBest > 0 && h.points.slice(0, firstBest).every((p) => p.e1rm < best.e1rm)
      return { name: h.name, best: best.best, e1rm: best.e1rm, date: best.date, recent: beat && best.date >= monthAgo }
    })
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function computeAchievements(d: AchievementsData, now = new Date()): { list: Achievement[]; streak: number; bestStreak: number; records: PersonalRecord[] } {
  const done = d.sessions.filter((s) => s.status === 'completed' && ms(s) > 0).sort((a, b) => ms(a) - ms(b))
  const nthDate = (list: { date: string }[]) => (n: number) => list[n - 1]?.date ?? null
  const sessionDates = done.map((s) => ({ date: isoOf(ms(s)) }))
  const streak = consistency(done, now).streak
  const bestStreak = bestWeekStreak(done, now)

  // Volumen acumulado (kg × reps): fecha en que se cruzó cada meta
  let acc = 0
  const volumeAt: { total: number; date: string }[] = done.map((s) => ({ total: (acc += sessionVolume(s)), date: isoOf(ms(s)) }))
  const volumeDate = (t: number) => volumeAt.find((v) => v.total >= t)?.date ?? null

  // Récords batidos: días en que un ejercicio supera su mejor marca anterior
  const beaten: { date: string }[] = []
  for (const h of exerciseHistory(done)) {
    let best = 0
    h.points.forEach((p, i) => {
      if (i > 0 && p.e1rm > best) beaten.push({ date: p.date })
      best = Math.max(best, p.e1rm)
    })
  }
  beaten.sort((a, b) => a.date.localeCompare(b.date))

  // Mejoras en pruebas de rendimiento: cada resultado que mejora al anterior de esa prueba
  const improvements: { date: string }[] = []
  const hasLabel = (t: string) => !!TEST_BY_KEY.get(t)?.label
  for (const s of perfSeries(d.tests, hasLabel)) {
    const test = TEST_BY_KEY.get(s.test)
    if (!test) continue
    s.results.forEach((r, i) => {
      if (i > 0 && isImprovement(test, s.results[i - 1].value, r.value)) improvements.push({ date: r.date })
    })
  }
  improvements.sort((a, b) => a.date.localeCompare(b.date))
  const testDays = [...new Set(d.tests.map((t) => t.date))].sort().map((date) => ({ date }))

  const measureDays = [...new Set(d.measurements.map((m) => m.date))].sort().map((date) => ({ date }))
  const goalsDone = d.goals
    .filter((g) => g.status === 'completed')
    .map((g) => ({ date: g.completedAt?.toMillis ? isoOf(g.completedAt.toMillis()) : '' }))
    .sort((a, b) => a.date.localeCompare(b.date))

  const k = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('es-ES')} t` : `${n} kg`)
  const list: Achievement[] = [
    ...ladder('sesiones', 'constancia', done.length, [10, 50, 100], (n) => `${n} entrenamientos`, (n) => `Termina ${n} entrenamientos.`, nthDate(sessionDates)),
    ...ladder('racha', 'constancia', bestStreak, [4, 12, 26], (n) => `${n} semanas seguidas`, (n) => `Entrena al menos una vez por semana durante ${n} semanas seguidas.`),
    ...ladder('volumen', 'fuerza', Math.round(acc), [10000, 100000, 500000], (n) => `${k(n)} levantados`, (n) => `Suma ${k(n)} entre todas tus series (kg × repeticiones).`, volumeDate),
    ...ladder('records', 'fuerza', beaten.length, [1, 10, 25], (n) => (n === 1 ? 'Primer récord' : `${n} récords`), (n) => `Supera tu mejor marca estimada en un ejercicio ${n === 1 ? 'una vez' : `${n} veces`}.`, nthDate(beaten)),
    ...ladder('pruebas', 'rendimiento', testDays.length, [1, 5, 12], (n) => (n === 1 ? 'Primera evaluación' : `${n} evaluaciones`), (n) => `Registra pruebas de rendimiento ${n === 1 ? 'un día' : `en ${n} días distintos`}.`, nthDate(testDays)),
    ...ladder('mejoras', 'rendimiento', improvements.length, [1, 5, 15], (n) => (n === 1 ? 'Primera mejora' : `${n} mejoras`), (n) => `Mejora tu resultado anterior en una prueba ${n === 1 ? 'una vez' : `${n} veces`}.`, nthDate(improvements)),
    ...ladder('medidas', 'cuerpo', measureDays.length, [1, 6, 12], (n) => (n === 1 ? 'Primera medición' : `${n} mediciones`), (n) => `Registra tus medidas ${n === 1 ? 'una vez' : `en ${n} días distintos`}.`, nthDate(measureDays)),
    ...ladder('objetivos', 'objetivos', goalsDone.length, [1, 3, 10], (n) => (n === 1 ? 'Primer objetivo' : `${n} objetivos`), (n) => `Consigue ${n === 1 ? 'un objetivo' : `${n} objetivos`}.`, (n) => goalsDone[n - 1]?.date || null),
  ]
  return { list, streak, bestStreak, records: personalRecords(done, now) }
}

/** Siguiente logro por conseguir más cercano (el de mayor porcentaje), para animar en «Hoy». */
export function nextAchievement(list: Achievement[]): Achievement | null {
  return list.filter((a) => !a.unlocked).sort((a, b) => b.value / b.target - a.value / a.target)[0] ?? null
}
