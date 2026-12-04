import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Icon } from '../../../components/ui/Icon'
import { checkFood, type DietRules } from '../../../lib/nutrition/diet'
import { foodById } from '../../../lib/nutrition/foods'
import { PLAN_LIMITS, itemMacros, mealMacros, swapOptions, type PlanItem, type PlanMeal } from '../../../lib/nutrition/plan'
import { FoodPicker } from './FoodPicker'
import { fmt, unitHint } from './model'

export function MacroLine({ kcal, protein, carbs, fat }: { kcal: number; protein: number; carbs: number; fat: number }) {
  return (
    <span className="text-xs text-faint">
      {fmt(kcal)} kcal · P {fmt(protein)} g · H {fmt(carbs)} g · G {fmt(fat)} g
    </span>
  )
}

/** Una comida del plan: alimentos con sus gramos, cambiar por un equivalente, añadir y notas. */
export function MealCard({
  meal,
  rules,
  onChange,
  onRemove,
  onAiRegenerate,
}: {
  meal: PlanMeal
  rules: DietRules
  onChange: (m: PlanMeal) => void
  onRemove: () => void
  /** Solo si Nutri AI está activado. */
  onAiRegenerate?: () => Promise<void>
}) {
  const [picking, setPicking] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState('')
  const [swapping, setSwapping] = useState<number | null>(null)
  const total = mealMacros(meal)

  const setItem = (i: number, item: PlanItem) => onChange({ ...meal, items: meal.items.map((x, j) => (j === i ? item : x)) })
  const removeItem = (i: number) => onChange({ ...meal, items: meal.items.filter((_, j) => j !== i) })

  return (
    <Card className="flex flex-col gap-3 !p-4 sm:!p-5">
      <div className="flex items-start gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Nombre de la comida</span>
          <input
            value={meal.name}
            maxLength={PLAN_LIMITS.mealName}
            onChange={(e) => onChange({ ...meal, name: e.target.value })}
            className="w-full rounded-lg border border-transparent bg-transparent px-1 font-display text-lg font-bold hover:border-line focus:border-accent focus:outline-none"
          />
          <span className="block px-1">
            <MacroLine {...total} />
          </span>
        </label>
        <button type="button" onClick={onRemove} aria-label={`Quitar ${meal.name}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-faint hover:bg-raised hover:text-danger">
          <Icon name="trash" size={18} />
        </button>
      </div>

      {meal.items.length > 0 && (
        <ul className="flex flex-col divide-y divide-line">
          {meal.items.map((item, i) => {
            const food = foodById(item.food)
            const m = itemMacros(item)
            const warnings = food ? checkFood(food, rules).warnings : []
            return (
              <li key={`${item.food}-${i}`} className="flex flex-col gap-2 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{food?.name ?? 'Alimento no disponible'}</p>
                    <MacroLine {...m} />
                    {warnings.map((w) => (
                      <p key={w} className="text-xs text-accent">
                        {w}
                      </p>
                    ))}
                  </div>
                  <label className="flex shrink-0 flex-col items-end">
                    <span className="flex items-center gap-1">
                      <GramsInput value={item.grams} label={`Gramos de ${food?.name ?? 'alimento'}`} onChange={(g) => setItem(i, { ...item, grams: g })} />
                      <span className="text-sm text-muted">g</span>
                    </span>
                    <span className="text-[11px] text-faint">{unitHint(food, item.grams)}</span>
                  </label>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setSwapping(swapping === i ? null : i)} aria-expanded={swapping === i}>
                    <Icon name="history" size={16} /> Cambiar
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => removeItem(i)} aria-label={`Quitar ${food?.name ?? 'alimento'}`}>
                    <Icon name="close" size={16} /> Quitar
                  </Button>
                </div>
                {swapping === i && (
                  <SwapList
                    item={item}
                    rules={rules}
                    onPick={(next) => {
                      setItem(i, next)
                      setSwapping(null)
                    }}
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}

      {picking ? (
        <FoodPicker
          rules={rules}
          onClose={() => setPicking(false)}
          onPick={(food) => {
            onChange({ ...meal, items: [...meal.items, { food: food.id, grams: food.unit?.grams ?? 100 }] })
            setPicking(false)
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {meal.items.length < PLAN_LIMITS.items && (
            <Button variant="secondary" size="sm" onClick={() => setPicking(true)}>
              <Icon name="plus" size={16} /> Añadir alimento
            </Button>
          )}
          {onAiRegenerate && (
            <Button
              variant="ghost"
              size="sm"
              loading={aiBusy}
              onClick={async () => {
                setAiBusy(true)
                setAiError('')
                try {
                  await onAiRegenerate()
                } catch (err) {
                  setAiError(err instanceof Error ? err.message : 'La IA no ha podido responder.')
                } finally {
                  setAiBusy(false)
                }
              }}
            >
              <Icon name="chat" size={16} /> {aiBusy ? 'Pensando…' : 'Otra propuesta con IA'}
            </Button>
          )}
        </div>
      )}
      {aiError && <p className="text-sm text-danger">{aiError}</p>}

      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-faint">Preparación y notas</span>
        <textarea
          value={meal.notes}
          maxLength={PLAN_LIMITS.notes}
          rows={meal.notes ? 2 : 1}
          onChange={(e) => onChange({ ...meal, notes: e.target.value })}
          placeholder="Ej.: a la plancha con un poco de aceite; la avena con la leche templada."
          className="w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-sm placeholder:text-faint focus:border-accent focus:outline-none"
        />
      </label>
    </Card>
  )
}

function SwapList({ item, rules, onPick }: { item: PlanItem; rules: DietRules; onPick: (i: PlanItem) => void }) {
  const options = swapOptions(item, rules)
  if (!options.length) return <p className="rounded-lg bg-raised px-3 py-2 text-sm text-muted">No hay un equivalente de la misma familia en la tabla.</p>
  return (
    <div className="rounded-lg bg-raised p-2">
      <p className="px-1 pb-1 text-xs text-faint">Equivalentes que aportan lo mismo de su nutriente principal:</p>
      <ul className="flex flex-col">
        {options.map((o) => (
          <li key={o.food.id}>
            <button
              type="button"
              onClick={() => onPick({ food: o.food.id, grams: o.grams })}
              className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-surface"
            >
              <span className="min-w-0">
                <span className="block">{o.food.name}</span>
                {o.warnings.map((w) => (
                  <span key={w} className="block text-xs text-accent">
                    {w}
                  </span>
                ))}
              </span>
              <span className="shrink-0 font-semibold">{o.grams} g</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Gramos: se puede borrar y escribir libremente; solo se aplica cuando es una cantidad válida. */
function GramsInput({ value, label, onChange }: { value: number; label: string; onChange: (g: number) => void }) {
  const [text, setText] = useState(String(value))
  const [shown, setShown] = useState(value)
  if (value !== shown) {
    setShown(value)
    setText(String(value))
  }
  return (
    <input
      type="text"
      inputMode="numeric"
      value={text}
      onChange={(e) => {
        const t = e.target.value.replace(/[^0-9]/g, '').slice(0, 4)
        setText(t)
        const g = Number(t)
        if (t && g >= PLAN_LIMITS.minGrams && g <= PLAN_LIMITS.maxGrams) {
          setShown(g)
          onChange(g)
        }
      }}
      onBlur={() => setText(String(value))}
      aria-label={label}
      className="h-10 w-20 rounded-lg border border-line bg-surface px-2 text-right text-base focus:border-accent focus:outline-none"
    />
  )
}
