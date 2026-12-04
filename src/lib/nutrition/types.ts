import type { Timestamp } from 'firebase/firestore'
import type { Sex } from '../bodycomp'
import type { ClientLevel } from '../types'

/**
 * Datos de ALM Nutrition. Cada documento lleva como id el uid de su dueño y solo él lo escribe.
 *
 * Fuente única de cada dato (no se duplica):
 * - Peso y altura: bodyMeasurements (lo mismo que se ve en Progreso).
 * - Fecha de nacimiento, sexo, deporte, nivel, sueño y actividad diaria: la ficha que ya existe
 *   (clientProfiles en el cliente; clients en el independiente para fecha, sexo y nivel).
 *   Lo que no tiene sitio en otra parte se guarda en `base` de nutritionProfiles.
 */

export type DailyActivity = '' | 'low' | 'moderate' | 'high'

/** Datos de base que no tienen otra fuente según la modalidad (ver arriba). */
export interface NutritionBase {
  birthDate?: string
  sex?: Sex | ''
  sport?: string
  level?: ClientLevel
  sleepHours?: number | null
  dailyActivity?: DailyActivity
}

export type WeightTrend = '' | 'losing' | 'stable' | 'gaining' | 'unknown'

export type NutritionGoal = 'fat_loss' | 'muscle_gain' | 'recomposition' | 'maintenance' | 'performance' | 'recovery' | 'habits'

export type TrainingTime = '' | 'morning' | 'midday' | 'afternoon' | 'evening' | 'varies'

export interface NutritionActivity {
  /** Minutos que dura una sesión normal. */
  sessionMinutes: number | null
  trainingTime: TrainingTime
  competes: boolean | null
}

export interface NutritionFood {
  mealsPerDay: number | null
  mealTimes: string
  favorites: string[]
  /** Alimentos que no le gustan (se evitan si hay alternativa; no es una restricción). */
  dislikes: string[]
  preferences: string[]
}

export interface NutritionOrganization {
  cookingTime: '' | 'none' | 'short' | 'medium' | 'long'
  budget: '' | 'low' | 'medium' | 'high'
  whoCooks: '' | 'me' | 'other' | 'shared'
  eatsOut: '' | 'rarely' | 'sometimes' | 'often' | 'daily'
  portable: boolean | null
}

export interface NutritionHabits {
  waterLiters: number | null
  /** 1 casi nunca … 5 casi siempre */
  hunger: number | null
  /** 1 me quedo con hambre … 5 muy saciado */
  satiety: number | null
  otherHabits: string
}

/** nutritionProfiles/{uid}: cuestionario nutricional (sin datos de salud). */
export interface NutritionProfileDoc {
  base: NutritionBase
  weightTrend: WeightTrend
  targetWeightKg: number | null
  goals: NutritionGoal[]
  activity: NutritionActivity
  food: NutritionFood
  organization: NutritionOrganization
  habits: NutritionHabits
  /** Último paso guardado (1 a 6). */
  step: number
  /** Primera vez que lo terminó. */
  completedAt: Timestamp | null
  updatedAt: Timestamp
}

export type AllergySeverity = '' | 'mild' | 'moderate' | 'severe'

export interface Allergy {
  /** Código del alérgeno (uno de los 14 de la UE) u 'other'. */
  code: string
  /** Nombre que escribe la persona (obligatorio si es 'other'). */
  label: string
  severity: AllergySeverity
}

export interface Intolerance {
  code: string
  label: string
}

/** nutritionHealth/{uid}: datos de salud y sensibles. Aparte para protegerlos y compartirlos por separado. */
export interface NutritionHealthDoc {
  allergies: Allergy[]
  intolerances: Intolerance[]
  /** Restricciones de dieta (vegetariana, halal…). */
  restrictions: string[]
  restrictionNotes: string
  /** Alimentos que decide no consumir (nunca se incluyen). */
  excluded: string[]
  usesSupplements: boolean | null
  supplements: string[]
  /** Tiene una patología o tratamiento relacionado con la alimentación. */
  clinical: boolean | null
  updatedAt: Timestamp
}

export type DayType = 'rest' | 'light' | 'intense' | 'competition'

export interface WeekDay {
  type: DayType
  time: TrainingTime
  /** Entreno con el equipo ese día (además o en lugar de la rutina). */
  team?: boolean
}

export interface Competition {
  /** AAAA-MM-DD */
  date: string
  name: string
  kind: 'match' | 'race' | 'tournament' | 'other'
  /** Hora de inicio HH:MM, si se conoce (p. ej. importada del calendario del club). */
  time?: string
}

/** activityCalendars/{uid}: semana tipo (lunes a domingo) y competiciones. Base del futuro Calendario. */
export interface ActivityCalendarDoc {
  week: WeekDay[]
  competitions: Competition[]
  updatedAt: Timestamp
}

/** nutritionConsents/{uid}: consentimientos con su fecha y versión del texto aceptado. */
export interface NutritionConsentDoc {
  healthDataAt: Timestamp | null
  healthDataVersion: string
  aiAt: Timestamp | null
  aiVersion: string
  updatedAt: Timestamp
}
