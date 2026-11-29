import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import type { ExerciseDoc, MuscleGroup } from './types'

export const MUSCLE_GROUPS: { value: MuscleGroup; label: string }[] = [
  { value: 'chest', label: 'Pecho' },
  { value: 'back', label: 'Espalda' },
  { value: 'shoulders', label: 'Hombros' },
  { value: 'arms', label: 'Brazos' },
  { value: 'quads', label: 'Cuádriceps' },
  { value: 'posterior', label: 'Glúteo e isquios' },
  { value: 'core', label: 'Core' },
  { value: 'fullbody', label: 'Cuerpo completo' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'mobility', label: 'Movilidad' },
]

export function muscleGroupLabel(value: MuscleGroup): string {
  return MUSCLE_GROUPS.find((g) => g.value === value)?.label ?? value
}

export interface ExerciseInput {
  name: string
  muscleGroup: MuscleGroup
  equipment: string
  instructions: string
  videoUrl: string
}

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
    muscleGroup: input.muscleGroup,
    equipment: input.equipment.trim(),
    instructions: input.instructions.trim(),
    videoUrl: input.videoUrl.trim(),
  }
}

export async function createExercise(db: Firestore, trainerId: string, input: ExerciseInput): Promise<string> {
  const ref = await addDoc(collection(db, 'exercises'), {
    trainerId,
    ...clean(input),
    archived: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return ref.id
}

export function updateExercise(db: Firestore, exercise: ExerciseDoc & { id: string }, input: ExerciseInput) {
  return updateDoc(doc(db, 'exercises', exercise.id), { ...clean(input), updatedAt: serverTimestamp() })
}

export function setExerciseArchived(db: Firestore, id: string, archived: boolean) {
  return updateDoc(doc(db, 'exercises', id), { archived, updatedAt: serverTimestamp() })
}

/** Ejercicios básicos para no empezar con la biblioteca vacía. El entrenador puede editarlos o archivarlos. */
export const STARTER_EXERCISES: Omit<ExerciseInput, 'videoUrl'>[] = [
  { name: 'Sentadilla con barra', muscleGroup: 'quads', equipment: 'Barra y rack', instructions: 'Pies a la anchura de los hombros. Baja controlando hasta romper el paralelo si la movilidad lo permite y sube empujando el suelo.' },
  { name: 'Sentadilla goblet', muscleGroup: 'quads', equipment: 'Mancuerna o kettlebell', instructions: 'Sujeta el peso pegado al pecho, codos hacia abajo. Tronco erguido durante todo el recorrido.' },
  { name: 'Prensa de piernas', muscleGroup: 'quads', equipment: 'Máquina de prensa', instructions: 'Zona lumbar apoyada en el respaldo. No bloquees las rodillas arriba.' },
  { name: 'Zancada búlgara', muscleGroup: 'quads', equipment: 'Banco y mancuernas', instructions: 'Pie trasero apoyado en el banco. Baja en vertical y empuja con la pierna delantera.' },
  { name: 'Peso muerto rumano', muscleGroup: 'posterior', equipment: 'Barra o mancuernas', instructions: 'Rodillas ligeramente flexionadas. Lleva la cadera atrás con la espalda neutra hasta notar tensión en los isquios.' },
  { name: 'Hip thrust', muscleGroup: 'posterior', equipment: 'Barra y banco', instructions: 'Espalda alta en el banco. Sube la cadera apretando glúteo, sin arquear la zona lumbar.' },
  { name: 'Curl femoral', muscleGroup: 'posterior', equipment: 'Máquina', instructions: 'Movimiento controlado, sin despegar la cadera del apoyo.' },
  { name: 'Press banca', muscleGroup: 'chest', equipment: 'Barra y banco', instructions: 'Escápulas juntas y hacia abajo. Baja la barra a la parte baja del pecho y empuja.' },
  { name: 'Press inclinado con mancuernas', muscleGroup: 'chest', equipment: 'Mancuernas y banco inclinado', instructions: 'Banco a unos 30°. Codos a unos 45° del tronco.' },
  { name: 'Flexiones', muscleGroup: 'chest', equipment: 'Peso corporal', instructions: 'Cuerpo en línea recta de cabeza a talones. Pecho cerca del suelo en cada repetición.' },
  { name: 'Dominadas', muscleGroup: 'back', equipment: 'Barra de dominadas', instructions: 'Desde brazos estirados, sube hasta pasar la barbilla por encima de la barra. Usa banda si hace falta.' },
  { name: 'Jalón al pecho', muscleGroup: 'back', equipment: 'Polea alta', instructions: 'Pecho alto, lleva la barra a la parte alta del pecho tirando con los codos.' },
  { name: 'Remo con barra', muscleGroup: 'back', equipment: 'Barra', instructions: 'Tronco inclinado y espalda neutra. Lleva la barra hacia el ombligo.' },
  { name: 'Remo con mancuerna a una mano', muscleGroup: 'back', equipment: 'Mancuerna y banco', instructions: 'Apoya mano y rodilla en el banco. Tira con el codo hacia la cadera.' },
  { name: 'Press militar', muscleGroup: 'shoulders', equipment: 'Barra o mancuernas', instructions: 'De pie, glúteo y abdomen activos. Empuja por encima de la cabeza sin arquear la espalda.' },
  { name: 'Elevaciones laterales', muscleGroup: 'shoulders', equipment: 'Mancuernas', instructions: 'Sube hasta la altura de los hombros con los codos ligeramente flexionados.' },
  { name: 'Face pull', muscleGroup: 'shoulders', equipment: 'Polea con cuerda', instructions: 'Tira hacia la cara separando las manos y llevando los codos altos.' },
  { name: 'Curl de bíceps', muscleGroup: 'arms', equipment: 'Mancuernas o barra', instructions: 'Codos pegados al cuerpo. Sin balancear el tronco.' },
  { name: 'Extensión de tríceps en polea', muscleGroup: 'arms', equipment: 'Polea alta', instructions: 'Codos fijos junto al cuerpo. Extiende del todo abajo.' },
  { name: 'Plancha frontal', muscleGroup: 'core', equipment: 'Peso corporal', instructions: 'Antebrazos en el suelo, cuerpo recto. Aprieta glúteo y abdomen. Se mide en segundos.' },
  { name: 'Pallof press', muscleGroup: 'core', equipment: 'Polea o banda', instructions: 'De lado a la polea, empuja las manos al frente sin dejar que el tronco gire.' },
  { name: 'Kettlebell swing', muscleGroup: 'fullbody', equipment: 'Kettlebell', instructions: 'Movimiento de cadera, no de brazos. La kettlebell sube hasta la altura del pecho.' },
  { name: 'Bicicleta estática', muscleGroup: 'cardio', equipment: 'Bicicleta', instructions: 'Ritmo según lo indicado (tiempo o intensidad).' },
  { name: 'Movilidad de cadera 90/90', muscleGroup: 'mobility', equipment: 'Peso corporal', instructions: 'Sentado con ambas piernas a 90°. Cambia de lado de forma lenta y controlada.' },
]

/** Añade los ejercicios básicos que aún no estén en la biblioteca (por nombre). */
export async function addStarterExercises(db: Firestore, trainerId: string, existingNames: string[]): Promise<number> {
  const have = new Set(existingNames.map((n) => n.trim().toLowerCase()))
  const missing = STARTER_EXERCISES.filter((e) => !have.has(e.name.toLowerCase()))
  if (missing.length === 0) return 0
  const batch = writeBatch(db)
  for (const e of missing) {
    batch.set(doc(collection(db, 'exercises')), {
      trainerId,
      ...e,
      videoUrl: '',
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  }
  await batch.commit()
  return missing.length
}
