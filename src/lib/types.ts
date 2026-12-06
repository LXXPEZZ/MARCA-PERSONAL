import type { Timestamp } from 'firebase/firestore'
import type { Sex, Skinfolds } from './bodycomp'
import type { JumpType } from './jump'

/**
 * Modalidad de la cuenta. Se elige al registrarse y no se vuelve a preguntar.
 * - trainer: entrenador con clientes.
 * - client: cliente vinculado a un entrenador (por invitación).
 * - independent: entrena por su cuenta; es «su propio entrenador» (trainerId = clientId = su uid).
 */
export type Role = 'trainer' | 'client' | 'independent'

/** users/{uid} */
export interface UserDoc {
  role: Role
  displayName: string
  email: string
  inviteId?: string
  createdAt: Timestamp
  /** Fecha en que aceptó la política de privacidad (RGPD). */
  privacyAcceptedAt?: Timestamp
}

/**
 * clientProfiles/{uid del cliente}: ficha inicial que rellena el propio cliente.
 * Su entrenador la lee pero no la cambia; sus observaciones van aparte (clientPrivate).
 */
export interface ClientIntakeDoc {
  /** Entrenador que puede leerla (copiado de clients/{uid} al guardar). */
  trainerId: string
  // Datos personales
  fullName: string
  /** AAAA-MM-DD */
  birthDate: string
  sex: Sex | ''
  heightCm: number | null
  weightKg: number | null
  phone: string
  // Información deportiva
  sport: string
  level: ClientLevel
  experience: string
  goals: string
  /** Días por semana que entrena ahora. */
  frequency: string
  availability: string
  // Salud y entrenamiento
  pastInjuries: string
  currentInjuries: string
  limitations: string
  pain: string
  avoidExercises: string
  otherNotes: string
  // Hábitos y preferencias
  sleepHours: number | null
  dailyActivity: '' | 'low' | 'moderate' | 'high'
  preferences: string
  equipment: string
  /** Primera vez que la completó. */
  completedAt: Timestamp
  updatedAt: Timestamp
}

/**
 * performanceTests/{id}: un resultado de una prueba de rendimiento (catálogo en lib/performance.ts).
 * athleteId: de quién es la prueba. trainerId: quién más puede verla (su entrenador; o él mismo si no tiene).
 */
export interface PerformanceTestDoc {
  athleteId: string
  trainerId: string
  createdBy: string
  /** Clave del test en el catálogo, p. ej. «sprint10». */
  test: string
  category: string
  /** AAAA-MM-DD */
  date: string
  /** Resultado principal en la unidad del test. */
  value: number
  /** Datos extra según el test (carga, repeticiones, lado izquierdo/derecho, peso corporal…). */
  extra: Record<string, number>
  /** Ejercicio o variante (en fuerza: «Sentadilla trasera»). */
  label: string
  notes: string
  createdAt: Timestamp
  updatedAt: Timestamp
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

export type ClientLevel = '' | 'beginner' | 'intermediate' | 'advanced' | 'competitive'

/** clientPrivate/{uid del cliente}: notas que solo ve el entrenador. */
export interface ClientPrivateDoc {
  trainerId: string
  notes: string
  updatedAt: Timestamp
}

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
  phone?: string
  level?: ClientLevel
  /** Días y horas en que puede entrenar. */
  availability?: string
  /** Deportes que practica o ha practicado. */
  sportsHistory?: string
  /** Lesiones y antecedentes relevantes (dato de salud: solo lo imprescindible). */
  injuries?: string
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
  /** % de grasa que marca una báscula de bioimpedancia (opcional; no se calcula). */
  scaleFatPercent?: number | null
  /** Masa muscular en kg que marca una báscula de bioimpedancia (opcional). */
  muscleMassKg?: number | null
  notes: string
  /** Quién la registró (si falta, el entrenador). El cliente solo puede cambiar las suyas. */
  createdBy?: string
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

/** Una serie registrada por el cliente. */
export interface SetLog {
  weightKg: number | null
  reps: number | null
  /** Esfuerzo percibido de 1 a 10 (opcional). */
  rpe: number | null
  /** Repeticiones en recámara reales, de 0 a 5 (si el plan se marcó con RIR). */
  rir?: number | null
  /** Observación del cliente sobre esta serie. */
  notes: string
  done: boolean
}

/** Un ejercicio dentro de una sesión: copia de lo planificado + lo que hizo el cliente. */
export interface SessionExercise {
  exerciseId: string
  name: string
  videoUrl: string
  planned: { sets: string; reps: string; rest: string; notes: string; rir?: string; rpe?: string; /** Carga mandada: «100 kg», «70 %». */ load?: string; /** Se apuntan segundos o metros en vez de repeticiones. */ unit?: 's' | 'm' }
  /** Observación del cliente sobre el ejercicio entero. */
  notes: string
  sets: SetLog[]
}

export interface Wellness {
  /** 1 muy baja … 5 muy alta */
  energy: number | null
  /** 1 muy mal … 5 muy bien */
  sleep: number | null
  /** 1 ninguna … 5 muchas */
  soreness: number | null
  /** 1 nada … 5 mucho */
  stress: number | null
}

export type SessionStatus = 'in_progress' | 'completed'

/**
 * sessions/{id}: un entrenamiento realizado por el cliente.
 * Guarda una copia de lo planificado al empezar, así el historial no cambia si luego se editan los ejercicios.
 */
export interface SessionDoc {
  trainerId: string
  clientId: string
  status: SessionStatus
  exercises: SessionExercise[]
  /** Observaciones generales del cliente sobre la sesión. */
  notes: string
  /** Qué entrenamiento era, si sale de una rutina: «Fuerza base · Semana 2 · Día A». */
  title?: string
  /** Cómo se sentía el cliente ese día, de 1 a 5 (opcional). */
  wellness?: Wellness
  /** Esfuerzo de toda la sesión, de 1 a 10 (escala CR-10 de Foster), que se pide al terminar. */
  sessionRpe?: number | null
  /** Última corrección hecha después de terminar (por el cliente o el entrenador). */
  editedAt?: Timestamp
  startedAt: Timestamp
  finishedAt: Timestamp | null
  updatedAt: Timestamp
}

/** jumpTests/{id}: un salto medido con la cámara. El vídeo nunca se sube: se analiza en el móvil. */
export interface JumpTestDoc {
  trainerId: string
  clientId: string
  /** uid de quien lo registró (entrenador o cliente). */
  createdBy: string
  /** AAAA-MM-DD */
  date: string
  type: JumpType
  flightTimeMs: number
  heightCm: number
  /** Fotogramas por segundo con los que se grabó (no los de reproducción). */
  captureFps: number
  notes: string
  createdAt: Timestamp
}

/** velocityTests/{id}: velocidad de la barra medida con vídeo (el vídeo no se sube). */
export interface VelocityTestDoc {
  trainerId: string
  clientId: string
  createdBy: string
  /** AAAA-MM-DD */
  date: string
  exercise: string
  loadKg: number
  /** m/s */
  meanVelocity: number
  /** m/s */
  peakVelocity: number
  /** Recorrido vertical en metros. */
  rangeM: number
  captureFps: number
  notes: string
  createdAt: Timestamp
}

/**
 * goals/{id}: un objetivo personal. Si va enlazado a una prueba de RENDIMIENTO (source 'performance', ref = clave de la prueba)
 * o a una medida corporal (source 'body', ref = métrica), el valor actual sale del último registro; si es manual, de currentValue.
 */
export interface GoalDoc {
  athleteId: string
  trainerId: string
  createdBy: string
  title: string
  source: 'performance' | 'body' | 'manual'
  ref: string
  unit: string
  better: 'higher' | 'lower'
  startValue: number
  targetValue: number
  currentValue: number | null
  /** AAAA-MM-DD o '' */
  dueDate: string
  status: 'active' | 'completed'
  completedAt: Timestamp | null
  createdAt: Timestamp
  updatedAt: Timestamp
}
