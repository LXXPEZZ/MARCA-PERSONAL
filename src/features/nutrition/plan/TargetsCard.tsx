import { Card } from '../../../components/ui/Card'
import { Notice } from '../../../components/ui/Notice'
import { DAY_TYPE_OPTIONS } from '../../../lib/nutrition/options'
import type { TargetsResult } from '../../../lib/nutrition/targets'
import type { DayType } from '../../../lib/nutrition/types'
import { fmt } from './model'

const PLAN_TEXT = {
  deficit: 'perder grasa: algo menos de energía en descanso y casi la de mantenimiento los días de entreno fuerte',
  recomposition: 'recomposición: un poco menos de energía en descanso y la de mantenimiento al entrenar',
  surplus: 'ganar músculo: algo más de energía que la que gastas',
  maintenance: 'mantener tu peso y rendir',
} as const

/** Calorías, macros y agua orientativos de cada tipo de día que aparece en su semana. */
export function TargetsCard({ targets, types }: { targets: Extract<TargetsResult, { ok: true }>; types: DayType[] }) {
  const shown = DAY_TYPE_OPTIONS.filter(([t]) => types.includes(t))
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="font-display text-lg font-bold">Tus estimaciones por tipo de día</h2>
        <p className="mt-1 text-sm text-muted">
          Son orientativas: sirven de punto de partida y se ajustan con tu evolución. Calculadas para {PLAN_TEXT[targets.energyPlan]}.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {shown.map(([type, name]) => {
          const t = targets.byType[type]
          return (
            <div key={type} className="rounded-xl border border-line p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-semibold">{name}</h3>
                <p className="font-display text-xl font-bold">
                  {fmt(t.kcal)} <span className="text-sm font-medium text-muted">kcal</span>
                </p>
              </div>
              <dl className="mt-3 grid grid-cols-4 gap-2 text-center text-sm">
                {[
                  ['Proteínas', t.protein],
                  ['Hidratos', t.carbs],
                  ['Grasas', t.fat],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-lg bg-raised px-1 py-2">
                    <dt className="text-[11px] text-faint">{l}</dt>
                    <dd className="font-semibold">{v} g</dd>
                  </div>
                ))}
                <div className="rounded-lg bg-raised px-1 py-2">
                  <dt className="text-[11px] text-faint">Agua</dt>
                  <dd className="font-semibold">{t.waterLiters.toLocaleString('es-ES')} l</dd>
                </div>
              </dl>
            </div>
          )
        })}
      </div>
      {targets.notes.length > 0 && (
        <Notice>
          <ul className="flex list-disc flex-col gap-1 pl-4">
            {targets.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Notice>
      )}
      <details className="text-sm text-muted">
        <summary className="cursor-pointer font-medium text-fg">Cómo se calcula</summary>
        <div className="mt-2 flex flex-col gap-2">
          <p>
            Gasto en reposo: {fmt(targets.bmr)} kcal (
            {targets.method === 'cunningham' ? 'fórmula de Cunningham con tu masa magra medida' : 'fórmula de Mifflin-St Jeor con tu peso, altura y edad'}).
            Se multiplica por tu actividad diaria ({targets.activityFactor.toLocaleString('es-ES')}) y se suma el gasto estimado del entreno de cada tipo de día.
          </p>
          <p>
            Proteínas: {targets.proteinPerKg.toLocaleString('es-ES')} g por kg de peso. Hidratos según la carga del día (de 3 g/kg en descanso a 8-9 g/kg en
            competición). Grasas: el resto, entre el 20 % y el 35 % de la energía. Referencias: ACSM, Academy of Nutrition and Dietetics y Dietitians of Canada
            (2016), e ISSN (2017).
          </p>
          <p>Los cambios de peso, hambre o rendimiento son la mejor guía para ajustar estas cifras. Ante una patología, consulta con un dietista-nutricionista.</p>
        </div>
      </details>
    </Card>
  )
}
