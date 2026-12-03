import { doc, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore'
import type { ClientDoc, ClientIntakeDoc, ClientLevel, WithId } from './types'

/** Lo que rellena el cliente (sin los campos que pone la app). */
export type IntakeFields = Omit<ClientIntakeDoc, 'trainerId' | 'completedAt' | 'updatedAt'>

export const LEVEL_OPTIONS: [ClientLevel, string][] = [
  ['', 'Sin indicar'],
  ['beginner', 'Principiante'],
  ['intermediate', 'Intermedio'],
  ['advanced', 'Avanzado'],
  ['competitive', 'Competición'],
]

export const ACTIVITY_OPTIONS: [IntakeFields['dailyActivity'], string][] = [
  ['', 'Sin indicar'],
  ['low', 'Baja (trabajo sentado, poco movimiento)'],
  ['moderate', 'Media (camino o estoy de pie a menudo)'],
  ['high', 'Alta (trabajo físico o muy activo)'],
]

export const SEX_OPTIONS: [string, string][] = [
  ['', 'Prefiero no decirlo'],
  ['female', 'Mujer'],
  ['male', 'Hombre'],
]

/** Límites de cada texto (los mismos que comprueban las reglas). */
export const INTAKE_TEXT_MAX: Record<string, number> = {
  fullName: 80,
  phone: 30,
  sport: 200,
  experience: 1000,
  goals: 2000,
  frequency: 100,
  availability: 1000,
  pastInjuries: 2000,
  currentInjuries: 2000,
  limitations: 2000,
  pain: 2000,
  avoidExercises: 1000,
  otherNotes: 2000,
  preferences: 1000,
  equipment: 1000,
}

/**
 * Ficha vacía. Si el entrenador ya había apuntado datos en la ficha antigua (clients/{uid}),
 * se usan para rellenarla, así el cliente solo tiene que revisarlos.
 */
export function emptyIntake(client: Partial<ClientDoc> | null, displayName: string): IntakeFields {
  return {
    fullName: client?.displayName || displayName,
    birthDate: client?.birthDate ?? '',
    sex: client?.sex ?? '',
    heightCm: null,
    weightKg: null,
    phone: client?.phone ?? '',
    sport: client?.sportsHistory ?? '',
    level: client?.level ?? '',
    experience: '',
    goals: client?.goals ?? '',
    frequency: '',
    availability: client?.availability ?? '',
    pastInjuries: client?.injuries ?? '',
    currentInjuries: '',
    limitations: '',
    pain: '',
    avoidExercises: '',
    otherNotes: '',
    sleepHours: null,
    dailyActivity: '',
    preferences: '',
    equipment: client?.equipment ?? '',
  }
}

export function intakeToFields(d: ClientIntakeDoc): IntakeFields {
  const { trainerId: _t, completedAt: _c, updatedAt: _u, ...rest } = d
  return rest
}

/** Qué falta para poder guardar. Lo mínimo para entrenar con seguridad: nombre, nacimiento y objetivos. */
export function intakeMissing(f: IntakeFields): string[] {
  const out: string[] = []
  if (!f.fullName.trim()) out.push('nombre y apellidos')
  if (!f.birthDate) out.push('fecha de nacimiento')
  if (!f.goals.trim()) out.push('objetivos principales')
  return out
}

function clean(f: IntakeFields): IntakeFields {
  const out = { ...f }
  for (const k of Object.keys(INTAKE_TEXT_MAX) as (keyof IntakeFields)[]) {
    const v = out[k]
    if (typeof v === 'string') (out as Record<string, unknown>)[k] = v.trim().slice(0, INTAKE_TEXT_MAX[k])
  }
  return out
}

/**
 * Guarda la ficha del cliente. La primera vez fija completedAt (lo que desbloquea el panel).
 * trainerId se copia de su ficha para que su entrenador pueda leerla; las reglas lo comprueban.
 */
export function saveIntake(db: Firestore, uid: string, trainerId: string, fields: IntakeFields, first: ClientIntakeDoc['completedAt'] | null) {
  return setDoc(doc(db, 'clientProfiles', uid), {
    ...clean(fields),
    trainerId,
    completedAt: first ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

/** Ficha de gestión con el sexo y la fecha de nacimiento de la ficha del cliente (hacen falta para el % de grasa). */
export function withIntake(id: string, client: ClientDoc, intake: ClientIntakeDoc | null): WithId<ClientDoc> {
  return {
    ...client,
    id,
    sex: intake?.sex || client.sex || '',
    birthDate: intake?.birthDate || client.birthDate || '',
  }
}
