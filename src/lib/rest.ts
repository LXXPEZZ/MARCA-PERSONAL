import type { SessionExercise } from './types'
import { parseRestSeconds } from './sessions'

/** Descanso cuando la rutina no lo indica. */
export const DEFAULT_REST = 90
export const REST_PRESETS = [60, 90, 120, 180]
const KEY = 'alm.restSeconds'

/** Último descanso elegido a mano en este móvil (se usa cuando la rutina no marca descanso). */
export function rememberedRest(): number {
  try {
    const v = Number(localStorage.getItem(KEY))
    return Number.isFinite(v) && v >= 10 && v <= 900 ? Math.round(v) : DEFAULT_REST
  } catch {
    return DEFAULT_REST
  }
}

export function rememberRest(seconds: number) {
  try {
    if (seconds >= 10 && seconds <= 900) localStorage.setItem(KEY, String(Math.round(seconds)))
  } catch {
    /* modo privado: no pasa nada */
  }
}

/** Segundos de descanso tras una serie: lo que diga la rutina o, si no dice nada, el último usado. */
export function restFor(planned: string, fallback = DEFAULT_REST): { seconds: number; fromPlan: boolean } {
  const secs = parseRestSeconds(planned)
  return secs ? { seconds: secs, fromPlan: true } : { seconds: fallback, fromPlan: false }
}

const blockOf = (name: string) => /^([A-Z])\d{1,2}\.\s/.exec(name)?.[1]

/** En superseries y circuitos (A1, A2…) no se descansa entre ejercicios del mismo bloque, solo al acabar la vuelta. */
export function skipsRest(exercises: SessionExercise[], i: number): boolean {
  const here = blockOf(exercises[i]?.name ?? '')
  return !!here && i + 1 < exercises.length && blockOf(exercises[i + 1].name) === here
}

/**
 * Qué toca después de marcar la serie `s` del ejercicio `i`: la primera serie sin hacer
 * empezando por ese ejercicio (y luego los anteriores que quedaran a medias). null si ya está todo.
 */
export function nextPending(exercises: SessionExercise[], i: number, s: number): { exercise: number; set: number; label: string } | null {
  const order = [...exercises.keys()].slice(i).concat([...exercises.keys()].slice(0, i))
  for (const e of order) {
    const sets = exercises[e].sets
    for (let k = 0; k < sets.length; k++) {
      if (e === i && k === s) continue
      if (!sets[k].done) return { exercise: e, set: k, label: `${exercises[e].name} · serie ${k + 1} de ${sets.length}` }
    }
  }
  return null
}

export interface ActiveRest {
  sessionId: string
  /** Hora (ms) a la que acaba el descanso. */
  end: number
  total: number
  fromPlan: boolean
  next: string
}
const ACTIVE = 'alm.activeRest'

/** Guarda el descanso en marcha para que siga si se cierra o recarga la app a mitad. */
export function saveActiveRest(rest: ActiveRest | null) {
  try {
    if (rest) localStorage.setItem(ACTIVE, JSON.stringify(rest))
    else localStorage.removeItem(ACTIVE)
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}

/** Descanso guardado de esta sesión, si sigue en marcha (o acabó hace menos de 20 s). */
export function loadActiveRest(sessionId: string, now = Date.now()): ActiveRest | null {
  try {
    const r = JSON.parse(localStorage.getItem(ACTIVE) ?? 'null') as ActiveRest | null
    return r && r.sessionId === sessionId && typeof r.end === 'number' && r.end > now - 20000 ? r : null
  } catch {
    return null
  }
}
