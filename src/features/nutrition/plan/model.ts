import type { DietRules } from '../../../lib/nutrition/diet'
import type { Food } from '../../../lib/nutrition/foods'
import { DAY_TYPE_OPTIONS, label } from '../../../lib/nutrition/options'
import { ageFrom, latestBody, readBase, type NutritionOwner } from '../../../lib/nutrition/profile'
import { computeTargets, leanMassFrom, type TargetsResult } from '../../../lib/nutrition/targets'
import type { DayType, NutritionHealthDoc, NutritionProfileDoc } from '../../../lib/nutrition/types'
import type { BodyMeasurementDoc, WithId } from '../../../lib/types'

/** Estimaciones de la persona a partir de sus datos (los mismos que ve en su perfil y en Progreso). */
export function targetsFor(owner: NutritionOwner, profile: NutritionProfileDoc | null, measurements: WithId<BodyMeasurementDoc>[]): TargetsResult {
  const base = readBase(owner, profile)
  const body = latestBody(measurements)
  const age = ageFrom(base.birthDate)
  return computeTargets({
    sex: base.sex,
    age,
    weightKg: body.weightKg,
    heightCm: body.heightCm,
    leanMassKg: leanMassFrom(measurements[0], base.sex, age),
    dailyActivity: base.dailyActivity,
    goals: profile?.goals ?? [],
    sessionMinutes: profile?.activity.sessionMinutes ?? null,
  })
}

export function dietRulesFor(profile: NutritionProfileDoc | null, health: NutritionHealthDoc | null): DietRules {
  return { health, dislikes: profile?.food.dislikes ?? [] }
}

export const fmt = (n: number) => Math.round(n).toLocaleString('es-ES')

export function dayTypeName(type: DayType) {
  return label(DAY_TYPE_OPTIONS, type)
}

/** «≈ 2 huevos», si el alimento tiene una ración casera. */
export function unitHint(food: Food | undefined, grams: number): string {
  if (!food?.unit) return ''
  const n = grams / food.unit.grams
  if (n < 0.4 || n > 20) return ''
  const rounded = Math.round(n * 2) / 2
  return `≈ ${rounded.toLocaleString('es-ES')} ${food.unit.label}${rounded > 1 && !food.unit.label.endsWith('s') ? (/[aeiou]$/.test(food.unit.label) ? 's' : 'es') : ''}`
}
