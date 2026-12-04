import { doc, serverTimestamp, setDoc, type Firestore, type Timestamp } from 'firebase/firestore'
import { FOOD_CATEGORY_LABELS, foodById, type FoodCategory } from './foods'
import type { PlanDay } from './plan'

/**
 * Lista de la compra (shoppingLists/{uid}): se crea con las cantidades del plan, agrupada por las secciones del súper.
 * La persona puede marcar, editar, quitar y añadir productos. Al rehacerla desde el plan se conservan los añadidos a mano.
 */

export type ShoppingCategory = FoodCategory | 'other'

export interface ShoppingItem {
  id: string
  /** Alimento de la tabla, o null si lo ha añadido la persona. */
  food: string | null
  name: string
  /** Cantidad en texto («1,2 kg», «2 paquetes»): editable. */
  qty: string
  category: ShoppingCategory
  checked: boolean
}

export interface ShoppingListDoc {
  items: ShoppingItem[]
  /** Días del plan (0 = lunes) con los que se calculó. */
  days: number[]
  updatedAt: Timestamp
}

export const SHOPPING_LIMITS = { items: 200, name: 60, qty: 30 }

export const SHOPPING_CATEGORY_LABELS: Record<ShoppingCategory, string> = { ...FOOD_CATEGORY_LABELS, other: 'Otros' }

/** Orden de las secciones, como se recorre un súper. */
export const SHOPPING_ORDER: ShoppingCategory[] = ['vegetables', 'fruit', 'meat', 'fish', 'eggs_dairy', 'grains', 'legumes', 'nuts', 'fats', 'pantry', 'drinks', 'supplements', 'other']

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

/** «850 g», «1,2 kg» y, si hay ración casera, «≈ 12 huevos». */
export function formatQty(foodId: string, grams: number): string {
  const amount = grams >= 1000 ? `${(Math.round(grams / 100) / 10).toLocaleString('es-ES')} kg` : `${Math.round(grams / 10) * 10 || Math.round(grams)} g`
  const unit = foodById(foodId)?.unit
  if (!unit) return amount
  const n = Math.ceil(grams / unit.grams)
  if (n < 1 || n > 60) return amount
  const plural = n > 1 && !unit.label.endsWith('s') ? (/[aeiou]$/.test(unit.label) ? 's' : 'es') : ''
  return `${amount} (≈ ${n} ${unit.label}${plural})`
}

/** Suma los gramos de cada alimento en los días elegidos. */
export function totalsFromPlan(week: PlanDay[], days: number[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const d of days)
    for (const m of week[d]?.meals ?? [])
      for (const it of m.items) totals.set(it.food, (totals.get(it.food) ?? 0) + it.grams)
  return totals
}

/** Lista nueva desde el plan. Conserva lo añadido a mano y lo ya marcado de la lista anterior. */
export function listFromPlan(week: PlanDay[], days: number[], previous: ShoppingItem[] = []): ShoppingItem[] {
  const checkedFoods = new Set(previous.filter((i) => i.checked && i.food).map((i) => i.food))
  const generated: ShoppingItem[] = [...totalsFromPlan(week, days)]
    .flatMap(([foodId, grams]) => {
      const food = foodById(foodId)
      if (!food) return []
      return [{ id: newId() + foodId.slice(0, 4), food: foodId, name: food.name, qty: formatQty(foodId, grams), category: food.category, checked: checkedFoods.has(foodId) }]
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const custom = previous.filter((i) => i.food == null)
  return [...generated, ...custom].slice(0, SHOPPING_LIMITS.items)
}

export function customItem(name: string, qty: string): ShoppingItem {
  return { id: newId(), food: null, name: name.trim().slice(0, SHOPPING_LIMITS.name), qty: qty.trim().slice(0, SHOPPING_LIMITS.qty), category: 'other', checked: false }
}

/** Productos agrupados por sección, en el orden del súper; sin secciones vacías. */
export function groupItems(items: ShoppingItem[]): { category: ShoppingCategory; label: string; items: ShoppingItem[] }[] {
  return SHOPPING_ORDER.map((category) => ({ category, label: SHOPPING_CATEGORY_LABELS[category], items: items.filter((i) => i.category === category) })).filter((g) => g.items.length)
}

/** Texto para mandar por mensaje o copiar (solo lo que falta por comprar). */
export function listAsText(items: ShoppingItem[]): string {
  return groupItems(items.filter((i) => !i.checked))
    .map((g) => `${g.label}\n${g.items.map((i) => `- ${i.name}${i.qty ? `: ${i.qty}` : ''}`).join('\n')}`)
    .join('\n\n')
}

export function saveShoppingList(db: Firestore, uid: string, items: ShoppingItem[], days: number[]) {
  return setDoc(doc(db, 'shoppingLists', uid), {
    items: items.slice(0, SHOPPING_LIMITS.items).map((i) => ({ ...i, name: i.name.slice(0, SHOPPING_LIMITS.name), qty: i.qty.slice(0, SHOPPING_LIMITS.qty) })),
    days,
    updatedAt: serverTimestamp(),
  })
}
