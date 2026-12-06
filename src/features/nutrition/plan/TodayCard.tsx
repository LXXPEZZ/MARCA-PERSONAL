import { FEATURES } from '../../../lib/features'
import { Link } from 'react-router-dom'
import { Card } from '../../../components/ui/Card'
import { Icon } from '../../../components/ui/Icon'
import { foodById } from '../../../lib/nutrition/foods'
import { dayMacros, mealMacros, type NutritionPlanDoc } from '../../../lib/nutrition/plan'
import { EMPTY_WEEK, type NutritionOwner } from '../../../lib/nutrition/profile'
import { dayTypeOn, isoDate, weekdayIndex } from '../../../lib/nutrition/targets'
import type { ActivityCalendarDoc, NutritionProfileDoc } from '../../../lib/nutrition/types'
import type { BodyMeasurementDoc, WithId } from '../../../lib/types'
import { ADHERENCE_OPTIONS, type NutritionLogDoc } from '../../../lib/nutrition/tracking'
import { useDocLive } from '../data'
import { dayTypeName, fmt, targetsFor } from './model'

/** Resumen de hoy: tipo de día, estimación del día y comidas del plan. */
export function TodayCard({
  owner,
  profile,
  calendar,
  plan,
  measurements,
}: {
  owner: NutritionOwner
  profile: NutritionProfileDoc | null
  calendar: ActivityCalendarDoc | null
  plan: NutritionPlanDoc | null
  measurements: WithId<BodyMeasurementDoc>[]
}) {
  const now = new Date()
  const week = calendar?.week?.length === 7 ? calendar.week : EMPTY_WEEK
  const type = dayTypeOn(now, week, calendar?.competitions ?? [])
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const competesTomorrow = (calendar?.competitions ?? []).find((c) => c.date === isoDate(tomorrow))
  const targets = targetsFor(owner, profile, measurements)
  const t = targets.ok ? targets.byType[type] : null
  const day = plan?.week[weekdayIndex(now)]
  const planned = day ? dayMacros(day) : null
  const log = useDocLive<NutritionLogDoc>(`nutritionLogs/${owner.uid}/days`, isoDate(now)).data
  const water = log?.waterLiters ?? 0

  return (
    <Card className="flex flex-col gap-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
            Hoy · {now.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h2 className="mt-1 text-2xl font-bold">Día {dayTypeName(type).toLowerCase()}</h2>
        </div>
        {t && (
          <p className="font-display text-3xl font-bold">
            {fmt(t.kcal)} <span className="text-base font-medium text-muted">kcal orientativas</span>
          </p>
        )}
      </div>
      {t && (
        <dl className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          {[
            ['Proteínas', `${t.protein} g`],
            ['Hidratos', `${t.carbs} g`],
            ['Grasas', `${t.fat} g`],
            ['Agua', `${t.waterLiters.toLocaleString('es-ES')} l`],
          ].map(([l, v]) => (
            <div key={l} className="rounded-xl bg-raised px-2 py-3">
              <dt className="text-xs text-faint">{l}</dt>
              <dd className="font-display text-lg font-bold">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {competesTomorrow && (
        <p className="rounded-xl border border-accent/40 bg-accent-soft px-4 py-3 text-sm">
          Mañana compites ({competesTomorrow.name}). Hoy prioriza los hidratos en las comidas, bebe bien y evita probar alimentos nuevos.
        </p>
      )}
      {day && day.meals.some((m) => m.items.length) ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-semibold">Tus comidas de hoy</h3>
            {planned && <span className="text-xs text-faint">{fmt(planned.kcal)} kcal en el plan</span>}
          </div>
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
            {day.meals.map((m, i) => (
              <li key={i} className="px-4 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">{m.name}</span>
                  <span className="text-xs text-faint">{fmt(mealMacros(m).kcal)} kcal</span>
                </div>
                <p className="mt-0.5 text-sm text-muted">
                  {m.items.length ? m.items.map((it) => `${foodById(it.food)?.name.replace(/ \(en crudo\)/, '') ?? '?'} ${it.grams} g`).join(' · ') : 'Sin alimentos'}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-muted">{plan ? 'Hoy no tienes comidas en tu plan.' : 'Aún no tienes plan de comidas.'}</p>
      )}
      <div className="flex flex-col gap-2 rounded-xl border border-line p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-semibold">Tu registro de hoy</h3>
          <span className="text-xs text-faint">
            {log?.adherence != null ? `Plan: ${ADHERENCE_OPTIONS.find((o) => o[0] === log.adherence)?.[1].toLowerCase()}` : 'Sin apuntar'}
          </span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <Icon name="drop" size={18} className="shrink-0 text-accent" />
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-raised" aria-hidden="true">
            <div className="h-full rounded-full bg-accent" style={{ width: `${t ? Math.min(100, (water / t.waterLiters) * 100) : 0}%` }} />
          </div>
          <span className="shrink-0 tabular-nums">
            {water.toLocaleString('es-ES')} {t ? `de ${t.waterLiters.toLocaleString('es-ES')} ` : ''}l
          </span>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Link to="plan" className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
          {plan ? 'Ver y editar mi plan' : 'Montar mi plan'} <Icon name="back" size={16} className="rotate-180" />
        </Link>
        <Link to="seguimiento" className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
          Apuntar mi día <Icon name="back" size={16} className="rotate-180" />
        </Link>
        {FEATURES.nutriAi && (
          <Link to="nutri-ai" className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
            Preguntar a Nutri AI <Icon name="back" size={16} className="rotate-180" />
          </Link>
        )}
      </div>
    </Card>
  )
}
