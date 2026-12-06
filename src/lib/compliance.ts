import { repRange } from './lastTime'
import { baseExerciseName } from './progress'
import type { SessionDoc } from './types'

/**
 * PLANIFICADO FRENTE A HECHO
 * Compara lo que mandó el entrenador con lo que registró el cliente, para ver de un vistazo si el plan encaja:
 * - Series hechas de las planificadas.
 * - Repeticiones por debajo del mínimo del plan.
 * - RIR real lejos del planificado: 2 o más por debajo («más al fallo de lo previsto») o por encima («le sobró»).
 */

export interface Deviation {
  exercise: string
  kind: 'missedSets' | 'lowReps' | 'harder' | 'easier'
  text: string
}

export interface Compliance {
  setsDone: number
  setsPlanned: number
  /** Series hechas / planificadas (0-1). */
  ratio: number
  deviations: Deviation[]
}

function firstNumber(text: string | undefined): number | null {
  const m = text?.match(/\d+(?:[.,]\d+)?/)
  return m ? Number(m[0].replace(',', '.')) : null
}

export function sessionCompliance(s: Pick<SessionDoc, 'exercises'>): Compliance {
  let setsDone = 0
  let setsPlanned = 0
  const deviations: Deviation[] = []
  for (const e of s.exercises) {
    const name = baseExerciseName(e.name)
    const done = e.sets.filter((x) => x.done)
    setsPlanned += e.sets.length
    setsDone += done.length
    if (done.length < e.sets.length) {
      deviations.push({ exercise: name, kind: 'missedSets', text: `${name}: ${done.length} de ${e.sets.length} series` })
    }
    const range = repRange(e.planned.reps)
    const low = range ? done.filter((x) => x.reps != null && x.reps < range.min) : []
    if (range && low.length) {
      deviations.push({ exercise: name, kind: 'lowReps', text: `${name}: ${low.length} ${low.length === 1 ? 'serie' : 'series'} por debajo de ${range.min} repeticiones` })
    }
    const plannedRir = firstNumber(e.planned.rir)
    const rirs = done.map((x) => x.rir).filter((x): x is number => x != null)
    if (plannedRir != null && rirs.length) {
      const avg = rirs.reduce((a, b) => a + b, 0) / rirs.length
      const r = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 })
      if (avg <= plannedRir - 2) deviations.push({ exercise: name, kind: 'harder', text: `${name}: más al fallo de lo previsto (RIR ${r(avg)} frente a ${r(plannedRir)})` })
      else if (avg >= plannedRir + 2) deviations.push({ exercise: name, kind: 'easier', text: `${name}: le sobró (RIR ${r(avg)} frente a ${r(plannedRir)}); se puede subir la carga` })
    }
  }
  return { setsDone, setsPlanned, ratio: setsPlanned ? setsDone / setsPlanned : 1, deviations }
}

/**
 * CARGA SEMANAL (método de Foster, RPE de la sesión)
 * Carga de un entreno = esfuerzo de la sesión (1-10) × minutos. Se suma por semana.
 * Ratio semana actual / media de las 3 anteriores: si pasa de 1,5 la carga ha subido de golpe, algo que conviene evitar,
 * sobre todo en semanas con partido. Es una guía para el entrenador, no un predictor de lesiones.
 */
export interface WeekLoad {
  /** Lunes de la semana (AAAA-MM-DD). */
  week: string
  load: number
  sessions: number
  /** Entrenos sin esfuerzo indicado (no suman carga). */
  missing: number
}

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
function monday(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

export function sessionLoad(s: Pick<SessionDoc, 'sessionRpe' | 'startedAt' | 'finishedAt'>): number | null {
  const start = s.startedAt?.toMillis?.()
  const end = s.finishedAt?.toMillis?.()
  if (!s.sessionRpe || !start || !end || end <= start) return null
  // Más de 4 horas suele ser un entreno que se dejó abierto: se limita para no inflar la carga.
  const minutes = Math.min(240, Math.round((end - start) / 60000))
  return s.sessionRpe * minutes
}

export function weeklyLoad(sessions: Pick<SessionDoc, 'status' | 'sessionRpe' | 'startedAt' | 'finishedAt'>[], weeks = 6, now = new Date()): WeekLoad[] {
  const first = monday(now)
  first.setDate(first.getDate() - 7 * (weeks - 1))
  const out: WeekLoad[] = Array.from({ length: weeks }, (_, i) => {
    const d = new Date(first)
    d.setDate(d.getDate() + 7 * i)
    return { week: iso(d), load: 0, sessions: 0, missing: 0 }
  })
  for (const s of sessions) {
    if (s.status !== 'completed') continue
    const t = s.startedAt?.toDate?.()
    if (!t) continue
    const w = out.find((x) => x.week === iso(monday(t)))
    if (!w) continue
    w.sessions++
    const l = sessionLoad(s)
    if (l == null) w.missing++
    else w.load += l
  }
  return out
}

/** Carga de esta semana frente a la media de las 3 anteriores (null si no hay datos para comparar). */
export function loadRatio(list: WeekLoad[]): number | null {
  if (list.length < 4) return null
  const current = list[list.length - 1].load
  const prev = list.slice(-4, -1).map((w) => w.load)
  const avg = prev.reduce((a, b) => a + b, 0) / prev.length
  if (!avg || !current) return null
  return current / avg
}
