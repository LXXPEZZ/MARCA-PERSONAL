import { doc, getDoc, serverTimestamp, setDoc, writeBatch, type Firestore } from 'firebase/firestore'
import type { Schema } from 'firebase/ai'
import { allowedFoods, type DietRules } from './diet'
import { foodById, type Food } from './foods'
import { DAY_TYPE_OPTIONS, GOAL_OPTIONS, PREFERENCE_OPTIONS, WEEKDAYS, label } from './options'
import { PLAN_LIMITS, dayMacros, defaultMealNames, roundGrams, type PlanDay } from './plan'
import type { DayTargets } from './targets'
import type { DayType, NutritionConsentDoc, NutritionProfileDoc } from './types'

/**
 * Plan semanal propuesto por Nutri AI.
 *
 * Qué se envía a la IA (lo mínimo): objetivos, tipo de cada día con su estimación de calorías y macros, nombres de las
 * comidas, preferencias, organización, alimentos favoritos y que no gustan, y la lista de alimentos PERMITIDOS de la tabla.
 * No se envían nombre, email, edad, peso, alergias, intolerancias ni patologías: los alimentos prohibidos ya no están en
 * la lista. Aun así, la app vuelve a comprobar cada alimento al recibir la respuesta y antes de guardar.
 */

/** v2 (04/12/2026): añade el chat, que envía también lo que escribe la persona y su plan actual. */
export const AI_CONSENT_VERSION = 'nutri-ai-v2'

/** Tope diario por persona (lo aplica la app; Firebase limita además por minuto y por proyecto). */
export const AI_DAILY_LIMITS = { plans: 3, meals: 10, chats: 20 }

export function hasAiConsent(c: NutritionConsentDoc | null | undefined): boolean {
  return !!c?.aiAt && c.aiVersion === AI_CONSENT_VERSION
}

/** Da o retira el consentimiento de Nutri AI sin tocar el de datos de salud. Al retirarlo se borra la conversación. */
export function setAiConsent(db: Firestore, uid: string, existing: NutritionConsentDoc, give: boolean) {
  const batch = writeBatch(db)
  batch.set(doc(db, 'nutritionConsents', uid), {
    healthDataAt: existing.healthDataAt,
    healthDataVersion: existing.healthDataVersion,
    aiAt: give ? serverTimestamp() : null,
    aiVersion: give ? AI_CONSENT_VERSION : '',
    updatedAt: serverTimestamp(),
  })
  if (!give) batch.delete(doc(db, 'nutritionChats', uid))
  return batch.commit()
}

export interface PlanPromptInput {
  profile: NutritionProfileDoc
  week: { type: DayType }[]
  targets: Record<DayType, DayTargets> | null
  mealNames: string[]
  rules: DietRules
}

const ORG_TEXT: Record<string, Record<string, string>> = {
  cookingTime: { none: 'casi no cocina', short: 'menos de 15 minutos por comida', medium: '15 a 30 minutos por comida', long: 'más de 30 minutos' },
  budget: { low: 'ajustado', medium: 'medio', high: 'holgado' },
  eatsOut: { rarely: 'casi nunca', sometimes: 'a veces', often: 'a menudo', daily: 'a diario' },
}

/** Lo que la IA sabe de la persona (sin datos personales ni de salud). Lo usan el plan y el chat. */
export function profileContextLines(input: Omit<PlanPromptInput, 'rules'>): string[] {
  const { profile, week, targets, mealNames } = input
  const days = week
    .map((d, i) => {
      const t = targets?.[d.type]
      const goal = t ? `: ${t.kcal} kcal, ${t.protein} g proteína, ${t.carbs} g hidratos, ${t.fat} g grasa` : ''
      return `- ${WEEKDAYS[i]} (${label(DAY_TYPE_OPTIONS, d.type).toLowerCase()})${goal}`
    })
    .join('\n')
  const o = profile.organization
  return [
    `Objetivos: ${profile.goals.map((g) => label(GOAL_OPTIONS, g).toLowerCase()).join(', ') || 'rendimiento'}.`,
    `Comidas de cada día, en este orden: ${mealNames.join(', ')}.`,
    'Objetivo orientativo de cada día (ya calculado por la app):',
    days,
    profile.activity.trainingTime ? `Suele entrenar por la ${{ morning: 'mañana', midday: 'mediodía', afternoon: 'tarde', evening: 'noche', varies: 'variable' }[profile.activity.trainingTime]}.` : '',
    profile.food.preferences.length ? `Preferencias: ${profile.food.preferences.map((p) => label(PREFERENCE_OPTIONS, p)).join(', ')}.` : '',
    o.cookingTime ? `Tiempo para cocinar: ${ORG_TEXT.cookingTime[o.cookingTime]}.` : '',
    o.budget ? `Presupuesto: ${ORG_TEXT.budget[o.budget]}.` : '',
    o.eatsOut ? `Come fuera ${ORG_TEXT.eatsOut[o.eatsOut]}.` : '',
    o.portable ? 'Necesita comidas que se puedan llevar en táper.' : '',
    profile.food.favorites.length ? `Le gustan: ${profile.food.favorites.join(', ')}.` : '',
    profile.food.dislikes.length ? `No le gustan (evítalos): ${profile.food.dislikes.join(', ')}.` : '',
  ].filter(Boolean)
}

/** Quita líneas vacías repetidas. */
export const joinPrompt = (lines: string[]) => lines.filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n')

export function buildPlanPrompt(input: PlanPromptInput): { prompt: string; allowed: Food[] } {
  const allowed = allowedFoods(input.rules)
  const lines = [
    'Eres un dietista deportivo. Diseña una semana de comidas (lunes a domingo) para una persona que entrena.',
    '',
    ...profileContextLines(input),
    '',
    'Reglas:',
    '- Acércate al objetivo de cada día, sin superarlo en más de un 10 %.',
    '- Usa SOLO alimentos de la lista, por su id exacto, con la cantidad en gramos (en crudo cuando el nombre lo dice).',
    '- Más hidratos en días intensos y de competición; comidas ligeras y conocidas antes de competir.',
    '- Varía los platos durante la semana; cocina mediterránea y sencilla.',
    '- En "dish" pon el nombre del plato y en "notes" una preparación breve (máximo 200 caracteres).',
    '- Entre 1 y 8 alimentos por comida.',
    '',
    'Alimentos permitidos (id: nombre):',
    ...allowed.map((f) => `${f.id}: ${f.name}`),
  ]
  return { prompt: joinPrompt(lines), allowed }
}

/** Forma de la respuesta que se pide a la IA. */
export function planSchema(s: typeof Schema) {
  const item = s.object({ properties: { food: s.string(), grams: s.integer() } })
  const meal = s.object({ properties: { dish: s.string(), notes: s.string(), items: s.array({ items: item }) } })
  return s.object({ properties: { days: s.array({ items: s.object({ properties: { meals: s.array({ items: meal }) } }) }) } })
}

export interface AiPlanResponse {
  days?: { meals?: { dish?: string; notes?: string; items?: { food?: string; grams?: number }[] }[] }[]
}

/**
 * Convierte la respuesta de la IA en un plan válido: solo alimentos permitidos, cantidades razonables, las comidas de
 * la persona, y cada día ajustado a su objetivo de energía. Devuelve también cuántos alimentos se han descartado.
 */
export function planFromAi(res: AiPlanResponse, mealNames: string[], allowedIds: Set<string>, dayKcal: (day: number) => number | null): { week: PlanDay[]; dropped: number } {
  const days = res.days ?? []
  if (days.length < 7) throw new Error('La IA ha devuelto una semana incompleta. Vuelve a intentarlo.')
  let dropped = 0
  const week: PlanDay[] = days.slice(0, 7).map((d, di) => {
    const meals = mealNames.map((name, mi) => {
      const m = d.meals?.[mi]
      const items = (m?.items ?? [])
        .filter((it) => {
          const ok = typeof it.food === 'string' && allowedIds.has(it.food) && typeof it.grams === 'number' && it.grams > 0
          if (!ok) dropped++
          return ok
        })
        .slice(0, PLAN_LIMITS.items)
        .map((it) => ({ food: it.food!, grams: roundGrams(Math.min(it.grams!, 1000)) }))
      const notes = [m?.dish?.trim(), m?.notes?.trim()].filter(Boolean).join('. ').slice(0, PLAN_LIMITS.notes)
      return { name, items, notes }
    })
    const day: PlanDay = { meals }
    const target = dayKcal(di)
    const actual = dayMacros(day).kcal
    if (target && actual > 0) {
      // La IA calcula mal las cantidades: la app las ajusta para acercarse a la energía del día (sin pasarse de ±25 %).
      const k = Math.min(1.25, Math.max(0.75, target / actual))
      if (Math.abs(k - 1) > 0.03) for (const m of day.meals) m.items = m.items.map((it) => ({ ...it, grams: roundGrams(it.grams * k) }))
    }
    return day
  })
  if (week.every((d) => d.meals.every((m) => m.items.length === 0))) throw new Error('La IA no ha propuesto ningún alimento válido. Vuelve a intentarlo.')
  return { week, dropped }
}

/** Nombres de las comidas del plan (los de su plan actual o los de su cuestionario). */
export function mealNamesFor(profile: NutritionProfileDoc, current: PlanDay[] | null): string[] {
  const first = current?.[0]?.meals.map((m) => m.name)
  return first && first.length ? first : defaultMealNames(profile.food.mealsPerDay)
}

/** aiUsage/{uid}: cuántas veces ha usado hoy la IA. */
export interface AiUsageDoc {
  date: string
  plans: number
  meals: number
  /** Mensajes al chat (los documentos anteriores al chat no lo tienen). */
  chats?: number
}

/** Apunta un uso si queda cupo hoy. Devuelve false si ya no queda. */
export async function takeAiUsage(db: Firestore, uid: string, kind: keyof typeof AI_DAILY_LIMITS, today: string): Promise<boolean> {
  const ref = doc(db, 'aiUsage', uid)
  const snap = await getDoc(ref)
  const cur = snap.data() as AiUsageDoc | undefined
  const base = cur && cur.date === today ? { date: cur.date, plans: cur.plans, meals: cur.meals, chats: cur.chats ?? 0 } : { date: today, plans: 0, meals: 0, chats: 0 }
  if (base[kind] >= AI_DAILY_LIMITS[kind]) return false
  await setDoc(ref, { ...base, [kind]: base[kind] + 1, updatedAt: serverTimestamp() })
  return true
}

export function usageLeft(usage: AiUsageDoc | null, kind: keyof typeof AI_DAILY_LIMITS, today: string): number {
  const used = usage && usage.date === today ? (usage[kind] ?? 0) : 0
  return Math.max(0, AI_DAILY_LIMITS[kind] - used)
}

export const foodName = (id: string) => foodById(id)?.name ?? id

/** Para regenerar una sola comida: misma información, pero pidiendo solo esa comida. */
export function buildMealPrompt(input: PlanPromptInput, day: number, meal: number, current: PlanDay): { prompt: string; allowed: Food[] } {
  const { prompt, allowed } = buildPlanPrompt(input)
  const others = current.meals
    .filter((_, i) => i !== meal)
    .map((m) => `${m.name}: ${m.items.map((it) => `${foodName(it.food)} ${it.grams} g`).join(', ') || 'vacía'}`)
    .join('\n')
  const t = input.targets?.[input.week[day].type]
  const share = t ? Math.round(t.kcal / Math.max(1, current.meals.length)) : null
  const ask = [
    '',
    `AHORA SOLO: propón una alternativa para "${current.meals[meal].name}" del ${WEEKDAYS[day].toLowerCase()}, distinta de la actual.`,
    share ? `Que aporte unas ${share} kcal.` : '',
    others ? `El resto del día ya tiene:\n${others}` : '',
    'Responde con un único objeto: dish, notes e items.',
  ]
  return { prompt: prompt + '\n' + ask.filter(Boolean).join('\n'), allowed }
}

export function mealSchema(s: typeof Schema) {
  const item = s.object({ properties: { food: s.string(), grams: s.integer() } })
  return s.object({ properties: { dish: s.string(), notes: s.string(), items: s.array({ items: item }) } })
}

export type AiMealResponse = NonNullable<NonNullable<AiPlanResponse['days']>[number]['meals']>[number]

export function mealFromAi(res: AiMealResponse, name: string, allowedIds: Set<string>) {
  const items = (res.items ?? [])
    .filter((it) => typeof it.food === 'string' && allowedIds.has(it.food) && typeof it.grams === 'number' && it.grams > 0)
    .slice(0, PLAN_LIMITS.items)
    .map((it) => ({ food: it.food!, grams: roundGrams(Math.min(it.grams!, 1000)) }))
  if (!items.length) throw new Error('La IA no ha propuesto ningún alimento válido. Vuelve a intentarlo.')
  return { name, items, notes: [res.dish?.trim(), res.notes?.trim()].filter(Boolean).join('. ').slice(0, PLAN_LIMITS.notes) }
}
