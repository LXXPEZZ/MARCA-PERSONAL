import { computeResults, type Skinfolds } from '../bodycomp'
import type { DailyActivity, DayType, NutritionGoal } from './types'

/**
 * Estimación orientativa de energía, macros y agua para cada tipo de día. La calcula la app (no la IA) con métodos
 * publicados; siempre se presenta como estimación, nunca como un valor exacto.
 *
 * - Gasto en reposo: Mifflin-St Jeor (1990). Si hay masa magra medida (pliegues o báscula), Cunningham (1980):
 *   500 + 22 × masa magra, más ajustado en deportistas.
 * - Actividad diaria fuera del entreno: factor según lo que contestó (sedentaria, moderada, alta).
 * - Entreno: METs del Compendium of Physical Activities (Ainsworth 2011), gasto neto (MET − 1) × kg × horas.
 * - Hidratos por kg y día según la carga del día: posicionamiento ACSM / Academy of Nutrition and Dietetics /
 *   Dietitians of Canada (Thomas, Erdman y Burke, 2016): 3-5 g/kg ligero, 5-7 moderado, 6-10 alto, 8-12 muy alto.
 * - Proteínas: 1,6 g/kg en mantenimiento y hasta 2 g/kg en déficit o recomposición (mismo posicionamiento e ISSN 2017).
 * - Grasas: el resto, entre el 20 % y el 35 % de la energía.
 * - Agua: ingesta adecuada de la EFSA (2010) en bebida, más unos 0,6 l por hora de entreno.
 */

export interface TargetInput {
  sex: 'male' | 'female' | ''
  age: number | null
  weightKg: number | null
  heightCm: number | null
  /** Masa libre de grasa medida, si la hay. */
  leanMassKg: number | null
  dailyActivity: DailyActivity
  goals: NutritionGoal[]
  /** Minutos de una sesión normal. */
  sessionMinutes: number | null
}

export interface DayTargets {
  type: DayType
  kcal: number
  protein: number
  carbs: number
  fat: number
  waterLiters: number
  /** Gasto estimado del entreno de ese día. */
  exerciseKcal: number
}

export type EnergyPlan = 'deficit' | 'surplus' | 'recomposition' | 'maintenance'

export type TargetsResult =
  | { ok: false; missing: string[] }
  | {
      ok: true
      bmr: number
      method: 'mifflin' | 'cunningham'
      activityFactor: number
      energyPlan: EnergyPlan
      proteinPerKg: number
      byType: Record<DayType, DayTargets>
      /** Cosas que hay que tener en cuenta (datos supuestos, límites aplicados). */
      notes: string[]
    }

const ACTIVITY_FACTOR: Record<DailyActivity, number> = { '': 1.3, low: 1.25, moderate: 1.4, high: 1.55 }

/** METs del entreno según el tipo de día. */
const DAY_MET: Record<DayType, number> = { rest: 1, light: 4.5, intense: 8, competition: 9 }

/** Cambio de energía sobre el mantenimiento según el objetivo y el tipo de día. */
const ENERGY_ADJUST: Record<EnergyPlan, Record<DayType, number>> = {
  deficit: { rest: -0.2, light: -0.15, intense: -0.1, competition: 0 },
  recomposition: { rest: -0.1, light: -0.05, intense: 0, competition: 0 },
  surplus: { rest: 0.1, light: 0.1, intense: 0.1, competition: 0.05 },
  maintenance: { rest: 0, light: 0, intense: 0, competition: 0 },
}

const PROTEIN_PER_KG: Record<EnergyPlan, number> = { deficit: 2, recomposition: 2, surplus: 1.8, maintenance: 1.6 }

export const DAY_TYPES: DayType[] = ['rest', 'light', 'intense', 'competition']

export function energyPlanFor(goals: NutritionGoal[]): EnergyPlan {
  const loss = goals.includes('fat_loss')
  const gain = goals.includes('muscle_gain')
  if (goals.includes('recomposition') || (loss && gain)) return 'recomposition'
  if (loss) return 'deficit'
  if (gain) return 'surplus'
  return 'maintenance'
}

/** Hidratos por kg según el tipo de día y la duración de la sesión. */
function carbsPerKg(type: DayType, minutes: number): number {
  if (type === 'rest') return 3
  if (type === 'light') return 4
  if (type === 'intense') return minutes >= 90 ? 7 : 6
  return minutes >= 90 ? 9 : 8
}

const round = (n: number, step: number) => Math.round(n / step) * step

export function computeTargets(input: TargetInput): TargetsResult {
  const missing: string[] = []
  if (input.weightKg == null) missing.push('peso')
  if (input.heightCm == null) missing.push('altura')
  if (input.age == null) missing.push('fecha de nacimiento')
  if (missing.length) return { ok: false, missing }
  const kg = input.weightKg!
  const notes: string[] = []

  let bmr: number
  let method: 'mifflin' | 'cunningham'
  if (input.leanMassKg != null && input.leanMassKg > 20 && input.leanMassKg < kg) {
    bmr = 500 + 22 * input.leanMassKg
    method = 'cunningham'
  } else {
    const sexTerm = input.sex === 'male' ? 5 : input.sex === 'female' ? -161 : -78
    bmr = 10 * kg + 6.25 * input.heightCm! - 5 * input.age! + sexTerm
    method = 'mifflin'
    if (!input.sex) notes.push('Sin el sexo indicado se usa la media de hombre y mujer: la estimación es menos precisa.')
  }

  const activityFactor = ACTIVITY_FACTOR[input.dailyActivity]
  if (!input.dailyActivity) notes.push('No indicaste tu actividad diaria fuera del entreno: se supone moderada-baja.')
  const minutes = input.sessionMinutes && input.sessionMinutes > 0 ? input.sessionMinutes : 60
  if (!input.sessionMinutes) notes.push('No indicaste cuánto dura tu sesión: se suponen 60 minutos.')

  let energyPlan = energyPlanFor(input.goals)
  if (input.age! < 18 && (energyPlan === 'deficit' || energyPlan === 'recomposition')) {
    energyPlan = 'maintenance'
    notes.push('Por ser menor de 18 años no se aplica déficit de energía: crecer y rendir es la prioridad.')
  }
  const proteinPerKg = PROTEIN_PER_KG[energyPlan]

  const byType = {} as Record<DayType, DayTargets>
  for (const type of DAY_TYPES) {
    const exerciseKcal = type === 'rest' ? 0 : (DAY_MET[type] - 1) * kg * (minutes / 60)
    const maintenance = bmr * activityFactor + exerciseKcal
    // Nunca por debajo del gasto en reposo.
    const kcal = Math.max(maintenance * (1 + ENERGY_ADJUST[energyPlan][type]), bmr)

    const protein = proteinPerKg * kg
    const minFat = (kcal * 0.2) / 9
    const maxFat = (kcal * 0.35) / 9
    let carbs = carbsPerKg(type, minutes) * kg
    let fat = (kcal - protein * 4 - carbs * 4) / 9
    if (fat < minFat) {
      fat = minFat
      carbs = Math.max((kcal - protein * 4 - fat * 9) / 4, 0)
    } else if (fat > maxFat) {
      fat = maxFat
      carbs = (kcal - protein * 4 - fat * 9) / 4
    }
    const water = (input.sex === 'female' ? 1.6 : 2) + (type === 'rest' ? 0 : 0.6 * (minutes / 60))
    byType[type] = {
      type,
      kcal: round(kcal, 10),
      protein: round(protein, 5),
      carbs: round(carbs, 5),
      fat: round(fat, 5),
      waterLiters: Math.round(water * 10) / 10,
      exerciseKcal: Math.round(exerciseKcal),
    }
  }
  const intense = byType.intense
  if (intense.carbs / kg < 5)
    notes.push('Con tu objetivo, los hidratos de los días intensos quedan por debajo de lo recomendado para rendir: valora reducir menos la energía esos días.')
  if (input.leanMassKg != null) {
    const ea = (intense.kcal - intense.exerciseKcal) / input.leanMassKg
    if (ea < 30)
      notes.push('La energía disponible en días intensos sería baja (menos de 30 kcal por kg de masa magra). Consulta con un dietista-nutricionista.')
  }
  return { ok: true, bmr: Math.round(bmr), method, activityFactor, energyPlan, proteinPerKg, byType, notes }
}

/** Tipo de día de una fecha: competición si hay una ese día; si no, el de la semana tipo. */
export function dayTypeOn(date: Date, week: { type: DayType }[], competitions: { date: string }[]): DayType {
  const iso = isoDate(date)
  if (competitions.some((c) => c.date === iso)) return 'competition'
  return week[weekdayIndex(date)]?.type ?? 'rest'
}

/** 0 = lunes … 6 = domingo. */
export function weekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7
}

export function isoDate(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}

/** Masa magra de la última medición, si tiene pliegues o % de grasa de báscula. */
export function leanMassFrom(
  latest: { weightKg: number | null; heightCm: number | null; waistCm: number | null; hipCm: number | null; skinfolds: Skinfolds; scaleFatPercent?: number | null } | undefined,
  sex: 'male' | 'female' | '',
  age: number | null,
): number | null {
  if (!latest?.weightKg) return null
  const r = computeResults(latest, sex || null, age)
  if (r.leanMassKg != null) return r.leanMassKg
  if (latest.scaleFatPercent != null && latest.scaleFatPercent > 0 && latest.scaleFatPercent < 60)
    return latest.weightKg * (1 - latest.scaleFatPercent / 100)
  return null
}
