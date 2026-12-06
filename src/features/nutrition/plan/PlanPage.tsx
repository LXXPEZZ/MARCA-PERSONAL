import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Icon } from '../../../components/ui/Icon'
import { Notice } from '../../../components/ui/Notice'
import { Spinner } from '../../../components/ui/Spinner'
import { aiConfigured, aiErrorMessage, generateJson } from '../../../lib/ai'
import { buildMealPrompt, hasAiConsent, mealFromAi, mealSchema, takeAiUsage, type AiMealResponse } from '../../../lib/nutrition/aiPlan'
import { errorMessage } from '../../../lib/errors'
import { db } from '../../../lib/firebase'
import { WEEKDAYS } from '../../../lib/nutrition/options'
import { PLAN_LIMITS, blockedInPlan, dayMacros, emptyWeek, savePlan, type PlanDay, type PlanMeal } from '../../../lib/nutrition/plan'
import { EMPTY_WEEK, hasHealthConsent, type NutritionOwner } from '../../../lib/nutrition/profile'
import { isoDate, weekdayIndex, type DayTargets } from '../../../lib/nutrition/targets'
import { useNutritionData, useNutritionOwner } from '../data'
import { AiPlanCard } from './AiPlanCard'
import { FEATURES } from '../../../lib/features'
import { MealCard } from './MealCard'
import { dayTypeName, dietRulesFor, fmt, targetsFor } from './model'
import { TargetsCard } from './TargetsCard'

/** Plan de alimentación: estimaciones por tipo de día y la semana de comidas, editable. */
export function PlanPage() {
  const owner = useNutritionOwner()
  if (!owner) return null
  return <PlanContent owner={owner} />
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

function PlanContent({ owner }: { owner: NutritionOwner }) {
  const data = useNutritionData(owner.uid)
  const [draft, setDraft] = useState<PlanDay[] | null>(null)
  const [day, setDay] = useState(() => weekdayIndex(new Date()))
  const [save, setSave] = useState<{ state: SaveState; message: string }>({ state: 'idle', message: '' })
  const [creating, setCreating] = useState(false)
  const [copyTo, setCopyTo] = useState<number[]>([])
  const rules = useMemo(() => dietRulesFor(data.profile, data.health), [data.profile, data.health])
  // Último borrador sin guardar y lo necesario para guardarlo, por si se sale de la página antes de tiempo.
  const pending = useRef<{ week: PlanDay[]; run: () => Promise<void> } | null>(null)

  // Guardado automático: un segundo después del último cambio.
  useEffect(() => {
    if (!draft) return
    const run = async () => {
      setSave({ state: 'saving', message: '' })
      try {
        await savePlan(db, owner.uid, draft, data.plan?.source ?? 'manual', data.plan, rules)
        if (pending.current?.week === draft || pending.current == null) setSave({ state: 'saved', message: '' })
      } catch (err) {
        setSave({ state: 'error', message: errorMessage(err) })
      }
    }
    pending.current = { week: draft, run }
    const t = setTimeout(() => {
      pending.current = null
      void run()
    }, 1000)
    return () => clearTimeout(t)
    // Solo se guarda cuando cambia el borrador.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft])

  // Al salir de la página, se guarda lo que quedara pendiente.
  useEffect(() => () => void pending.current?.run(), [])

  if (data.loading)
    return (
      <div className="grid place-items-center py-16">
        <Spinner />
      </div>
    )
  if (data.error) return <Notice tone="error">No se ha podido cargar tu plan. Comprueba tu conexión y vuelve a intentarlo.</Notice>
  if (!hasHealthConsent(data.consent) || data.profile?.completedAt == null)
    return (
      <Card className="flex flex-col items-start gap-4 sm:p-7">
        <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Icon name="clipboard" size={22} />
        </span>
        <div>
          <h2 className="text-2xl font-bold">Primero, tu perfil nutricional</h2>
          <p className="mt-1 text-muted">Tus calorías, macros y el plan se calculan con tus respuestas. Son unos 5 minutos.</p>
        </div>
        <Link to="../perfil" className="inline-flex h-11 items-center rounded-xl bg-accent-strong px-4 font-display text-sm font-bold text-on-accent hover:bg-accent">
          Ir a mi perfil
        </Link>
      </Card>
    )

  const targets = targetsFor(owner, data.profile, data.measurements)
  const week = data.calendar?.week?.length === 7 ? data.calendar.week : EMPTY_WEEK
  const types = [...new Set(week.map((d) => d.type))]
  const plan = draft ?? data.plan?.week ?? null

  async function createPlan() {
    setCreating(true)
    setSave({ state: 'idle', message: '' })
    try {
      const fresh = emptyWeek(data.profile?.food.mealsPerDay ?? null)
      await savePlan(db, owner.uid, fresh, 'manual', null, rules)
    } catch (err) {
      setSave({ state: 'error', message: errorMessage(err) })
    } finally {
      setCreating(false)
    }
  }

  const change = (next: PlanDay[]) => setDraft(next)
  const canAi = aiConfigured() && hasAiConsent(data.consent)

  /** Otra propuesta de Nutri AI para una comida. Lanza un error con el mensaje para la persona. */
  async function regenerateMeal(d: number, mi: number) {
    if (!plan || !data.profile) return
    if (!(await takeAiUsage(db, owner.uid, 'meals', isoDate(new Date())))) throw new Error('Ya has pedido 10 comidas a la IA hoy. Mañana podrás volver a hacerlo.')
    try {
      const input = { profile: data.profile, week, targets: targets.ok ? targets.byType : null, mealNames: plan[d].meals.map((m) => m.name), rules }
      const { prompt, allowed } = buildMealPrompt(input, d, mi, plan[d])
      const res = await generateJson<AiMealResponse>(prompt, mealSchema, 2000)
      const meal = mealFromAi(res, plan[d].meals[mi].name, new Set(allowed.map((f) => f.id)))
      setMeals(d, plan[d].meals.map((x, j) => (j === mi ? meal : x)))
    } catch (err) {
      throw new Error(aiErrorMessage(err))
    }
  }
  const setMeals = (d: number, meals: PlanMeal[]) => plan && change(plan.map((x, i) => (i === d ? { meals } : x)))

  return (
    <div className="flex flex-col gap-6">
      {targets.ok ? (
        <TargetsCard targets={targets} types={types.includes('competition') || !data.profile?.activity.competes ? types : [...types, 'competition']} />
      ) : (
        <Notice>
          Para calcular tus calorías y macros falta: {targets.missing.join(', ')}. Complétalo en <Link to="../perfil" className="underline">tu perfil</Link>.
        </Notice>
      )}

      {!plan ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="flex flex-col items-start gap-3">
            <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent">
              <Icon name="plate" size={20} />
            </span>
            <h2 className="font-display text-lg font-bold">Monta tu plan</h2>
            <p className="text-sm text-muted">
              Una semana con tus {data.profile?.food.mealsPerDay ?? 4} comidas al día. Añade alimentos de la tabla: la app calcula las calorías y los macros y te
              compara con tu objetivo de cada día. No te ofrece nada que choque con tus alergias o restricciones.
            </p>
            <Button onClick={createPlan} loading={creating}>
              Empezar mi plan
            </Button>
          </Card>
          {FEATURES.nutriAi && <AiPlanCard
            uid={owner.uid}
            consent={data.consent!}
            profile={data.profile!}
            plan={data.plan}
            week={week}
            targets={targets.ok ? targets.byType : null}
            rules={rules}
            onSaved={() => setDraft(null)}
          />}
        </div>
      ) : (
        <>
          <section aria-labelledby="plan-week" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 id="plan-week" className="text-xl font-bold">
                Tu semana
              </h2>
              <SaveStatus state={save.state} />
            </div>
            {save.state === 'error' && <Notice tone="error">{save.message}</Notice>}
            <BlockedNotice plan={plan} rules={rules} />
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Día de la semana">
              {WEEKDAYS.map((name, i) => (
                <button
                  key={name}
                  role="tab"
                  aria-selected={day === i}
                  onClick={() => setDay(i)}
                  className={`flex min-w-[4.75rem] shrink-0 flex-col items-start rounded-xl border px-3 py-2 text-left ${day === i ? 'border-accent bg-accent-soft' : 'border-line hover:border-faint'}`}
                >
                  <span className="text-sm font-semibold">{name}</span>
                  <span className="text-[11px] text-muted">{dayTypeName(week[i].type)}</span>
                </button>
              ))}
            </div>
            <DayTotals day={plan[day]} target={targets.ok ? targets.byType[week[day].type] : null} label={`${WEEKDAYS[day]} · ${dayTypeName(week[day].type)}`} />
            <div className="flex flex-col gap-3">
              {plan[day].meals.map((meal, mi) => (
                <MealCard
                  key={`${day}-${mi}`}
                  meal={meal}
                  rules={rules}
                  onChange={(m) => setMeals(day, plan[day].meals.map((x, j) => (j === mi ? m : x)))}
                  onRemove={() => setMeals(day, plan[day].meals.filter((_, j) => j !== mi))}
                  onAiRegenerate={canAi ? () => regenerateMeal(day, mi) : undefined}
                />
              ))}
              {plan[day].meals.length < PLAN_LIMITS.meals && (
                <Button variant="secondary" className="self-start" onClick={() => setMeals(day, [...plan[day].meals, { name: 'Nueva comida', items: [], notes: '' }])}>
                  <Icon name="plus" size={16} /> Añadir comida
                </Button>
              )}
            </div>
          </section>

          <Card className="flex flex-col gap-3">
            <h2 className="font-display text-lg font-bold">Copiar el {WEEKDAYS[day].toLowerCase()} a otros días</h2>
            <p className="text-sm text-muted">Sustituye las comidas de los días que marques por las de este día.</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Días de destino">
              {WEEKDAYS.map((name, i) =>
                i === day ? null : (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={copyTo.includes(i)}
                    onClick={() => setCopyTo(copyTo.includes(i) ? copyTo.filter((x) => x !== i) : [...copyTo, i])}
                    className={`rounded-full border px-3 py-1.5 text-sm ${copyTo.includes(i) ? 'border-accent bg-accent-soft' : 'border-line text-muted hover:text-fg'}`}
                  >
                    {name}
                  </button>
                ),
              )}
            </div>
            <Button
              variant="secondary"
              className="self-start"
              disabled={copyTo.length === 0}
              onClick={() => {
                const source = structuredClone(plan[day])
                change(plan.map((x, i) => (copyTo.includes(i) ? structuredClone(source) : x)))
                setCopyTo([])
              }}
            >
              <Icon name="copy" size={16} /> Copiar
            </Button>
          </Card>
          {FEATURES.nutriAi && <AiPlanCard
            uid={owner.uid}
            consent={data.consent!}
            profile={data.profile!}
            plan={data.plan}
            week={week}
            targets={targets.ok ? targets.byType : null}
            rules={rules}
            onSaved={() => setDraft(null)}
          />}
        </>
      )}
    </div>
  )
}

function SaveStatus({ state }: { state: SaveState }) {
  const text = { idle: '', saving: 'Guardando…', saved: 'Guardado', error: 'No se ha guardado' }[state]
  if (!text) return null
  return (
    <p className={`flex items-center gap-1 text-sm ${state === 'error' ? 'text-danger' : 'text-faint'}`} aria-live="polite">
      {state === 'saved' && <Icon name="check" size={16} />} {text}
    </p>
  )
}

function Bar({ label, value, target, unit }: { label: string; value: number; target: number | null; unit: string }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0
  const over = target != null && value > target * 1.1
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-muted">{label}</span>
        <span className="font-semibold">
          {fmt(value)}
          {target != null && <span className="font-normal text-faint"> / {fmt(target)}</span>} {unit}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-raised" aria-hidden="true">
        <div className={`h-full rounded-full ${over ? 'bg-danger' : 'bg-accent'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function DayTotals({ day, target, label }: { day: PlanDay; target: DayTargets | null; label: string }) {
  const t = dayMacros(day)
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-lg font-bold">{label}</h3>
        {target && <p className="text-xs text-faint">Objetivo orientativo de este tipo de día</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Bar label="Energía" value={t.kcal} target={target?.kcal ?? null} unit="kcal" />
        <Bar label="Proteínas" value={t.protein} target={target?.protein ?? null} unit="g" />
        <Bar label="Hidratos" value={t.carbs} target={target?.carbs ?? null} unit="g" />
        <Bar label="Grasas" value={t.fat} target={target?.fat ?? null} unit="g" />
      </div>
    </Card>
  )
}

function BlockedNotice({ plan, rules }: { plan: PlanDay[]; rules: ReturnType<typeof dietRulesFor> }) {
  const blocked = blockedInPlan(plan, rules)
  if (!blocked.length) return null
  return (
    <Notice tone="error">
      Tu plan tiene alimentos que ya no encajan con tu perfil. Quítalos o cámbialos para poder guardar:
      <ul className="mt-1 list-disc pl-4">
        {blocked.slice(0, 6).map((b) => (
          <li key={`${b.day}-${b.meal}-${b.item}`}>
            {WEEKDAYS[b.day]}, {plan[b.day].meals[b.meal].name}: {b.food.name}. {b.reasons[0]}
          </li>
        ))}
      </ul>
    </Notice>
  )
}
