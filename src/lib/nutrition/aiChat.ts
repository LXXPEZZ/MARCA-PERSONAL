import { deleteDoc, doc, serverTimestamp, setDoc, type Firestore, type Timestamp } from 'firebase/firestore'
import type { Schema } from 'firebase/ai'
import { profileContextLines, joinPrompt, foodName, type PlanPromptInput } from './aiPlan'
import { allowedFoods, normalize, textMatchesFood, checkFood, type DietRules } from './diet'
import { FOODS, type Food } from './foods'
import { WEEKDAYS } from './options'
import { PLAN_LIMITS, roundGrams, type PlanDay, type PlanItem, type PlanMeal } from './plan'

/**
 * Chat de Nutri AI: preguntas de alimentación deportiva y cambios en el plan con confirmación.
 *
 * Qué se envía a la IA: lo mismo que para el plan (sin nombre, edad, peso ni salud), el plan actual, los últimos
 * mensajes de la conversación y lo que escribe la persona. La IA puede proponer cambiar UNA comida; la app la
 * comprueba contra el perfil y la persona decide si se aplica.
 */

export const CHAT_LIMITS = { messages: 40, input: 600, reply: 2000, history: 10 }

/** Un cambio de comida propuesto por la IA, ya comprobado por la app. */
export interface ChatProposal {
  day: number
  meal: number
  mealName: string
  items: PlanItem[]
  notes: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'ai'
  text: string
  /** Milisegundos desde 1970. */
  at: number
  proposal: ChatProposal | null
  applied: boolean
}

/** nutritionChats/{uid}: la conversación de la persona (solo la ve ella). */
export interface NutritionChatDoc {
  messages: ChatMessage[]
  updatedAt: Timestamp
}

export interface ChatPromptInput extends PlanPromptInput {
  plan: PlanDay[] | null
  /** 0 = lunes. */
  today: number
  /** Nota sobre una competición próxima, si la hay. */
  competitionNote: string
  history: ChatMessage[]
  question: string
}

function planLines(plan: PlanDay[]): string[] {
  return plan.map((d, di) => {
    const meals = d.meals.map((m, mi) => `[${mi}] ${m.name}: ${m.items.map((it) => `${foodName(it.food)} ${it.grams} g`).join(', ') || 'vacía'}`)
    return `- ${WEEKDAYS[di]} (día ${di}): ${meals.join(' | ')}`
  })
}

export function buildChatPrompt(input: ChatPromptInput): { prompt: string; allowed: Food[] } {
  const allowed = allowedFoods(input.rules)
  const history = input.history.slice(-CHAT_LIMITS.history).map((m) => `${m.role === 'user' ? 'Persona' : 'Nutri AI'}: ${m.text}`)
  const lines = [
    'Eres Nutri AI, el asistente de nutrición deportiva de la app ALM Performance. Respondes en español, de tú, claro y breve (máximo 120 palabras, salvo que pida más detalle).',
    '',
    'Límites obligatorios:',
    '- Solo hablas de alimentación y nutrición deportiva: comidas, cantidades, hidratación, recuperación, qué comer antes, durante y después de entrenar o competir, y su plan. Si pregunta otra cosa, díselo con amabilidad y reconduce.',
    '- No diagnosticas enfermedades, no interpretas síntomas ni analíticas y no recomiendas medicamentos ni tratamientos. Si la consulta necesita valoración clínica (síntomas, enfermedad, embarazo, posible trastorno de la conducta alimentaria, pérdida de peso muy rápida, molestias digestivas que no se pasan), recomienda un dietista-nutricionista o un médico.',
    '- Suplementos: solo información general de los que tienen buena evidencia en deporte (creatina, cafeína, proteína en polvo, bebidas con electrolitos), recordando que lo consulte con un profesional. Nada peligroso ni prohibido en competición.',
    '- Nunca propongas dietas muy bajas en calorías, ayunos extremos ni saltarse comidas para compensar. La salud y el rendimiento van antes que la estética.',
    '- No inventes estudios, referencias ni cifras. Las cifras de la app son estimaciones orientativas: dilo si hace falta.',
    '- La persona puede tener alergias, intolerancias o restricciones que tú no conoces. Cuando sugieras alimentos, elige solo de la lista de alimentos permitidos. Si pregunta por uno que no está en la lista, dile que puede no encajar con su perfil y que lo compruebe en el buscador del Plan.',
    '- No pidas datos personales ni de salud. Si los cuenta, no los repitas.',
    '',
    'Cambios en el plan:',
    input.plan
      ? '- Si te pide cambiar una comida de su plan, rellena "change": day (0 = lunes … 6 = domingo), meal (número de la comida entre corchetes), dish (nombre del plato), notes (preparación breve, máximo 200 caracteres) e items (ids exactos de la lista y gramos en crudo). Mantén parecida la energía de esa comida salvo que pida otra cosa. En "reply" explica el cambio en una o dos frases: la app se lo enseñará y decidirá si lo aplica.'
      : '- Todavía no tiene plan semanal: no propongas cambios; puede crearlo en el apartado Plan.',
    '- Si no pide cambiar el plan, no rellenes "change". Como mucho un cambio (una comida) por respuesta.',
    '',
    'Sobre la persona:',
    ...profileContextLines(input),
    `Hoy es ${WEEKDAYS[input.today].toLowerCase()}.`,
    input.competitionNote,
    ...(input.plan ? ['', 'Su plan actual:', ...planLines(input.plan)] : []),
    '',
    'Alimentos permitidos (id: nombre):',
    ...allowed.map((f) => `${f.id}: ${f.name}`),
    '',
    ...(history.length ? ['Conversación reciente:', ...history] : []),
    `Persona: ${input.question}`,
  ]
  return { prompt: joinPrompt(lines.filter((l) => l !== undefined)), allowed }
}

export function chatSchema(s: typeof Schema) {
  const item = s.object({ properties: { food: s.string(), grams: s.integer() } })
  const change = s.object({ properties: { day: s.integer(), meal: s.integer(), dish: s.string(), notes: s.string(), items: s.array({ items: item }) } })
  return s.object({ properties: { reply: s.string(), change }, optionalProperties: ['change'] })
}

export interface AiChatResponse {
  reply?: string
  change?: { day?: number; meal?: number; dish?: string; notes?: string; items?: { food?: string; grams?: number }[] }
}

/** Convierte la respuesta de la IA: texto y, si lo hay, un cambio válido (solo alimentos permitidos). */
export function chatFromAi(res: AiChatResponse, plan: PlanDay[] | null, allowedIds: Set<string>): { text: string; proposal: ChatProposal | null } {
  const text = (res.reply ?? '').trim().slice(0, CHAT_LIMITS.reply)
  if (!text) throw new Error('La IA ha devuelto una respuesta vacía. Vuelve a intentarlo.')
  const c = res.change
  let proposal: ChatProposal | null = null
  if (c && plan && Number.isInteger(c.day) && Number.isInteger(c.meal)) {
    const day = c.day!
    const meal = c.meal!
    const target = plan[day]?.meals[meal]
    const items = (c.items ?? [])
      .filter((it) => typeof it.food === 'string' && allowedIds.has(it.food) && typeof it.grams === 'number' && it.grams > 0)
      .slice(0, PLAN_LIMITS.items)
      .map((it) => ({ food: it.food!, grams: roundGrams(Math.min(it.grams!, 1000)) }))
    if (target && items.length)
      proposal = { day, meal, mealName: target.name, items, notes: [c.dish?.trim(), c.notes?.trim()].filter(Boolean).join('. ').slice(0, PLAN_LIMITS.notes) }
  }
  return { text, proposal }
}

/** El plan con el cambio aplicado. Devuelve null si el plan ya no tiene esa comida. */
export function applyProposal(plan: PlanDay[], p: ChatProposal): PlanDay[] | null {
  if (!plan[p.day]?.meals[p.meal]) return null
  const meal: PlanMeal = { name: plan[p.day].meals[p.meal].name, items: p.items, notes: p.notes }
  return plan.map((d, i) => (i === p.day ? { meals: d.meals.map((m, j) => (j === p.meal ? meal : m)) } : d))
}

/** Palabras con las que se suele nombrar cada alérgeno en una receta (sin tildes). */
const ALLERGEN_WORDS: Record<string, string[]> = {
  gluten: ['gluten', 'trigo', 'cebada', 'centeno', 'espelta', 'seitan', 'cuscus', 'pasta', 'pan'],
  crustaceans: ['marisco', 'gamba', 'langostino', 'cangrejo', 'cigala', 'bogavante'],
  egg: ['huevo', 'tortilla', 'mayonesa'],
  fish: ['pescado', 'atun', 'salmon', 'merluza', 'bacalao', 'sardina', 'caballa', 'anchoa', 'boqueron', 'dorada', 'lubina'],
  peanut: ['cacahuete', 'mani'],
  soy: ['soja', 'tofu', 'edamame', 'tempeh'],
  milk: ['leche', 'yogur', 'queso', 'lacteo', 'kefir', 'nata', 'mantequilla', 'requeson', 'whey', 'suero'],
  nuts: ['fruto seco', 'nuez', 'almendra', 'avellana', 'anacardo', 'pistacho', 'macadamia'],
  celery: ['apio'],
  mustard: ['mostaza'],
  sesame: ['sesamo', 'tahini', 'hummus'],
  sulphites: ['sulfito'],
  lupin: ['altramuz'],
  molluscs: ['marisco', 'mejillon', 'almeja', 'calamar', 'pulpo', 'sepia', 'ostra', 'chipiron'],
}

const STOPWORDS = new Set(['con', 'sin', 'del', 'las', 'los', 'una', 'uno', 'para', 'por', 'que', 'mas', 'muy', 'tus', 'sus', 'como', 'cada', 'dia', 'antes', 'despues', 'entre', 'hasta', 'poco', 'algo', 'tipo', 'bien', 'plato', 'racion'])

/** Posición de la palabra (o grupo de palabras) en el texto, admitiendo plurales; -1 si no aparece. */
function findTerm(words: string[], term: string): number {
  const t = term.split(' ')
  const strip = (w: string) => w.replace(/ces$/, 'z').replace(/(es|s)$/, '')
  for (let i = 0; i + t.length <= words.length; i++) if (t.every((w, k) => words[i + k] === w || strip(words[i + k]) === strip(w))) return i
  return -1
}

/**
 * Aviso de seguridad: alimentos que menciona la respuesta y que pueden no encajar con el perfil. La IA no conoce las
 * alergias ni las restricciones, así que la app revisa su texto. Mejor avisar de más que de menos.
 */
export function restrictedMentions(text: string, rules: DietRules): string[] {
  const original = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const words = original.map(normalize)
  const found = new Set<string>()
  const add = (term: string) => {
    const i = findTerm(words, term)
    if (i >= 0) found.add(original.slice(i, i + term.split(' ').length).join(' '))
  }
  const h = rules.health
  if (h) {
    for (const a of h.allergies) {
      for (const w of ALLERGEN_WORDS[a.code] ?? []) add(w)
      if (a.code === 'other' && a.label) add(normalize(a.label))
    }
    const intol = new Set(h.intolerances.map((i) => i.code))
    if (intol.has('celiac') || intol.has('non_celiac_gluten')) for (const w of ALLERGEN_WORDS.gluten) add(w)
    if (intol.has('lactose')) for (const w of ['leche', 'yogur', 'queso', 'nata']) add(w)
    for (const i of h.intolerances) if (i.code === 'other' && i.label) add(normalize(i.label))
    for (const e of h.excluded) if (e) add(normalize(e))
  }
  // Restricciones (vegana, halal…): una palabra cuenta si todos los alimentos de la tabla que nombra están prohibidos.
  if (h?.restrictions.length) {
    const useful = (w: string) => w.length >= 4 && !STOPWORDS.has(w)
    for (let i = 0; i < words.length; i++) {
      const terms: [string, number][] = []
      if (useful(words[i])) terms.push([words[i], 1])
      if (i + 1 < words.length && useful(words[i]) && useful(words[i + 1])) terms.push([`${words[i]} ${words[i + 1]}`, 2])
      for (const [term, n] of terms) {
        const matches = FOODS.filter((f) => textMatchesFood(term, f))
        if (matches.length && matches.every((f) => checkFood(f, rules).blocked.length > 0)) found.add(original.slice(i, i + n).join(' '))
      }
    }
  }
  // Si «frutos secos» ya está, sobra «secos»: se quitan los términos contenidos en otros.
  const list = [...found]
  return list.filter((t) => !list.some((o) => o !== t && o.split(' ').includes(t))).slice(0, 6)
}

export function newMessage(role: ChatMessage['role'], text: string, proposal: ChatProposal | null = null): ChatMessage {
  return { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, role, text, at: Date.now(), proposal, applied: false }
}

/** Guarda la conversación (las últimas 40 líneas). */
export function saveChat(db: Firestore, uid: string, messages: ChatMessage[]) {
  return setDoc(doc(db, 'nutritionChats', uid), { messages: messages.slice(-CHAT_LIMITS.messages), updatedAt: serverTimestamp() })
}

export function clearChat(db: Firestore, uid: string) {
  return deleteDoc(doc(db, 'nutritionChats', uid))
}
