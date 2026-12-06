import { collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc, type Firestore } from 'firebase/firestore'
import type { ClientExerciseDoc, SessionDoc, SessionExercise, SetLog, Wellness, WithId } from './types'

export function emptySet(): SetLog {
  return { weightKg: null, reps: null, rpe: null, notes: '', done: false }
}

/** Número de series planificadas ("4", "3-4" → 4). Si no se indicó, 3. */
export function plannedSetCount(sets: string): number {
  const nums = sets.match(/\d+/g)?.map(Number) ?? []
  const n = nums.length ? Math.max(...nums) : 3
  return Math.min(Math.max(n, 1), 10)
}

/** Descanso planificado en segundos ("90 s", "2 min", "1:30", "90") o null. */
export function parseRestSeconds(rest: string): number | null {
  const t = rest.trim().toLowerCase().replace(',', '.')
  if (!t) return null
  const mmss = /^(\d+):(\d{1,2})$/.exec(t)
  if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2])
  const num = /(\d+(?:\.\d+)?)/.exec(t)
  if (!num) return null
  const v = Number(num[1])
  const secs = /m/.test(t) && !/ms/.test(t) ? v * 60 : v
  return secs > 0 && secs <= 900 ? Math.round(secs) : null
}

export function buildSessionExercises(exercises: WithId<ClientExerciseDoc>[]): SessionExercise[] {
  return exercises.map((e) => ({
    exerciseId: e.id,
    name: e.name,
    videoUrl: e.videoUrl,
    planned: { sets: e.sets, reps: e.reps, rest: e.rest, notes: e.notes },
    notes: '',
    sets: Array.from({ length: plannedSetCount(e.sets) }, emptySet),
  }))
}

/**
 * Crea la sesión y devuelve su id al momento, sin esperar al servidor:
 * así se puede empezar a entrenar aunque no haya conexión (se sube al volver).
 */
export function startSession(
  db: Firestore,
  params: { clientId: string; trainerId: string; exercises: WithId<ClientExerciseDoc>[] | SessionExercise[]; title?: string },
  onError: (err: unknown) => void,
): string {
  const ref = doc(collection(db, 'sessions'))
  const exercises =
    params.exercises.length && 'planned' in params.exercises[0]
      ? (params.exercises as SessionExercise[])
      : buildSessionExercises(params.exercises as WithId<ClientExerciseDoc>[])
  setDoc(ref, {
    trainerId: params.trainerId,
    clientId: params.clientId,
    status: 'in_progress',
    exercises,
    notes: '',
    ...(params.title ? { title: params.title.slice(0, 120) } : {}),
    startedAt: serverTimestamp(),
    finishedAt: null,
    updatedAt: serverTimestamp(),
  }).catch(onError)
  return ref.id
}

export type SessionProgress = Pick<SessionDoc, 'exercises' | 'notes'> & { wellness?: Wellness | null }

export const EMPTY_WELLNESS: Wellness = { energy: null, sleep: null, soreness: null, stress: null }

/** Las sensaciones solo se guardan si el cliente ha marcado alguna. */
function progressFields(data: SessionProgress) {
  const w = data.wellness
  const hasWellness = w && Object.values(w).some((v) => v != null)
  return { exercises: data.exercises, notes: data.notes, ...(hasWellness ? { wellness: w } : {}) }
}

/** Guarda el progreso. No se espera al servidor: sin conexión se queda en el móvil y se sube después. */
export function saveSessionProgress(
  db: Firestore,
  id: string,
  data: SessionProgress,
  onError: (err: unknown) => void,
) {
  updateDoc(doc(db, 'sessions', id), { ...progressFields(data), updatedAt: serverTimestamp() }).catch(onError)
}

export function finishSession(db: Firestore, id: string, data: SessionProgress & { sessionRpe?: number | null }, onError: (err: unknown) => void) {
  updateDoc(doc(db, 'sessions', id), {
    ...progressFields(data),
    ...(data.sessionRpe ? { sessionRpe: data.sessionRpe } : {}),
    status: 'completed',
    finishedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }).catch(onError)
}

/**
 * Corrige un entrenamiento ya terminado (un peso mal escrito, una serie que no se hizo…).
 * Lo puede hacer el entrenador siempre y el cliente durante 7 días (el independiente, siempre). Queda marcado con la fecha.
 */
export function correctSession(db: Firestore, id: string, data: SessionProgress & { sessionRpe?: number | null }) {
  return updateDoc(doc(db, 'sessions', id), {
    ...progressFields(data),
    ...(data.sessionRpe ? { sessionRpe: data.sessionRpe } : {}),
    updatedAt: serverTimestamp(),
    editedAt: serverTimestamp(),
  })
}

/** Borra un entrenamiento terminado (por ejemplo, uno registrado por error). */
export function deleteSession(db: Firestore, id: string) {
  return deleteDoc(doc(db, 'sessions', id))
}

/** ¿Puede esta persona corregir o borrar este entrenamiento terminado? Mismo criterio que las reglas de Firestore. */
export function canCorrectSession(
  s: Pick<SessionDoc, 'status' | 'clientId' | 'trainerId' | 'finishedAt'>,
  uid: string,
  isTrainer: boolean,
  now = Date.now(),
): boolean {
  if (s.status !== 'completed') return false
  if (isTrainer && s.trainerId === uid) return true
  if (s.clientId !== uid) return false
  if (s.trainerId === uid) return true
  const end = s.finishedAt?.toMillis?.()
  return end != null && now - end < 7 * 24 * 60 * 60 * 1000
}

export function discardSession(db: Firestore, id: string, onError: (err: unknown) => void) {
  deleteDoc(doc(db, 'sessions', id)).catch(onError)
}

/** Resumen de una sesión: series hechas y volumen (kg × reps de las series hechas). */
export function sessionSummary(s: Pick<SessionDoc, 'exercises'>) {
  let doneSets = 0
  let totalSets = 0
  let volume = 0
  for (const e of s.exercises) {
    for (const set of e.sets) {
      totalSets++
      if (set.done) {
        doneSets++
        if (set.weightKg && set.reps) volume += set.weightKg * set.reps
      }
    }
  }
  return { doneSets, totalSets, volume: Math.round(volume) }
}
