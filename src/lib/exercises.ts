import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import type { ClientExerciseDoc, WithId } from './types'

export interface ExerciseInput {
  name: string
  sets: string
  reps: string
  rest: string
  notes: string
  videoUrl: string
}

export const EMPTY_EXERCISE: ExerciseInput = { name: '', sets: '', reps: '', rest: '', notes: '', videoUrl: '' }

export type VideoInfo = { provider: 'youtube' | 'vimeo'; id: string; embedUrl: string }

/**
 * Reconoce enlaces de YouTube y Vimeo. Devuelve null si el enlace no es de ninguno de los dos.
 * Debe coincidir con lo que aceptan las reglas de Firestore (solo https y esos dominios).
 */
export function parseVideoUrl(raw: string): VideoInfo | null {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:') return null
  const host = url.hostname.replace(/^(www|m)\./, '')

  let id: string | null = null
  if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0] || null
  else if (host === 'youtube.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v')
    else {
      const m = url.pathname.match(/^\/(shorts|embed|live)\/([^/?#]+)/)
      id = m?.[2] ?? null
    }
  }
  if (id && /^[\w-]{6,20}$/.test(id)) {
    return { provider: 'youtube', id, embedUrl: `https://www.youtube-nocookie.com/embed/${id}` }
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const parts = url.pathname.split('/').filter(Boolean)
    const idx = parts.findIndex((p) => /^\d{5,12}$/.test(p))
    if (idx >= 0) {
      const vid = parts[idx]
      // Los vídeos ocultos de Vimeo llevan un código extra (vimeo.com/123/abc o ?h=abc).
      const hash = url.searchParams.get('h') ?? (parts[idx + 1] && /^[0-9a-f]{6,}$/i.test(parts[idx + 1]) ? parts[idx + 1] : null)
      return {
        provider: 'vimeo',
        id: vid,
        embedUrl: `https://player.vimeo.com/video/${vid}${hash ? `?h=${hash}` : ''}`,
      }
    }
  }
  return null
}

function clean(input: ExerciseInput) {
  return {
    name: input.name.trim(),
    sets: input.sets.trim(),
    reps: input.reps.trim(),
    rest: input.rest.trim(),
    notes: input.notes.trim(),
    videoUrl: input.videoUrl.trim(),
  }
}

/** Añade un ejercicio al final de la lista del cliente. */
export async function addClientExercise(
  db: Firestore,
  trainerId: string,
  clientId: string,
  input: ExerciseInput,
  order: number,
): Promise<string> {
  const ref = await addDoc(collection(db, 'clientExercises'), {
    trainerId,
    clientId,
    ...clean(input),
    order,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return ref.id
}

export function updateClientExercise(db: Firestore, id: string, input: ExerciseInput) {
  return updateDoc(doc(db, 'clientExercises', id), { ...clean(input), updatedAt: serverTimestamp() })
}

export function removeClientExercise(db: Firestore, id: string) {
  return deleteDoc(doc(db, 'clientExercises', id))
}

/** Intercambia la posición de dos ejercicios de la lista. */
export async function swapOrder(db: Firestore, a: WithId<ClientExerciseDoc>, b: WithId<ClientExerciseDoc>) {
  const batch = writeBatch(db)
  batch.update(doc(db, 'clientExercises', a.id), { order: b.order, updatedAt: serverTimestamp() })
  batch.update(doc(db, 'clientExercises', b.id), { order: a.order, updatedAt: serverTimestamp() })
  await batch.commit()
}

export function nextOrder(list: Pick<ClientExerciseDoc, 'order'>[]): number {
  return list.reduce((max, e) => Math.max(max, e.order), 0) + 1
}

/** Nombres habituales que se sugieren al escribir. El entrenador puede escribir cualquier otro. */
export const EXERCISE_SUGGESTIONS = [
  'Sentadilla con barra',
  'Sentadilla goblet',
  'Prensa de piernas',
  'Zancada búlgara',
  'Peso muerto rumano',
  'Hip thrust',
  'Curl femoral',
  'Press banca',
  'Press inclinado con mancuernas',
  'Flexiones',
  'Dominadas',
  'Jalón al pecho',
  'Remo con barra',
  'Remo con mancuerna a una mano',
  'Press militar',
  'Elevaciones laterales',
  'Face pull',
  'Curl de bíceps',
  'Extensión de tríceps en polea',
  'Plancha frontal',
  'Pallof press',
  'Kettlebell swing',
  'Bicicleta estática',
  'Movilidad de cadera 90/90',
]
