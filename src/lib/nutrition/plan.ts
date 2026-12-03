import { doc, serverTimestamp, setDoc, type Firestore, type Timestamp } from 'firebase/firestore'
import { checkFood, type DietRules } from './diet'
import { FOODS, foodById, type Food } from './foods'

/** nutritionPlans/{uid}: el plan semanal de comidas de la persona (lunes a domingo). */
export interface PlanItem {
  /** id de la tabla de alimentos. */
  food: string
  grams: number
}

export interface PlanMeal {
  name: string
  items: PlanItem[]
  /** Preparación u observaciones. */
  notes: string
}

export interface PlanDay {
  meals: PlanMeal[]
}

export interface NutritionPlanDoc {
  week: PlanDay[]
  source: 'manual' | 'ai'
  createdAt: Timestamp
  updatedAt: Timestamp
}

export const PLAN_LIMITS = { meals: 8, items: 15, mealName: 40, notes: 300, minGrams: 1, maxGrams: 2000 }

export interface Macros {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 }

/** Nombres de las comidas según cuántas hace al día. */
export function defaultMealNames(mealsPerDay: number | null): string[] {
  switch (mealsPerDay) {
    case 1:
      return ['Comida']
    case 2:
      return ['Comida', 'Cena']
    case 3:
      return ['Desayuno', 'Comida', 'Cena']
    case 5:
      return ['Desayuno', 'Media mañana', 'Comida', 'Merienda', 'Cena']
    case 6:
      return ['Desayuno', 'Media mañana', 'Comida', 'Merienda', 'Cena', 'Antes de dormir']
    case 7:
      return ['Desayuno', 'Media mañana', 'Comida', 'Merienda', 'Antes de entrenar', 'Cena', 'Antes de dormir']
    case 8:
      return ['Desayuno', 'Media mañana', 'Comida', 'Merienda', 'Antes de entrenar', 'Después de entrenar', 'Cena', 'Antes de dormir']
    default:
      return ['Desayuno', 'Comida', 'Merienda', 'Cena']
  }
}

export function emptyWeek(mealsPerDay: number | null): PlanDay[] {
  const names = defaultMealNames(mealsPerDay)
  return Array.from({ length: 7 }, () => ({ meals: names.map((name) => ({ name, items: [], notes: '' })) }))
}

export function itemMacros(item: PlanItem): Macros {
  const f = foodById(item.food)
  if (!f) return ZERO
  const k = item.grams / 100
  return { kcal: f.kcal * k, protein: f.protein * k, carbs: f.carbs * k, fat: f.fat * k }
}

export function sumMacros(list: Macros[]): Macros {
  return list.reduce((a, b) => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat }), ZERO)
}

export const mealMacros = (meal: PlanMeal) => sumMacros(meal.items.map(itemMacros))
export const dayMacros = (day: PlanDay) => sumMacros(day.meals.map(mealMacros))

/** Nutriente que define el alimento, para cambiarlo por otro equivalente. */
function mainNutrient(f: Food): keyof Macros {
  if (f.kcal < 1) return 'kcal'
  const p = (f.protein * 4) / f.kcal
  const c = (f.carbs * 4) / f.kcal
  const fat = (f.fat * 9) / f.kcal
  if (p >= 0.4) return 'protein'
  if (c >= fat) return 'carbs'
  return 'fat'
}

/** Redondea gramos a algo que se pueda pesar: de 5 en 5 (de 1 en 1 por debajo de 20 g). */
export function roundGrams(g: number): number {
  if (g < 20) return Math.max(PLAN_LIMITS.minGrams, Math.round(g))
  return Math.min(PLAN_LIMITS.maxGrams, Math.round(g / 5) * 5)
}

export interface SwapOption {
  food: Food
  grams: number
  warnings: string[]
}

/**
 * Alimentos que pueden sustituir a uno del plan, sin IA: misma categoría y mismo nutriente principal, con la cantidad
 * ajustada para aportar lo mismo de ese nutriente. Solo alimentos permitidos para la persona.
 */
export function swapOptions(item: PlanItem, rules: DietRules, max = 6): SwapOption[] {
  const from = foodById(item.food)
  if (!from) return []
  const key = mainNutrient(from)
  const amount = itemMacros(item)[key]
  return FOODS.filter((f) => f.id !== from.id && f.category === from.category && mainNutrient(f) === key && f[key] > 0)
    .map((f) => ({ food: f, check: checkFood(f, rules) }))
    .filter((x) => x.check.blocked.length === 0)
    .map((x) => ({ food: x.food, grams: roundGrams((amount / x.food[key]) * 100), warnings: x.check.warnings }))
    .filter((o) => o.grams <= PLAN_LIMITS.maxGrams)
    // Primero lo que no tiene avisos y lo más parecido en calorías.
    .sort((a, b) => a.warnings.length - b.warnings.length || Math.abs(a.food.kcal * a.grams - from.kcal * item.grams) - Math.abs(b.food.kcal * b.grams - from.kcal * item.grams))
    .slice(0, max)
}

/** Alimentos del plan que la persona no puede tomar (por si cambió su perfil después de hacer el plan). */
export function blockedInPlan(week: PlanDay[], rules: DietRules): { day: number; meal: number; item: number; food: Food; reasons: string[] }[] {
  const out: { day: number; meal: number; item: number; food: Food; reasons: string[] }[] = []
  week.forEach((d, di) =>
    d.meals.forEach((m, mi) =>
      m.items.forEach((it, ii) => {
        const f = foodById(it.food)
        if (!f) return
        const c = checkFood(f, rules)
        if (c.blocked.length) out.push({ day: di, meal: mi, item: ii, food: f, reasons: c.blocked })
      }),
    ),
  )
  return out
}

function validWeek(week: PlanDay[]): string | null {
  if (week.length !== 7) return 'El plan tiene que tener 7 días.'
  for (const d of week) {
    if (d.meals.length > PLAN_LIMITS.meals) return `Como mucho ${PLAN_LIMITS.meals} comidas al día.`
    for (const m of d.meals) {
      if (!m.name.trim() || m.name.length > PLAN_LIMITS.mealName) return 'Cada comida necesita un nombre corto.'
      if (m.notes.length > PLAN_LIMITS.notes) return `Las notas de cada comida, como mucho ${PLAN_LIMITS.notes} caracteres.`
      if (m.items.length > PLAN_LIMITS.items) return `Como mucho ${PLAN_LIMITS.items} alimentos por comida.`
      for (const it of m.items) {
        if (!foodById(it.food)) return 'Hay un alimento que no está en la tabla.'
        if (!(it.grams >= PLAN_LIMITS.minGrams && it.grams <= PLAN_LIMITS.maxGrams)) return 'Las cantidades van de 1 a 2000 g.'
      }
    }
  }
  return null
}

/**
 * Guarda el plan. Antes comprueba que tiene forma válida y que ningún alimento choca con el perfil de la persona:
 * esto vale igual para un plan hecho a mano que para uno propuesto por la IA.
 */
export async function savePlan(db: Firestore, uid: string, week: PlanDay[], source: 'manual' | 'ai', existing: NutritionPlanDoc | null, rules: DietRules) {
  const invalid = validWeek(week)
  if (invalid) throw new Error(invalid)
  const blocked = blockedInPlan(week, rules)
  if (blocked.length) throw new Error(`${blocked[0].food.name}: ${blocked[0].reasons[0]} Quítalo o cámbialo antes de guardar.`)
  const clean = week.map((d) => ({
    meals: d.meals.map((m) => ({ name: m.name.trim(), notes: m.notes.trim(), items: m.items.map((i) => ({ food: i.food, grams: i.grams })) })),
  }))
  await setDoc(doc(db, 'nutritionPlans', uid), {
    week: clean,
    source,
    createdAt: existing?.createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}
