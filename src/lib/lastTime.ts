import { estimate1RM } from './performance'
import { baseExerciseName, exerciseKey } from './progress'
import type { SessionDoc, SessionExercise } from './types'

/**
 * «LA ÚLTIMA VEZ» Y SUGERENCIA DE CARGA
 *
 * Para progresar hay que ir subiendo la carga poco a poco (sobrecarga progresiva). Para eso, al entrenar se muestra
 * lo que se hizo la última vez en ese ejercicio y una sugerencia sencilla y explicada (doble progresión):
 * - Si en todas las series se llegó al máximo de repeticiones del plan y, si se planificó con RIR, sobró al menos lo
 *   planificado → subir un escalón (2,5 kg; 1 kg si la carga es menor de 20 kg).
 * - Si no se llegó al mínimo de repeticiones o se fue más al fallo de lo planificado (RIR real < RIR plan − 1) → repetir la carga.
 * - En cualquier otro caso → repetir la carga e intentar sumar repeticiones.
 * Es una orientación: el entrenador manda, y la carga que mande el entrenador va por delante.
 */

type Sess = Pick<SessionDoc, 'status' | 'startedAt' | 'exercises'> & { id: string }

export interface LastSet {
  kg: number
  reps: number
  rir: number | null
  rpe: number | null
}

export interface LastTime {
  date: Date
  sets: LastSet[]
}

/** Últimas series hechas (con peso y repeticiones) de ese ejercicio, en el entreno terminado más reciente. */
export function lastTimeFor(sessions: Sess[], name: string, excludeId?: string): LastTime | null {
  // (Si el ejercicio es por tiempo o distancia, «reps» son segundos o metros: ver `unit` en lo planificado.)
  const key = exerciseKey(name)
  if (!key) return null
  const sorted = sessions
    .filter((s) => s.status === 'completed' && s.id !== excludeId)
    .sort((a, b) => (b.startedAt?.toMillis?.() ?? 0) - (a.startedAt?.toMillis?.() ?? 0))
  for (const s of sorted) {
    for (const e of s.exercises) {
      if (exerciseKey(e.name) !== key) continue
      const sets = e.sets
        .filter((x) => x.done && (x.reps ?? 0) > 0)
        .map((x) => ({ kg: x.weightKg ?? 0, reps: x.reps ?? 0, rir: x.rir ?? null, rpe: x.rpe ?? null }))
      if (sets.length) return { date: s.startedAt?.toDate?.() ?? new Date(0), sets }
    }
  }
  return null
}

/** Rango de repeticiones del plan: «5» → 5-5, «8-10» → 8-10, «AMRAP» → null. */
export function repRange(reps: string): { min: number; max: number } | null {
  const nums = reps.match(/\d+/g)?.map(Number).filter((n) => n > 0 && n <= 100) ?? []
  if (!nums.length) return null
  return { min: Math.min(...nums), max: Math.max(...nums) }
}

/** Primer número de un texto («2», «1-2» → 1). */
function firstNumber(text: string | undefined): number | null {
  const m = text?.match(/\d+(?:[.,]\d+)?/)
  return m ? Number(m[0].replace(',', '.')) : null
}

/** Kilos de la carga mandada («100 kg», «100kg», «2 × 20 kg» → 20). «70 %» o «RM» no son kilos → null. */
export function plannedKg(load: string | undefined): number | null {
  if (!load) return null
  const m = /(\d+(?:[.,]\d+)?)\s*kg/i.exec(load)
  if (!m) return null
  const kg = Number(m[1].replace(',', '.'))
  return kg > 0 && kg <= 1000 ? kg : null
}

export interface Suggestion {
  kg: number
  action: 'up' | 'same'
  /** Por qué, en una frase sencilla. */
  why: string
}

const fmt = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 })

export function suggestLoad(last: LastTime | null, planned: SessionExercise['planned']): Suggestion | null {
  if (!last) return null
  const weighted = last.sets.filter((s) => s.kg > 0)
  if (!weighted.length) return null
  const top = Math.max(...weighted.map((s) => s.kg))
  const work = weighted.filter((s) => s.kg === top)
  const range = repRange(planned.reps)
  const plannedRir = firstNumber(planned.rir)
  const step = top < 20 ? 1 : 2.5
  const minReps = Math.min(...work.map((s) => s.reps))
  const rirs = work.map((s) => s.rir).filter((x): x is number => x != null)
  const avgRir = rirs.length ? rirs.reduce((a, b) => a + b, 0) / rirs.length : null

  if (range && minReps < range.min) {
    return { kg: top, action: 'same', why: `La última vez no llegaste a ${range.min} repeticiones en todas las series: repite ${fmt(top)} kg.` }
  }
  if (plannedRir != null && avgRir != null && avgRir < plannedRir - 1) {
    return { kg: top, action: 'same', why: `La última vez fuiste más cerca del fallo de lo previsto (RIR ${fmt(avgRir)} frente a ${fmt(plannedRir)}): repite ${fmt(top)} kg.` }
  }
  const hitTop = range ? minReps >= range.max : false
  const easyEnough = plannedRir == null || avgRir == null || avgRir >= plannedRir
  if (hitTop && easyEnough) {
    return { kg: top + step, action: 'up', why: `La última vez completaste todas las series con ${fmt(top)} kg: prueba ${fmt(top + step)} kg.` }
  }
  return { kg: top, action: 'same', why: `Repite ${fmt(top)} kg e intenta sumar alguna repetición.` }
}

/** «100 × 5 · 100 × 5 · 97,5 × 4» (con RIR si lo hay). */
export function lastTimeText(last: LastTime, unit?: 's' | 'm'): string {
  const u = unit === 's' ? ' s' : unit === 'm' ? ' m' : ''
  return last.sets.map((s) => `${s.kg > 0 ? `${fmt(s.kg)} × ` : ''}${s.reps}${u}${s.rir != null ? ` (RIR ${s.rir})` : ''}`).join(' · ')
}

export interface NewRecord {
  name: string
  /** «105 kg × 5» */
  best: string
  e1rm: number
  /** Mejor 1RM estimado anterior en ese ejercicio. */
  previous: number
}

/**
 * Récords nuevos de este entreno: ejercicios en los que el 1RM estimado de la mejor serie (1 a 12 repeticiones)
 * supera al mejor de todos los entrenos anteriores. La primera vez que se hace un ejercicio no cuenta como récord.
 */
/** Mejor 1RM estimado de cada ejercicio (por su nombre real) en los entrenos terminados. */
export function bestE1rmByExercise(sessions: Sess[], excludeId?: string): Map<string, number> {
  const best = new Map<string, number>()
  for (const s of sessions) {
    if (s.status !== 'completed' || s.id === excludeId) continue
    for (const e of s.exercises) {
      const k = exerciseKey(e.name)
      for (const x of e.sets) {
        if (!x.done || !(x.weightKg && x.weightKg > 0) || !x.reps || x.reps > 12) continue
        best.set(k, Math.max(best.get(k) ?? 0, estimate1RM(x.weightKg, x.reps)))
      }
    }
  }
  return best
}

/** Si esta serie supera la mejor marca anterior (1RM estimado). Sin marca anterior no cuenta como récord. */
export function isRecordSet(set: { done: boolean; weightKg: number | null; reps: number | null }, previous: number | undefined): boolean {
  if (!previous || !set.done || !(set.weightKg && set.weightKg > 0) || !set.reps || set.reps > 12) return false
  return estimate1RM(set.weightKg, set.reps) > previous + 0.01
}

export function newRecords(exercises: SessionExercise[], sessions: Sess[], excludeId?: string): NewRecord[] {
  const best = bestE1rmByExercise(sessions, excludeId)
  const out: NewRecord[] = []
  for (const e of exercises) {
    const k = exerciseKey(e.name)
    const previous = best.get(k)
    if (!previous) continue
    let top: { e1rm: number; kg: number; reps: number } | null = null
    for (const x of e.sets) {
      if (!x.done || !(x.weightKg && x.weightKg > 0) || !x.reps || x.reps > 12) continue
      const v = estimate1RM(x.weightKg, x.reps)
      if (!top || v > top.e1rm) top = { e1rm: v, kg: x.weightKg, reps: x.reps }
    }
    if (top && top.e1rm > previous + 0.01) out.push({ name: baseExerciseName(e.name), best: `${fmt(top.kg)} kg × ${top.reps}`, e1rm: top.e1rm, previous })
  }
  return out
}
