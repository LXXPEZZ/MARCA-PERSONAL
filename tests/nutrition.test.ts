// Cálculos de ALM Nutrition (sin Firestore): estimaciones, filtro de seguridad, tabla de alimentos y plan.
import { describe, expect, it } from 'vitest'
import { allowedFoods, checkFood, textMatchesFood, type DietRules } from '../src/lib/nutrition/diet'
import { FOODS, foodById } from '../src/lib/nutrition/foods'
import { EU_ALLERGENS } from '../src/lib/nutrition/options'
import { blockedInPlan, dayMacros, emptyWeek, itemMacros, roundGrams, swapOptions } from '../src/lib/nutrition/plan'
import { buildPlanPrompt, mealFromAi, planFromAi } from '../src/lib/nutrition/aiPlan'
import { average, daysAgo, emptyLog, isEmptyLog, lastDays, roundWater, weekTrend, type LogFields } from '../src/lib/nutrition/tracking'
import { customItem, groupItems, listAsText, listFromPlan, totalsFromPlan } from '../src/lib/nutrition/shopping'
import { applyProposal, buildChatPrompt, chatFromAi, newMessage, restrictedMentions } from '../src/lib/nutrition/aiChat'
import { computeTargets, dayTypeOn, energyPlanFor, leanMassFrom, type TargetInput } from '../src/lib/nutrition/targets'

const health = (patch: Partial<NonNullable<DietRules['health']>> = {}): DietRules['health'] => ({
  allergies: [],
  intolerances: [],
  restrictions: [],
  excluded: [],
  ...patch,
})

const athlete: TargetInput = {
  sex: 'male',
  age: 28,
  weightKg: 75,
  heightCm: 180,
  leanMassKg: null,
  dailyActivity: 'moderate',
  goals: ['performance'],
  sessionMinutes: 60,
}

describe('tabla de alimentos', () => {
  it('ids únicos, valores plausibles y alérgenos de la lista de la UE', () => {
    const codes = new Set(EU_ALLERGENS.map(([c]) => c))
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length)
    for (const f of FOODS) {
      expect(f.kcal).toBeGreaterThanOrEqual(0)
      expect(f.kcal).toBeLessThanOrEqual(900)
      expect(f.protein + f.carbs + f.fat).toBeLessThanOrEqual(101)
      for (const a of f.allergens) expect(codes.has(a)).toBe(true)
      expect(f.source).toMatch(/^USDA SR28 \d{5}$/)
    }
    // Comprobación de valores contra la fuente.
    expect(foodById('pechuga_pollo')).toMatchObject({ kcal: 120, protein: 22.5 })
    expect(foodById('copos_avena')?.allergens).toContain('gluten')
    expect(foodById('hummus')?.allergens).toContain('sesame')
  })
})

describe('estimaciones por tipo de día', () => {
  it('Mifflin-St Jeor, más energía y más hidratos cuanto más exigente es el día', () => {
    const r = computeTargets(athlete)
    if (!r.ok) throw new Error('sin datos')
    expect(r.method).toBe('mifflin')
    expect(r.bmr).toBe(1740) // 10·75 + 6,25·180 − 5·28 + 5
    expect(r.byType.rest.kcal).toBeLessThan(r.byType.light.kcal)
    expect(r.byType.light.kcal).toBeLessThan(r.byType.intense.kcal)
    expect(r.byType.intense.kcal).toBeLessThan(r.byType.competition.kcal)
    expect(r.byType.intense.carbs).toBe(450) // 6 g/kg
    expect(r.byType.rest.protein).toBe(120) // 1,6 g/kg
    for (const t of Object.values(r.byType)) {
      const fatShare = (t.fat * 9) / t.kcal
      expect(fatShare).toBeGreaterThanOrEqual(0.19)
      expect(fatShare).toBeLessThanOrEqual(0.36)
    }
  })

  it('Cunningham con masa magra; déficit sin bajar del gasto en reposo; sin déficit en menores', () => {
    const lean = computeTargets({ ...athlete, leanMassKg: 65 })
    expect(lean.ok && lean.method).toBe('cunningham')
    expect(lean.ok && lean.bmr).toBe(500 + 22 * 65)
    const cut = computeTargets({ ...athlete, goals: ['fat_loss'] })
    const keep = computeTargets(athlete)
    if (!cut.ok || !keep.ok) throw new Error('sin datos')
    expect(cut.byType.rest.kcal).toBeLessThan(keep.byType.rest.kcal)
    expect(cut.byType.competition.kcal).toBe(keep.byType.competition.kcal)
    expect(cut.byType.rest.protein).toBe(150) // 2 g/kg
    for (const t of Object.values(cut.byType)) expect(t.kcal).toBeGreaterThanOrEqual(cut.bmr - 10)
    const teen = computeTargets({ ...athlete, age: 16, goals: ['fat_loss'] })
    expect(teen.ok && teen.energyPlan).toBe('maintenance')
    expect(energyPlanFor(['fat_loss', 'muscle_gain'])).toBe('recomposition')
  })

  it('pide los datos que faltan y avisa de lo que supone', () => {
    expect(computeTargets({ ...athlete, weightKg: null, age: null })).toEqual({ ok: false, missing: ['peso', 'fecha de nacimiento'] })
    const r = computeTargets({ ...athlete, sex: '', sessionMinutes: null, dailyActivity: '' })
    expect(r.ok && r.notes.length).toBe(3)
  })

  it('masa magra de la última medición y tipo de día con competiciones', () => {
    const m = { weightKg: 80, heightCm: 180, waistCm: null, hipCm: null, skinfolds: {} as never, scaleFatPercent: 15 }
    expect(leanMassFrom(m, 'male', 30)).toBeCloseTo(68)
    const week = Array.from({ length: 7 }, (_, i) => ({ type: i === 0 ? ('intense' as const) : ('rest' as const) }))
    expect(dayTypeOn(new Date(2026, 11, 7), week, [])).toBe('intense') // lunes
    expect(dayTypeOn(new Date(2026, 11, 8), week, [{ date: '2026-12-08' }])).toBe('competition')
  })
})

describe('filtro de seguridad', () => {
  it('una alergia bloquea todo lo que contiene ese alérgeno', () => {
    const rules: DietRules = { health: health({ allergies: [{ code: 'peanut', label: '', severity: 'severe' }] }), dislikes: [] }
    expect(checkFood(foodById('crema_cacahuete')!, rules).blocked).toHaveLength(1)
    expect(checkFood(foodById('almendras')!, rules).blocked).toHaveLength(0)
    expect(allowedFoods(rules).some((f) => f.allergens.includes('peanut'))).toBe(false)
  })

  it('celiaquía, lactosa, restricciones y alimentos excluidos', () => {
    const rules: DietRules = {
      health: health({ intolerances: [{ code: 'celiac', label: '' }, { code: 'lactose', label: '' }], restrictions: ['vegetarian'], excluded: ['carne roja', 'Brócoli'] }),
      dislikes: ['espinacas'],
    }
    const allowed = allowedFoods(rules)
    expect(allowed.some((f) => f.allergens.includes('gluten'))).toBe(false)
    expect(allowed.some((f) => f.tags.includes('lactose'))).toBe(false)
    expect(allowed.some((f) => f.tags.includes('meat') || f.tags.includes('fish'))).toBe(false)
    expect(allowed.find((f) => f.id === 'brocoli')).toBeUndefined()
    // El queso curado apenas tiene lactosa: no se bloquea por lactosa.
    expect(allowed.find((f) => f.id === 'queso_curado')).toBeDefined()
    // Lo que no gusta no se bloquea, solo se avisa.
    expect(checkFood(foodById('espinacas')!, rules)).toEqual({ blocked: [], warnings: ['Has dicho que no te gusta espinacas.'] })
    const vegan: DietRules = { health: health({ restrictions: ['vegan'] }), dislikes: [] }
    expect(allowedFoods(vegan).some((f) => f.allergens.includes('milk') || f.allergens.includes('egg') || f.tags.includes('honey'))).toBe(false)
  })

  it('el texto libre encuentra plurales y grupos sin falsos positivos', () => {
    expect(textMatchesFood('nueces', foodById('nueces')!)).toBe(true)
    expect(textMatchesFood('tomates', foodById('tomate')!)).toBe(true)
    expect(textMatchesFood('marisco', foodById('mejillones')!)).toBe(true)
    expect(textMatchesFood('frutos secos', foodById('cacahuetes')!)).toBe(true)
    expect(textMatchesFood('pan', foodById('pasta')!)).toBe(false)
    expect(textMatchesFood('pollo', foodById('pechuga_pavo')!)).toBe(false)
  })
})

describe('plan', () => {
  it('suma macros y cambia un alimento por un equivalente permitido', () => {
    expect(itemMacros({ food: 'arroz_blanco', grams: 80 }).carbs).toBeCloseTo(64)
    const week = emptyWeek(5)
    expect(week[0].meals.map((m) => m.name)).toEqual(['Desayuno', 'Media mañana', 'Comida', 'Merienda', 'Cena'])
    week[0].meals[2].items = [
      { food: 'pechuga_pollo', grams: 150 },
      { food: 'arroz_blanco', grams: 80 },
    ]
    expect(Math.round(dayMacros(week[0]).kcal)).toBe(472) // 180 + 292
    const rules: DietRules = { health: health({ restrictions: ['no_pork'] }), dislikes: [] }
    const swaps = swapOptions({ food: 'pechuga_pollo', grams: 150 }, rules)
    expect(swaps.length).toBeGreaterThan(0)
    expect(swaps.every((s) => s.food.category === 'meat' && !s.food.tags.includes('pork'))).toBe(true)
    const turkey = swaps.find((s) => s.food.id === 'pechuga_pavo')!
    expect(turkey.grams).toBe(145) // 33,75 g de proteína ÷ 23,34 g/100 g
    expect(roundGrams(7.4)).toBe(7)
  })

  it('detecta alimentos que dejaron de encajar con el perfil', () => {
    const week = emptyWeek(3)
    week[2].meals[0].items = [{ food: 'yogur_natural', grams: 125 }]
    const rules: DietRules = { health: health({ allergies: [{ code: 'milk', label: '', severity: 'mild' }] }), dislikes: [] }
    expect(blockedInPlan(week, rules)).toMatchObject([{ day: 2, meal: 0, item: 0 }])
  })
})

describe('Nutri AI: plan', () => {
  const profile = {
    base: {},
    weightTrend: 'stable',
    targetWeightKg: null,
    goals: ['performance'],
    activity: { sessionMinutes: 60, trainingTime: 'afternoon', competes: true },
    food: { mealsPerDay: 3, mealTimes: '', favorites: ['salmón'], dislikes: ['brócoli'], preferences: ['mediterranean'] },
    organization: { cookingTime: 'short', budget: 'medium', whoCooks: 'me', eatsOut: 'rarely', portable: true },
    habits: { waterLiters: 2, hunger: 3, satiety: 3, otherHabits: '' },
    step: 6,
    completedAt: null,
    updatedAt: null,
  } as never
  const week = Array.from({ length: 7 }, (_, i) => ({ type: i === 5 ? ('competition' as const) : ('light' as const) }))
  const targets = (() => {
    const r = computeTargets(athlete)
    if (!r.ok) throw new Error('sin datos')
    return r.byType
  })()

  it('el mensaje solo lleva alimentos permitidos y ningún dato de salud', () => {
    const rules: DietRules = { health: health({ allergies: [{ code: 'peanut', label: '', severity: 'severe' }], restrictions: ['vegetarian'] }), dislikes: ['brócoli'] }
    const { prompt, allowed } = buildPlanPrompt({ profile, week, targets, mealNames: ['Desayuno', 'Comida', 'Cena'], rules })
    expect(prompt).not.toMatch(/cacahuete|alergi|vegetarian/i)
    expect(prompt).not.toMatch(/pechuga_pollo/)
    expect(prompt).toContain('almendras: Almendras crudas')
    expect(prompt).toContain('Sábado (competición)')
    expect(prompt).toContain('No le gustan (evítalos): brócoli')
    expect(allowed.some((f) => f.allergens.includes('peanut') || f.tags.includes('meat'))).toBe(false)
  })

  it('la respuesta se limpia: fuera lo no permitido, comidas de la persona y cantidades ajustadas a su energía', () => {
    const res = {
      days: Array.from({ length: 7 }, () => ({
        meals: [
          { dish: 'Avena con plátano', notes: 'Templada', items: [{ food: 'copos_avena', grams: 60 }, { food: 'platano', grams: 120 }, { food: 'crema_cacahuete', grams: 20 }] },
          { dish: 'Lentejas', notes: '', items: [{ food: 'lentejas', grams: 80 }, { food: 'inventado', grams: 50 }] },
          { dish: 'Tortilla', notes: '', items: [{ food: 'huevo', grams: 100 }] },
          { dish: 'Sobra', notes: '', items: [{ food: 'manzana', grams: 180 }] },
        ],
      })),
    }
    const allowedIds = new Set(['copos_avena', 'platano', 'lentejas', 'huevo', 'manzana'])
    const { week: w, dropped } = planFromAi(res, ['Desayuno', 'Comida', 'Cena'], allowedIds, () => 2000)
    expect(dropped).toBe(14) // cacahuete e inventado, 7 días
    expect(w).toHaveLength(7)
    expect(w[0].meals.map((m) => m.name)).toEqual(['Desayuno', 'Comida', 'Cena'])
    expect(w[0].meals[0].notes).toBe('Avena con plátano. Templada')
    // 1072 kcal → ajuste máximo del 25 %
    expect(w[0].meals[0].items[0].grams).toBe(75)
    expect(() => planFromAi({ days: [] }, ['Comida'], allowedIds, () => null)).toThrow(/incompleta/)
    expect(() => mealFromAi({ items: [{ food: 'x', grams: 10 }] }, 'Cena', allowedIds)).toThrow(/ningún alimento/)
    expect(mealFromAi({ dish: 'Ensalada', items: [{ food: 'manzana', grams: 151 }] }, 'Cena', allowedIds)).toEqual({ name: 'Cena', items: [{ food: 'manzana', grams: 150 }], notes: 'Ensalada' })
  })

  describe('chat', () => {
    const plan = emptyWeek(3)
    plan[1].meals[2].items = [{ food: 'merluza', grams: 150 }]
    const rules: DietRules = { health: health({ allergies: [{ code: 'nuts', label: '', severity: 'severe' }], restrictions: ['vegetarian'] }), dislikes: [] }

    it('el mensaje lleva plan, conversación y pregunta, pero ningún dato de salud ni alimento prohibido', () => {
      const history = [newMessage('user', '¿Qué desayuno?'), newMessage('ai', 'Avena con fruta.')]
      const { prompt, allowed } = buildChatPrompt({
        profile, week, targets, mealNames: ['Desayuno', 'Comida', 'Cena'], rules, plan, today: 1, competitionNote: 'Compite dentro de 4 días (sábado).', history, question: '¿Y para cenar?',
      })
      expect(prompt).toContain('Martes (día 1): [0] Desayuno: vacía | [1] Comida: vacía | [2] Cena: Merluza o pescadilla (en crudo) 150 g')
      expect(prompt).toContain('Persona: ¿Qué desayuno?\nNutri AI: Avena con fruta.\nPersona: ¿Y para cenar?')
      expect(prompt).toContain('Hoy es martes.')
      expect(prompt).toContain('No diagnosticas')
      expect(prompt).not.toMatch(/vegetarian|frutos de cáscara|alergia a/i)
      expect(allowed.some((f) => f.allergens.includes('nuts') || f.tags.includes('meat') || f.tags.includes('fish'))).toBe(false)
      const noPlan = buildChatPrompt({ profile, week, targets, mealNames: ['Desayuno'], rules, plan: null, today: 0, competitionNote: '', history: [], question: 'Hola' })
      expect(noPlan.prompt).toContain('no propongas cambios')
    })

    it('el cambio propuesto se comprueba y solo se aplica a una comida que existe', () => {
      const allowedIds = new Set(['huevo', 'patata', 'tomate'])
      const res = { reply: ' Te propongo una tortilla. ', change: { day: 1, meal: 2, dish: 'Tortilla de patata', notes: 'Al horno', items: [{ food: 'huevo', grams: 120 }, { food: 'patata', grams: 201 }, { food: 'merluza', grams: 100 }] } }
      const { text, proposal } = chatFromAi(res, plan, allowedIds)
      expect(text).toBe('Te propongo una tortilla.')
      expect(proposal).toEqual({ day: 1, meal: 2, mealName: 'Cena', items: [{ food: 'huevo', grams: 120 }, { food: 'patata', grams: 200 }], notes: 'Tortilla de patata. Al horno' })
      const next = applyProposal(plan, proposal!)!
      expect(next[1].meals[2].items).toHaveLength(2)
      expect(next[1].meals[0]).toEqual(plan[1].meals[0])
      expect(plan[1].meals[2].items[0].food).toBe('merluza') // el original no cambia
      expect(chatFromAi({ reply: 'Hola', change: { day: 9, meal: 0, items: [{ food: 'huevo', grams: 50 }] } }, plan, allowedIds).proposal).toBeNull()
      expect(chatFromAi({ reply: 'Hola', change: { day: 0, meal: 0, items: [] } }, plan, allowedIds).proposal).toBeNull()
      expect(chatFromAi({ reply: 'Hola', change: { day: 0, meal: 0, items: [{ food: 'huevo', grams: 50 }] } }, null, allowedIds).proposal).toBeNull()
      expect(() => chatFromAi({ reply: '  ' }, plan, allowedIds)).toThrow(/vacía/)
      expect(applyProposal(emptyWeek(1), proposal!)).toBeNull()
    })

    it('avisa si la respuesta menciona algo que no encaja con el perfil, sin falsos avisos', () => {
      expect(restrictedMentions('Un puñado de almendras y yogur con nueces.', rules)).toEqual(expect.arrayContaining(['almendras', 'nueces']))
      expect(restrictedMentions('Cena pollo a la plancha con aceite de oliva.', rules)).toEqual(['pollo'])
      expect(restrictedMentions('Avena con plátano y aceite de oliva.', rules)).toEqual([])
      const lactose: DietRules = { health: health({ intolerances: [{ code: 'lactose', label: '' }] }), dislikes: [] }
      expect(restrictedMentions('Un vaso de leche y queso fresco.', lactose)).toEqual(['leche', 'queso'])
      expect(restrictedMentions('Lo que quieras.', { health: null, dislikes: [] })).toEqual([])
    })
  })
})

describe('Mi seguimiento', () => {
  const today = new Date(2026, 11, 14, 10) // lunes 14/12/2026
  const log = (date: string, patch: Partial<LogFields> = {}): LogFields => ({ ...emptyLog(date), ...patch })

  it('fechas, medias y tendencia de la semana', () => {
    expect(daysAgo(0, today)).toBe('2026-12-14')
    expect(daysAgo(14, today)).toBe('2026-11-30')
    const logs = [
      log('2026-12-14', { adherence: 100, waterLiters: 2.5, hunger: 3 }),
      log('2026-12-12', { adherence: 50, waterLiters: 1.5 }),
      log('2026-12-05', { adherence: 25, waterLiters: 1 }),
    ]
    expect(average(logs, 'adherence')).toBeCloseTo(58.33, 1)
    expect(average(logs, 'satiety')).toBeNull()
    const days = lastDays(logs, 14, today)
    expect(days).toHaveLength(14)
    expect(days[13]).toEqual({ date: '2026-12-14', log: logs[0] })
    expect(days[0].date).toBe('2026-12-01')
    expect(weekTrend(logs, 'adherence', today)).toEqual({ now: 75, before: 25 })
    expect(roundWater(1.37)).toBe(1.25)
    expect(roundWater(12)).toBe(10)
    expect(isEmptyLog(log('2026-12-14', { notes: '  ' }))).toBe(true)
    expect(isEmptyLog(log('2026-12-14', { adherence: 0 }))).toBe(false)
  })
})

describe('lista de la compra', () => {
  it('suma el plan por alimento y días, con raciones, y conserva lo añadido a mano', () => {
    const week = emptyWeek(2)
    week[0].meals[0].items = [{ food: 'huevo', grams: 120 }, { food: 'copos_avena', grams: 60 }]
    week[1].meals[1].items = [{ food: 'huevo', grams: 120 }, { food: 'arroz_blanco', grams: 900 }]
    week[2].meals[1].items = [{ food: 'arroz_blanco', grams: 300 }]
    expect(totalsFromPlan(week, [0, 1]).get('huevo')).toBe(240)
    const prev = [customItem('Papel de cocina', '2 rollos'), { ...customItem('x', ''), food: 'huevo', checked: true }]
    const list = listFromPlan(week, [0, 1, 2], prev)
    const egg = list.find((i) => i.food === 'huevo')!
    expect(egg.qty).toBe('240 g (≈ 5 huevos)')
    expect(egg.checked).toBe(true) // ya lo había marcado
    expect(list.find((i) => i.food === 'arroz_blanco')!.qty).toMatch(/^1,2 kg/)
    expect(list.filter((i) => i.food == null).map((i) => i.name)).toEqual(['Papel de cocina'])
    const groups = groupItems(list)
    expect(groups[0].category).not.toBe('other')
    expect(groups[groups.length - 1].label).toBe('Otros')
    const text = listAsText(list)
    expect(text).toContain('- Papel de cocina: 2 rollos')
    expect(text).not.toContain('Huevo') // marcado = ya comprado
  })
})
