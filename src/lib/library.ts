import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc, writeBatch, type Firestore } from 'firebase/firestore'
import type { ClientExerciseDoc, WithId } from './types'

/** Opciones de clasificación. Las claves se guardan en Firestore; las etiquetas se muestran. Deben coincidir con las reglas. */
export const MUSCLE_GROUPS = {
  chest: 'Pectoral',
  back: 'Espalda',
  shoulders: 'Hombro',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearms: 'Antebrazo',
  quads: 'Cuádriceps',
  hamstrings: 'Isquiotibiales',
  glutes: 'Glúteo',
  adductors: 'Aductores',
  calves: 'Gemelos',
  core: 'Core',
  fullbody: 'Cuerpo completo',
} as const

export const REGIONS = {
  upper: 'Tren superior',
  lower: 'Tren inferior',
  core: 'Core',
  full: 'Cuerpo completo',
  mobility: 'Movilidad',
} as const

export const PATTERNS = {
  '': 'Sin indicar',
  squat: 'Sentadilla',
  hinge: 'Bisagra de cadera',
  lunge: 'Zancada / unilateral',
  hpush: 'Empuje horizontal',
  vpush: 'Empuje vertical',
  hpull: 'Tracción horizontal',
  vpull: 'Tracción vertical',
  carry: 'Transporte',
  antiMovement: 'Antimovimiento (core)',
  rotation: 'Rotación',
  jump: 'Salto',
  sprint: 'Carrera / sprint',
  other: 'Otro',
} as const

/** Objetivos o cualidades: un ejercicio puede tener varios. */
export const GOALS = {
  strength: 'Fuerza',
  hypertrophy: 'Hipertrofia',
  power: 'Potencia',
  plyometrics: 'Pliometría',
  isometric: 'Isométrico',
  mobility: 'Movilidad',
  prevention: 'Prevención de lesiones',
  conditioning: 'Acondicionamiento',
} as const

export const DIFFICULTY = { '': 'Sin indicar', beginner: 'Básico', intermediate: 'Intermedio', advanced: 'Avanzado' } as const

export type MuscleGroup = keyof typeof MUSCLE_GROUPS
export type Region = keyof typeof REGIONS
export type Pattern = keyof typeof PATTERNS
export type Goal = keyof typeof GOALS
export type Difficulty = keyof typeof DIFFICULTY

/** exerciseLibrary/{id}: biblioteca propia de cada entrenador. */
export interface LibraryExerciseInput {
  name: string
  videoUrl: string
  muscleGroups: MuscleGroup[]
  region: Region
  pattern: Pattern
  equipment: string
  goals: Goal[]
  difficulty: Difficulty
  description: string
  cues: string
  commonErrors: string
}

export interface LibraryExerciseDoc extends LibraryExerciseInput {
  trainerId: string
  createdAt: import('firebase/firestore').Timestamp
  updatedAt: import('firebase/firestore').Timestamp
}

export const EMPTY_LIBRARY_EXERCISE: LibraryExerciseInput = {
  name: '',
  videoUrl: '',
  muscleGroups: [],
  region: 'full',
  pattern: '',
  equipment: '',
  goals: [],
  difficulty: '',
  description: '',
  cues: '',
  commonErrors: '',
}

function clean(input: LibraryExerciseInput) {
  return {
    name: input.name.trim(),
    videoUrl: input.videoUrl.trim(),
    muscleGroups: [...new Set(input.muscleGroups)],
    region: input.region,
    pattern: input.pattern,
    equipment: input.equipment.trim(),
    goals: [...new Set(input.goals)],
    difficulty: input.difficulty,
    description: input.description.trim(),
    cues: input.cues.trim(),
    commonErrors: input.commonErrors.trim(),
  }
}

export async function addLibraryExercise(db: Firestore, trainerId: string, input: LibraryExerciseInput): Promise<string> {
  const ref = await addDoc(collection(db, 'exerciseLibrary'), {
    ...clean(input),
    trainerId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return ref.id
}

export function updateLibraryExercise(db: Firestore, id: string, input: LibraryExerciseInput) {
  return updateDoc(doc(db, 'exerciseLibrary', id), { ...clean(input), updatedAt: serverTimestamp() })
}

export function removeLibraryExercise(db: Firestore, id: string) {
  return deleteDoc(doc(db, 'exerciseLibrary', id))
}

/** Quita tildes y mayúsculas para comparar nombres y buscar. */
export function normalizeName(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

export interface LibraryFilter {
  search: string
  region: Region | ''
  muscle: MuscleGroup | ''
  goal: Goal | ''
}

export function filterLibrary<T extends LibraryExerciseInput>(list: T[], f: LibraryFilter): T[] {
  const needle = normalizeName(f.search)
  return list.filter(
    (e) =>
      (!f.region || e.region === f.region) &&
      (!f.muscle || e.muscleGroups.includes(f.muscle)) &&
      (!f.goal || e.goals.includes(f.goal)) &&
      (!needle || normalizeName(`${e.name} ${e.equipment}`).includes(needle)),
  )
}

/**
 * Ejercicios que el entrenador ya usa con sus clientes y aún no están en la biblioteca (por nombre).
 * Sirve para pasar a la biblioteca lo que ya tenía, sin perder nada.
 */
export function missingFromLibrary(clientExercises: WithId<ClientExerciseDoc>[], library: { name: string }[]) {
  const have = new Set(library.map((e) => normalizeName(e.name)))
  const seen = new Map<string, WithId<ClientExerciseDoc>>()
  for (const e of clientExercises) {
    const key = normalizeName(e.name)
    if (!have.has(key) && !seen.has(key)) seen.set(key, e)
  }
  return [...seen.values()]
}

/** Añade de una vez a la biblioteca los ejercicios que ya usaba (como máximo 400 por operación). */
export async function importToLibrary(db: Firestore, trainerId: string, exercises: WithId<ClientExerciseDoc>[]) {
  const batch = writeBatch(db)
  for (const e of exercises.slice(0, 400)) {
    batch.set(doc(collection(db, 'exerciseLibrary')), {
      ...clean({ ...EMPTY_LIBRARY_EXERCISE, name: e.name, videoUrl: e.videoUrl, cues: e.notes }),
      trainerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  }
  await batch.commit()
}
