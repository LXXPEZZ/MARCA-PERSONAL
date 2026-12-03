import { FOODS, type Food } from './foods'
import { EU_ALLERGENS } from './options'
import type { NutritionHealthDoc } from './types'

/**
 * Qué alimentos puede comer cada persona según sus respuestas. Es la barrera de seguridad del plan: se aplica al
 * buscar alimentos, al cambiar uno por otro y antes de guardar, venga el plan de donde venga (a mano o de la IA).
 *
 * - Alergia: el alimento no se puede usar nunca.
 * - Intolerancia (celiaquía, gluten, lactosa): tampoco se ofrece.
 * - Restricción (vegana, halal…) y alimentos excluidos: tampoco.
 * - Lo que no gusta: se puede usar, pero se avisa (se evita si hay alternativa).
 */

export interface FoodCheck {
  /** Motivos por los que no se puede usar. Vacío = permitido. */
  blocked: string[]
  /** Avisos que no impiden usarlo. */
  warnings: string[]
}

type Health = Pick<NutritionHealthDoc, 'allergies' | 'intolerances' | 'restrictions' | 'excluded'>

export interface DietRules {
  health: Health | null
  dislikes: string[]
}

const ALLERGEN_LABEL = new Map(EU_ALLERGENS)

/** Minúsculas, sin tildes y sin espacios sobrantes, para comparar textos que escribe la persona. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Formas de una palabra sin el plural más común, para que «nueces» encuentre «nuez» y «tomates», «tomate». */
function forms(word: string): string[] {
  const out = [word]
  if (word.length > 4 && word.endsWith('ces')) out.push(word.slice(0, -3) + 'z')
  if (word.length > 4 && word.endsWith('es')) out.push(word.slice(0, -2))
  if (word.length > 3 && word.endsWith('s')) out.push(word.slice(0, -1))
  return out
}

const sameWord = (a: string, b: string) => forms(a).some((x) => forms(b).includes(x))

/** Palabras que agrupan alimentos («marisco», «carne roja»…) y a qué etiquetas o alérgenos equivalen. */
const GROUP_WORDS: [string, (f: Food) => boolean][] = [
  ['carne roja', (f) => f.tags.includes('redmeat')],
  ['carne', (f) => f.tags.includes('meat')],
  ['cerdo', (f) => f.tags.includes('pork')],
  ['embutido', (f) => f.tags.includes('processed') && f.tags.includes('meat')],
  ['fiambre', (f) => f.tags.includes('processed') && f.tags.includes('meat')],
  ['ave', (f) => f.tags.includes('poultry')],
  ['pescado azul', (f) => f.tags.includes('oily_fish')],
  ['pescado blanco', (f) => f.tags.includes('white_fish')],
  ['pescado', (f) => f.tags.includes('fish')],
  ['marisco', (f) => f.tags.includes('shellfish')],
  ['lacteo', (f) => f.tags.includes('dairy')],
  ['huevo', (f) => f.allergens.includes('egg')],
  ['gluten', (f) => f.allergens.includes('gluten')],
  ['fruto seco', (f) => f.allergens.includes('nuts') || f.allergens.includes('peanut')],
  ['legumbre', (f) => f.category === 'legumes'],
  ['soja', (f) => f.allergens.includes('soy')],
  ['azucar', (f) => f.id === 'azucar'],
]

/** ¿El texto que escribió la persona («nueces», «carne roja», «brócoli») se refiere a este alimento? */
export function textMatchesFood(text: string, food: Food): boolean {
  const t = normalize(text)
  if (t.length < 3) return false
  const words = t.split(' ')
  for (const [group, test] of GROUP_WORDS) {
    const g = group.split(' ')
    if (g.length === words.length && g.every((w, i) => sameWord(w, words[i])) && test(food)) return true
  }
  const nameWords = normalize(food.name).split(/[\s,()]+/).filter(Boolean)
  // Todas las palabras del texto tienen que aparecer en el nombre (así «pan» no coincide con «panceta»).
  return words.every((w) => nameWords.some((n) => sameWord(w, n)))
}

const RESTRICTION_BLOCKS: Record<string, (f: Food) => boolean> = {
  vegan: (f) =>
    f.tags.some((t) => ['meat', 'fish', 'shellfish', 'egg', 'dairy', 'honey'].includes(t)) ||
    f.allergens.some((a) => ['milk', 'egg', 'fish', 'crustaceans', 'molluscs'].includes(a)),
  vegetarian: (f) => f.tags.some((t) => ['meat', 'fish', 'shellfish'].includes(t)),
  pescatarian: (f) => f.tags.includes('meat'),
  no_pork: (f) => f.tags.includes('pork'),
  halal: (f) => f.tags.includes('pork'),
  kosher: (f) => f.tags.includes('pork') || f.tags.includes('shellfish'),
}

const RESTRICTION_TEXT: Record<string, string> = {
  vegan: 'No es apto para una dieta vegana.',
  vegetarian: 'No es apto para una dieta vegetariana.',
  pescatarian: 'No es apto para una dieta pescetariana.',
  no_pork: 'Lleva cerdo.',
  halal: 'Lleva cerdo (no halal).',
  kosher: 'No es kosher (cerdo o marisco).',
}

/** Comprueba un alimento contra el perfil de la persona. */
export function checkFood(food: Food, rules: DietRules): FoodCheck {
  const blocked: string[] = []
  const warnings: string[] = []
  const h = rules.health
  if (h) {
    for (const a of h.allergies) {
      if (a.code === 'other') {
        if (a.label && textMatchesFood(a.label, food)) blocked.push(`Tienes alergia a ${a.label}.`)
      } else if (food.allergens.includes(a.code)) {
        blocked.push(`Contiene ${ALLERGEN_LABEL.get(a.code)?.toLowerCase() ?? a.code}, al que tienes alergia.`)
      }
    }
    const intol = new Set(h.intolerances.map((i) => i.code))
    if ((intol.has('celiac') || intol.has('non_celiac_gluten')) && food.allergens.includes('gluten')) blocked.push('Lleva gluten.')
    if (intol.has('lactose') && food.tags.includes('lactose')) blocked.push('Lleva lactosa.')
    for (const i of h.intolerances)
      if (i.code === 'other' && i.label && textMatchesFood(i.label, food)) blocked.push(`Tienes intolerancia a ${i.label}.`)
    for (const r of h.restrictions) if (RESTRICTION_BLOCKS[r]?.(food)) blocked.push(RESTRICTION_TEXT[r])
    for (const e of h.excluded) if (textMatchesFood(e, food)) blocked.push(`Has elegido no tomar ${e}.`)
    if (h.restrictions.includes('halal') && food.tags.includes('meat') && !food.tags.includes('pork'))
      warnings.push('Compra la carne con certificado halal.')
    if (h.restrictions.includes('kosher') && food.tags.includes('meat')) warnings.push('Compra la carne con certificado kosher.')
    if (food.tags.includes('packaged') && h.allergies.length > 0) warnings.push('Producto envasado: revisa la etiqueta, también las trazas.')
  }
  for (const d of rules.dislikes) if (textMatchesFood(d, food)) warnings.push(`Has dicho que no te gusta ${d}.`)
  return { blocked: [...new Set(blocked)], warnings: [...new Set(warnings)] }
}

/** Alimentos que se pueden usar, en el orden de la tabla. */
export function allowedFoods(rules: DietRules): Food[] {
  return FOODS.filter((f) => checkFood(f, rules).blocked.length === 0)
}

/** Intolerancias que la app no puede filtrar sola, para avisar de ellas. */
export function unfilteredIntolerances(health: Health | null): string[] {
  const known = new Set(['celiac', 'non_celiac_gluten', 'lactose'])
  return (health?.intolerances ?? []).filter((i) => !known.has(i.code) && i.code !== 'other').map((i) => i.code)
}
