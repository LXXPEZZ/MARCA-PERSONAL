import type { Timestamp } from 'firebase/firestore'
import type { Sex, Skinfolds } from './bodycomp'

export type Role = 'trainer' | 'client'

/** users/{uid} */
export interface UserDoc {
  role: Role
  displayName: string
  email: string
  inviteId?: string
  createdAt: Timestamp
}

export type InviteStatus = 'pending' | 'used' | 'revoked'

/** invites/{código} */
export interface InviteDoc {
  trainerId: string
  email: string
  displayName: string
  status: InviteStatus
  createdAt: Timestamp
  expiresAt: Timestamp
  usedBy?: string
  usedAt?: Timestamp
}

export type ClientStatus = 'active' | 'disabled' | 'archived'

/** clients/{uid del cliente} */
export interface ClientDoc {
  trainerId: string
  displayName: string
  email: string
  status: ClientStatus
  startDate: Timestamp
  goals: string
  equipment: string
  timezone: string
  /** Se rellenan desde la ficha; hacen falta para las fórmulas de % de grasa. */
  sex?: Sex | ''
  /** AAAA-MM-DD */
  birthDate?: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

/** bodyMeasurements/{id}: una toma de medidas de un cliente. Los resultados se calculan al mostrarlas. */
export interface BodyMeasurementDoc {
  trainerId: string
  clientId: string
  /** AAAA-MM-DD */
  date: string
  weightKg: number | null
  heightCm: number | null
  waistCm: number | null
  hipCm: number | null
  chestCm: number | null
  armCm: number | null
  thighCm: number | null
  /** Pliegues en mm. */
  skinfolds: Skinfolds
  notes: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

export type WithId<T> = T & { id: string }

/** clientExercises/{id}: ejercicio que el entrenador añade a un cliente concreto. */
export interface ClientExerciseDoc {
  trainerId: string
  clientId: string
  name: string
  /** Texto libre para que el entrenador lo escriba a su manera: "4", "8-10", "90 s". */
  sets: string
  reps: string
  rest: string
  notes: string
  /** Enlace de YouTube o Vimeo. Vacío si no hay vídeo. */
  videoUrl: string
  /** Posición en la lista (menor = antes). */
  order: number
  createdAt: Timestamp
  updatedAt: Timestamp
}
