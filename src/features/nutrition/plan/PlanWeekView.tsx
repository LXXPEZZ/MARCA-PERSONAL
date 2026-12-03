import { foodById } from '../../../lib/nutrition/foods'
import { WEEKDAYS } from '../../../lib/nutrition/options'
import { dayMacros, mealMacros, type PlanDay } from '../../../lib/nutrition/plan'
import { fmt } from './model'

/** Semana del plan en solo lectura (para el entrenador), un desplegable por día. */
export function PlanWeekView({ week }: { week: PlanDay[] }) {
  return (
    <div className="flex flex-col gap-2">
      {week.map((day, i) => {
        const t = dayMacros(day)
        return (
          <details key={WEEKDAYS[i]} className="rounded-xl border border-line px-4 py-3">
            <summary className="flex cursor-pointer items-baseline justify-between gap-2">
              <span className="font-medium">{WEEKDAYS[i]}</span>
              <span className="text-xs text-faint">
                {fmt(t.kcal)} kcal · P {fmt(t.protein)} · H {fmt(t.carbs)} · G {fmt(t.fat)}
              </span>
            </summary>
            <ul className="mt-2 flex flex-col gap-2 text-sm">
              {day.meals.map((m, j) => (
                <li key={j}>
                  <p className="font-medium">
                    {m.name} <span className="text-xs font-normal text-faint">· {fmt(mealMacros(m).kcal)} kcal</span>
                  </p>
                  <p className="text-muted">
                    {m.items.length ? m.items.map((it) => `${foodById(it.food)?.name ?? '?'} ${it.grams} g`).join(' · ') : 'Sin alimentos'}
                  </p>
                  {m.notes && <p className="text-xs text-faint">{m.notes}</p>}
                </li>
              ))}
            </ul>
          </details>
        )
      })}
    </div>
  )
}
