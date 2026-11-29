import type { Timestamp } from 'firebase/firestore'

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
  createdAt: Timestamp
  updatedAt: Timestamp
}

export type WithId<T> = T & { id: string }

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'arms'
  | 'quads'
  | 'posterior'
  | 'core'
  | 'fullbody'
  | 'cardio'
  | 'mobility'

/** exercises/{id}: biblioteca de ejercicios del entrenador. */
export interface ExerciseDoc {
  trainerId: string
  name: string
  muscleGroup: MuscleGroup
  equipment: string
  instructions: string
  /** Enlace de YouTube o Vimeo (oculto/no listado). Vacío si no hay vídeo. */
  videoUrl: string
  archived: boolean
  createdAt: Timestamp
  updatedAt: Timestamp
}
