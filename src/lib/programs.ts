import { collection, doc, getDocs, query, serverTimestamp, where, writeBatch, type Firestore, type Timestamp } from 'firebase/firestore'
import type { SessionExercise, WithId } from './types'

/**
 * programs/{id}: una rutina completa en un solo documento (semanas → días → bloques → ejercicios).
 * Un documento por rutina = una lectura para abrirla y una escritura al guardar, lo que cuida la cuota gratuita.
 * Si no tiene cliente (clientId vacío) es una plantilla.
 */

/** Tipos de bloque. Las claves se guardan; deben coincidir con las reglas. */
export const BLOCK_TYPES = {
  single: 'Ejercicio suelto',
  superset: 'Superserie',
  biseries: 'Biserie',
  triseries: 'Triserie',
  giant: 'Serie gigante',
  circuit: 'Circuito',
  emom: 'EMOM',
  amrap: 'AMRAP',
  warmup: 'Calentamiento',
  cooldown: 'Vuelta a la calma',
} as const
export type BlockType = keyof typeof BLOCK_TYPES

/** Métodos de entrenamiento que se pueden marcar en un ejercicio. */
export const METHODS = {
  '': 'Normal',
  dropset: 'Drop set',
  restpause: 'Rest-pause',
  cluster: 'Cluster',
  pyramid: 'Pirámide',
  wave: 'Ondulante',
  contrast: 'Contraste',
  isometric: 'Isometría',
  eccentric: 'Excéntrico',
  myoreps: 'Myo-reps',
} as const
export type Method = keyof typeof METHODS

export const PROGRAM_STATUS = { draft: 'Borrador', active: 'Activa', archived: 'Archivada' } as const
export type ProgramStatus = keyof typeof PROGRAM_STATUS

export interface ProgramExercise {
  id: string
  /** Ejercicio de la biblioteca del que sale (vacío si se escribió a mano). */
  libraryId: string
  name: string
  videoUrl: string
  method: Method
  /** Texto libre para que el entrenador lo escriba a su manera: "4", "8-10", "70 %", "2 min". */
  sets: string
  reps: string
  load: string
  rir: string
  rpe: string
  rest: string
  tempo: string
  duration: string
  distance: string
  speed: string
  notes: string
  cues: string
}

export interface ProgramBlock {
  id: string
  type: BlockType
  /** Vueltas del bloque (circuitos, superseries…). */
  rounds: string
  rest: string
  notes: string
  exercises: ProgramExercise[]
}

export interface ProgramDay {
  id: string
  name: string
  notes: string
  blocks: ProgramBlock[]
}

export interface ProgramWeek {
  id: string
  name: string
  notes: string
  days: ProgramDay[]
}

export interface ProgramInput {
  name: string
  goal: string
  notes: string
  /** uid del cliente, o vacío si es una plantilla. */
  clientId: string
  status: ProgramStatus
  /** AAAA-MM-DD: lunes de la semana 1. Vacío = sin fecha. */
  startDate: string
  weeks: ProgramWeek[]
}

export interface ProgramDoc extends ProgramInput {
  trainerId: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

/** programChanges/{id}: historial de cambios de una rutina (lo ve solo el entrenador). */
export interface ProgramChangeDoc {
  trainerId: string
  programId: string
  summary: string[]
  at: Timestamp
}

/** Límites que también comprueban las reglas. */
export const LIMITS = { weeks: 24, days: 7, blocks: 12, exercises: 10 }

export function newId(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function emptyExercise(partial: Partial<ProgramExercise> = {}): ProgramExercise {
  return {
    id: newId(),
    libraryId: '',
    name: '',
    videoUrl: '',
    method: '',
    sets: '',
    reps: '',
    load: '',
    rir: '',
    rpe: '',
    rest: '',
    tempo: '',
    duration: '',
    distance: '',
    speed: '',
    notes: '',
    cues: '',
    ...partial,
  }
}

export function emptyBlock(type: BlockType = 'single'): ProgramBlock {
  return { id: newId(), type, rounds: '', rest: '', notes: '', exercises: [] }
}

export function emptyDay(n: number): ProgramDay {
  return { id: newId(), name: `Día ${n}`, notes: '', blocks: [] }
}

export function emptyWeek(n: number): ProgramWeek {
  return { id: newId(), name: `Semana ${n}`, notes: '', days: [emptyDay(1)] }
}

export function emptyProgram(clientId = ''): ProgramInput {
  return { name: '', goal: '', notes: '', clientId, status: 'draft', startDate: '', weeks: [emptyWeek(1)] }
}

/** Copia con ids nuevos (para duplicar semanas, días o bloques sin que compartan identidad). */
export function cloneWeek(w: ProgramWeek, name: string): ProgramWeek {
  return { ...w, id: newId(), name, days: w.days.map((d) => cloneDay(d, d.name)) }
}
export function cloneDay(d: ProgramDay, name: string): ProgramDay {
  return { ...d, id: newId(), name, blocks: d.blocks.map(cloneBlock) }
}
export function cloneBlock(b: ProgramBlock): ProgramBlock {
  return { ...b, id: newId(), exercises: b.exercises.map((e) => ({ ...e, id: newId() })) }
}

/** Mueve un elemento de una lista una posición arriba (-1) o abajo (+1). */
export function move<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const to = index + dir
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  ;[next[index], next[to]] = [next[to], next[index]]
  return next
}

/** Letras de cada ejercicio dentro de un bloque: A1, A2… según la posición del bloque en el día. */
export function exerciseLabel(blockIndex: number, exIndex: number, block: ProgramBlock): string {
  const letter = String.fromCharCode(65 + (blockIndex % 26))
  return block.exercises.length > 1 ? `${letter}${exIndex + 1}` : letter
}

/** Resumen corto de los parámetros de un ejercicio: "4 × 8 · 80 kg · RIR 2 · 90 s". */
export function prescription(e: ProgramExercise): string {
  const parts: string[] = []
  if (e.sets && e.reps) parts.push(`${e.sets} × ${e.reps}`)
  else if (e.sets) parts.push(`${e.sets} series`)
  else if (e.reps) parts.push(`${e.reps} reps`)
  if (e.load) parts.push(e.load)
  if (e.rir) parts.push(`RIR ${e.rir}`)
  if (e.rpe) parts.push(`RPE ${e.rpe}`)
  if (e.tempo) parts.push(`tempo ${e.tempo}`)
  if (e.duration) parts.push(e.duration)
  if (e.distance) parts.push(e.distance)
  if (e.speed) parts.push(e.speed)
  if (e.rest) parts.push(`desc. ${e.rest}`)
  if (e.method) parts.push(METHODS[e.method])
  return parts.join(' · ')
}

export function countExercises(day: ProgramDay): number {
  return day.blocks.reduce((n, b) => n + b.exercises.length, 0)
}

/** Quita espacios sobrantes y ejercicios sin nombre antes de guardar. */
export function cleanProgram(p: ProgramInput): ProgramInput {
  const t = (s: string) => s.trim()
  return {
    name: t(p.name),
    goal: t(p.goal),
    notes: t(p.notes),
    clientId: p.clientId,
    status: p.status,
    startDate: p.startDate,
    weeks: p.weeks.map((w) => ({
      id: w.id,
      name: t(w.name) || 'Semana',
      notes: t(w.notes),
      days: w.days.map((d) => ({
        id: d.id,
        name: t(d.name) || 'Día',
        notes: t(d.notes),
        blocks: d.blocks.map((b) => ({
          id: b.id,
          type: b.type,
          rounds: t(b.rounds),
          rest: t(b.rest),
          notes: t(b.notes),
          exercises: b.exercises
            .filter((e) => e.name.trim())
            .map((e) => {
              const out = { ...e }
              for (const k of Object.keys(out) as (keyof ProgramExercise)[]) {
                if (typeof out[k] === 'string' && k !== 'method') (out as Record<string, string>)[k] = (out[k] as string).trim()
              }
              return out
            }),
        })),
      })),
    })),
  }
}

/**
 * Describe en frases sencillas qué ha cambiado entre dos versiones de la rutina.
 * Se guarda en el historial para saber qué se tocó y cuándo.
 */
export function describeChanges(before: ProgramInput | null, after: ProgramInput): string[] {
  if (!before) return ['Rutina creada']
  const out: string[] = []
  if (before.name !== after.name) out.push(`Nombre: «${after.name}»`)
  if (before.goal !== after.goal) out.push('Objetivo cambiado')
  if (before.notes !== after.notes) out.push('Notas generales cambiadas')
  if (before.status !== after.status) out.push(`Estado: ${PROGRAM_STATUS[after.status]}`)
  if (before.startDate !== after.startDate) out.push(after.startDate ? `Empieza el ${after.startDate}` : 'Sin fecha de inicio')
  if (before.clientId !== after.clientId) out.push('Cliente cambiado')

  const weeksBefore = new Map(before.weeks.map((w) => [w.id, w]))
  const weeksAfter = new Set(after.weeks.map((w) => w.id))
  for (const w of before.weeks) if (!weeksAfter.has(w.id)) out.push(`Quitada ${w.name}`)
  for (const w of after.weeks) {
    const old = weeksBefore.get(w.id)
    if (!old) {
      out.push(`Añadida ${w.name}`)
      continue
    }
    const daysBefore = new Map(old.days.map((d) => [d.id, d]))
    const daysAfter = new Set(w.days.map((d) => d.id))
    for (const d of old.days) if (!daysAfter.has(d.id)) out.push(`${w.name}: quitado ${d.name}`)
    for (const d of w.days) {
      const oldDay = daysBefore.get(d.id)
      if (!oldDay) {
        out.push(`${w.name}: añadido ${d.name}`)
        continue
      }
      const exBefore = new Map(oldDay.blocks.flatMap((b) => b.exercises).map((e) => [e.id, e]))
      const exAfter = new Map(d.blocks.flatMap((b) => b.exercises).map((e) => [e.id, e]))
      for (const [id, e] of exBefore) if (!exAfter.has(id)) out.push(`${w.name} · ${d.name}: quitado ${e.name}`)
      for (const [id, e] of exAfter) {
        const o = exBefore.get(id)
        if (!o) out.push(`${w.name} · ${d.name}: añadido ${e.name}`)
        else if (JSON.stringify(o) !== JSON.stringify(e)) out.push(`${w.name} · ${d.name}: ${e.name} (${prescription(e) || 'cambiado'})`)
      }
      const order = (day: ProgramDay) => day.blocks.map((b) => `${b.type}:${b.rounds}:${b.rest}:${b.notes}:${b.exercises.map((e) => e.id).join(',')}`).join('|')
      if (d.name !== oldDay.name || d.notes !== oldDay.notes) out.push(`${w.name}: ${d.name} renombrado o con notas nuevas`)
      else if (order(d) !== order(oldDay) && exBefore.size === exAfter.size && [...exAfter.keys()].every((k) => exBefore.has(k)))
        out.push(`${w.name} · ${d.name}: bloques reorganizados`)
    }
    if (w.name !== old.name && !out.includes(`Añadida ${w.name}`)) out.push(`${old.name} ahora se llama ${w.name}`)
  }
  return out.slice(0, 50)
}

/**
 * Guarda la rutina y su entrada de historial a la vez (si una falla, no se guarda ninguna).
 * Devuelve el id de la rutina.
 */
export async function saveProgram(
  db: Firestore,
  trainerId: string,
  id: string | null,
  input: ProgramInput,
  before: ProgramInput | null,
): Promise<string> {
  const data = cleanProgram(input)
  const ref = id ? doc(db, 'programs', id) : doc(collection(db, 'programs'))
  const summary = describeChanges(before && cleanProgram(before), data)
  const batch = writeBatch(db)
  if (id) batch.update(ref, { ...data, updatedAt: serverTimestamp() })
  else batch.set(ref, { ...data, trainerId, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
  if (summary.length) {
    batch.set(doc(collection(db, 'programChanges')), { trainerId, programId: ref.id, summary, at: serverTimestamp() })
  }
  await batch.commit()
  return ref.id
}

/** Crea una copia (para duplicar una rutina o asignar una plantilla a un cliente). */
export function copyProgram(
  db: Firestore,
  trainerId: string,
  source: ProgramInput,
  overrides: Partial<ProgramInput>,
): Promise<string> {
  const copy: ProgramInput = {
    ...source,
    weeks: source.weeks.map((w) => cloneWeek(w, w.name)),
    ...overrides,
  }
  return saveProgram(db, trainerId, null, copy, null)
}

/** Borra la rutina y su historial de cambios. Las sesiones ya hechas por el cliente se conservan. */
export async function deleteProgram(db: Firestore, trainerId: string, id: string) {
  const changes = await getDocs(query(collection(db, 'programChanges'), where('trainerId', '==', trainerId), where('programId', '==', id)))
  const batch = writeBatch(db)
  changes.docs.slice(0, 450).forEach((d) => batch.delete(d.ref))
  batch.delete(doc(db, 'programs', id))
  await batch.commit()
}

/** Semana que toca hoy según la fecha de inicio (0 = primera). Si no hay fecha, la primera. */
export function currentWeekIndex(p: Pick<ProgramInput, 'startDate' | 'weeks'>, today = new Date()): number {
  if (!p.startDate || !p.weeks.length) return 0
  const [y, m, d] = p.startDate.split('-').map(Number)
  const start = new Date(y, m - 1, d)
  const days = Math.floor((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - start.getTime()) / 86400000)
  if (days < 0) return 0
  return Math.min(Math.floor(days / 7), p.weeks.length - 1)
}

/** Días desde que acabó la última semana de la rutina (0 o más), o null si aún no ha acabado o no tiene fecha. */
export function daysSinceProgramEnd(p: Pick<ProgramInput, 'startDate' | 'weeks'>, today = new Date()): number | null {
  if (!p.startDate || !p.weeks.length) return null
  const [y, m, d] = p.startDate.split('-').map(Number)
  const end = new Date(y, m - 1, d + p.weeks.length * 7)
  const days = Math.floor((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - end.getTime()) / 86400000)
  return days >= 0 ? days : null
}

/**
 * Ejercicios por tiempo o distancia (plancha 45 s, sprint 30 m): se apuntan los segundos o los metros en lugar de
 * repeticiones. Así no se registran como «45 repeticiones» y no cuentan para la fuerza (no llevan kilos).
 */
function unitOf(e: ProgramExercise): { unit?: 's' | 'm' } {
  if (e.reps) return {}
  if (e.duration) return { unit: 's' }
  if (e.distance) return { unit: 'm' }
  return {}
}

/** «45 s» → «45», «1 min» → «60», «1:30» → «90», «30 m» → «30» (para proponerlo al apuntar la serie). */
function timeOrDistance(e: ProgramExercise): string {
  if (e.duration) {
    const t = e.duration.trim().toLowerCase().replace(',', '.')
    const mmss = /^(\d+):(\d{1,2})$/.exec(t)
    if (mmss) return String(Number(mmss[1]) * 60 + Number(mmss[2]))
    const n = /(\d+(?:\.\d+)?)/.exec(t)
    if (!n) return ''
    return String(Math.round(/min|'/.test(t) ? Number(n[1]) * 60 : Number(n[1])))
  }
  if (e.distance) {
    const t = e.distance.trim().toLowerCase().replace(',', '.')
    const n = /(\d+(?:\.\d+)?)/.exec(t)
    if (!n) return ''
    return String(Math.round(/km/.test(t) ? Number(n[1]) * 1000 : Number(n[1])))
  }
  return ''
}

/** Pasa un día de la rutina al formato del modo entrenamiento (copia: el historial no cambia si luego se edita). */
export function dayToSessionExercises(day: ProgramDay, setsFor: (sets: string) => number, emptySet: () => SessionExercise['sets'][number]) {
  const list: SessionExercise[] = []
  day.blocks.forEach((b, bi) =>
    b.exercises.forEach((e, ei) => {
      const label = exerciseLabel(bi, ei, b)
      const extra = [
        e.load,
        e.rir && `RIR ${e.rir}`,
        e.rpe && `RPE ${e.rpe}`,
        e.tempo && `tempo ${e.tempo}`,
        e.duration,
        e.distance,
        e.speed,
        e.method && METHODS[e.method],
        b.exercises.length > 1 && `${BLOCK_TYPES[b.type]}${b.rounds ? ` · ${b.rounds} vueltas` : ''}`,
      ]
        .filter(Boolean)
        .join(' · ')
      const notes = [extra, e.cues, e.notes].filter(Boolean).join('\n')
      list.push({
        exerciseId: e.id,
        name: `${label}. ${e.name}`,
        videoUrl: e.videoUrl,
        planned: { sets: e.sets || b.rounds, reps: e.reps || timeOrDistance(e), rest: e.rest || b.rest, notes, ...(e.rir ? { rir: e.rir } : {}), ...(e.rpe ? { rpe: e.rpe } : {}), ...(e.load ? { load: e.load } : {}), ...unitOf(e) },
        notes: '',
        sets: Array.from({ length: setsFor(e.sets || b.rounds) }, emptySet),
      })
    }),
  )
  return list
}

export type ProgramWithId = WithId<ProgramDoc>
