import { useMemo, useState } from 'react'
import { Icon } from '../../../components/ui/Icon'
import { checkFood, normalize, type DietRules } from '../../../lib/nutrition/diet'
import { FOOD_CATEGORY_LABELS, FOODS, type Food, type FoodCategory } from '../../../lib/nutrition/foods'

const CATEGORIES = Object.entries(FOOD_CATEGORY_LABELS) as [FoodCategory, string][]

/** Buscador de la tabla de alimentos. Lo que la persona no puede tomar no aparece. */
export function FoodPicker({ rules, onPick, onClose }: { rules: DietRules; onPick: (food: Food) => void; onClose: () => void }) {
  const [text, setText] = useState('')
  const [category, setCategory] = useState<FoodCategory | ''>('')
  const checked = useMemo(() => FOODS.map((f) => ({ food: f, check: checkFood(f, rules) })), [rules])
  const hidden = checked.filter((c) => c.check.blocked.length > 0).length
  const q = normalize(text)
  const results = checked
    .filter((c) => c.check.blocked.length === 0)
    .filter((c) => !category || c.food.category === category)
    .filter((c) => !q || normalize(c.food.name).includes(q))
    .slice(0, 40)

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-bg/40 p-3">
      <div className="flex items-center gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Buscar alimento</span>
          <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Buscar: pollo, arroz, plátano…"
            className="h-11 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-base focus:border-accent focus:outline-none"
          />
        </label>
        <button type="button" onClick={onClose} aria-label="Cerrar buscador" className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-raised hover:text-fg">
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Categoría">
        {[['', 'Todo'] as const, ...CATEGORIES].map(([c, l]) => (
          <button
            key={c}
            type="button"
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${category === c ? 'border-accent bg-accent-soft text-fg' : 'border-line text-muted hover:text-fg'}`}
          >
            {l}
          </button>
        ))}
      </div>
      {results.length === 0 ? (
        <p className="px-1 py-3 text-sm text-faint">No hay alimentos con ese nombre en la tabla.</p>
      ) : (
        <ul className="flex max-h-80 flex-col overflow-y-auto">
          {results.map(({ food, check }) => (
            <li key={food.id}>
              <button type="button" onClick={() => onPick(food)} className="flex w-full items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-raised">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{food.name}</span>
                  <span className="block text-xs text-faint">
                    100 g: {food.kcal} kcal · P {food.protein.toLocaleString('es-ES')} · H {food.carbs.toLocaleString('es-ES')} · G {food.fat.toLocaleString('es-ES')}
                  </span>
                  {check.warnings.map((w) => (
                    <span key={w} className="mt-0.5 block text-xs text-accent">
                      {w}
                    </span>
                  ))}
                </span>
                <Icon name="plus" size={18} className="mt-0.5 shrink-0 text-accent" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <p className="px-1 text-xs text-faint">
          {hidden} alimentos ocultos por tus alergias, intolerancias, restricciones o alimentos excluidos.
        </p>
      )}
    </div>
  )
}
