import { exerciseKey } from './progress'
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
export function lastTimeText(last: LastTime): string {
  return last.sets.map((s) => `${s.kg > 0 ? `${fmt(s.kg)} × ` : ''}${s.reps}${s.rir != null ? ` (RIR ${s.rir})` : ''}`).join(' · ')
}
