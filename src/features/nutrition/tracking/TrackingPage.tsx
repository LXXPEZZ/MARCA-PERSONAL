import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LineChart } from '../../../components/charts/LineChart'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Icon } from '../../../components/ui/Icon'
import { Notice } from '../../../components/ui/Notice'
import { Spinner } from '../../../components/ui/Spinner'
import { errorMessage } from '../../../lib/errors'
import { db } from '../../../lib/firebase'
import { EMPTY_SKINFOLDS, addMeasurement, parseNumber } from '../../../lib/measurements'
import { EMPTY_WEEK, hasHealthConsent, type NutritionOwner } from '../../../lib/nutrition/profile'
import { dayTypeOn } from '../../../lib/nutrition/targets'
import {
  ADHERENCE_OPTIONS,
  LOG_LIMITS,
  SCALES,
  daysAgo,
  emptyLog,
  roundWater,
  saveLog,
  type LogFields,
  type NutritionLogDoc,
  type ScaleKey,
} from '../../../lib/nutrition/tracking'
import type { BodyMeasurementDoc, WithId } from '../../../lib/types'
import { useNutritionData, useNutritionLogs, useNutritionOwner } from '../data'
import { dayTypeName, targetsFor } from '../plan/model'
import { TrackingSummary } from './TrackingSummary'

const longDate = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const toDate = (iso: string) => new Date(`${iso}T12:00:00`)
const liters = (l: number) => `${l.toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} L`

/** Mi seguimiento: registro diario, peso y gráficas. */
export function TrackingPage() {
  const owner = useNutritionOwner()
  if (!owner) return null
  return <TrackingContent owner={owner} />
}

function TrackingContent({ owner }: { owner: NutritionOwner }) {
  const data = useNutritionData(owner.uid)
  const ready = hasHealthConsent(data.consent) && data.profile?.completedAt != null
  const logs = useNutritionLogs(owner.uid, ready)
  const [offset, setOffset] = useState(0)

  if (data.loading || logs.loading)
    return (
      <div className="grid place-items-center py-16">
        <Spinner />
      </div>
    )
  if (data.error || logs.error) return <Notice tone="error">No se ha podido cargar tu seguimiento. Comprueba tu conexión y vuelve a intentarlo.</Notice>
  if (!ready)
    return (
      <Card className="flex flex-col items-start gap-4 sm:p-7">
        <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Icon name="chart" size={22} />
        </span>
        <div>
          <h2 className="text-2xl font-bold">Primero, tu perfil nutricional</h2>
          <p className="mt-1 text-muted">Con tu perfil hecho podrás apuntar cada día cómo vas y ver tu evolución.</p>
        </div>
        <Link to="../perfil" className="inline-flex h-11 items-center rounded-xl bg-accent-strong px-4 font-display text-sm font-bold text-on-accent hover:bg-accent">
          Ir a mi perfil
        </Link>
      </Card>
    )

  const date = daysAgo(offset)
  const week = data.calendar?.week?.length === 7 ? data.calendar.week : EMPTY_WEEK
  const targets = targetsFor(owner, data.profile, data.measurements)
  const type = dayTypeOn(toDate(date), week, data.calendar?.competitions ?? [])
  const waterGoal = targets.ok ? targets.byType[type].waterLiters : null
  const stored = logs.data.find((l) => l.date === date) ?? null

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOffset((o) => Math.min(LOG_LIMITS.days, o + 1))}
            disabled={offset >= LOG_LIMITS.days}
            aria-label="Día anterior"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fg disabled:opacity-40"
          >
            <Icon name="back" size={20} />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <h2 className="font-display text-lg font-bold first-letter:uppercase">{offset === 0 ? 'Hoy' : offset === 1 ? 'Ayer' : longDate.format(toDate(date))}</h2>
            <p className="text-xs text-faint first-letter:uppercase">
              {offset <= 1 ? `${longDate.format(toDate(date))} · ` : ''}
              {dayTypeName(type)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOffset((o) => Math.max(0, o - 1))}
            disabled={offset === 0}
            aria-label="Día siguiente"
            className="grid h-10 w-10 shrink-0 rotate-180 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fg disabled:opacity-40"
          >
            <Icon name="back" size={20} />
          </button>
        </div>
        <DayForm key={date} uid={owner.uid} date={date} stored={stored} waterGoal={waterGoal} hasPlan={!!data.plan} />
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="font-display text-lg font-bold">Tus dos últimas semanas</h2>
        <TrackingSummary logs={logs.data} />
      </Card>

      <WeightCard owner={owner} measurements={data.measurements} targetKg={data.profile?.targetWeightKg ?? null} />
    </div>
  )
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/** El registro de un día. Se guarda solo, un momento después de cada cambio. */
function DayForm({ uid, date, stored, waterGoal, hasPlan }: { uid: string; date: string; stored: NutritionLogDoc | null; waterGoal: number | null; hasPlan: boolean }) {
  const [draft, setDraft] = useState<LogFields | null>(null)
  const [save, setSave] = useState<{ state: SaveState; message: string }>({ state: 'idle', message: '' })
  const pending = useRef<(() => Promise<void>) | null>(null)
  const log: LogFields = draft ?? (stored ? { ...stored } : emptyLog(date))

  useEffect(() => {
    if (!draft) return
    const run = async () => {
      setSave({ state: 'saving', message: '' })
      try {
        await saveLog(db, uid, draft)
        setSave({ state: 'saved', message: '' })
      } catch (err) {
        setSave({ state: 'error', message: errorMessage(err) })
      }
    }
    pending.current = run
    const t = setTimeout(() => {
      pending.current = null
      void run()
    }, 700)
    return () => clearTimeout(t)
  }, [draft, uid])

  // Al cambiar de día o salir, se guarda lo pendiente.
  useEffect(() => () => void pending.current?.(), [])

  const set = (patch: Partial<LogFields>) => setDraft({ ...log, ...patch })
  const water = log.waterLiters ?? 0

  return (
    <div className="flex flex-col gap-5">
      <Field title="¿Cuánto has seguido tu plan?" hint={hasPlan ? undefined : 'Aunque no tengas plan en la app, puedes valorar cómo has comido.'}>
        <Chips options={ADHERENCE_OPTIONS} value={log.adherence} onChange={(v) => set({ adherence: v })} label="Cumplimiento del plan" />
      </Field>

      <Field title="Agua" hint={waterGoal ? `Orientativo para hoy: unos ${liters(waterGoal)}.` : undefined}>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => set({ waterLiters: roundWater(water - 0.25) || null })} disabled={water <= 0} aria-label="Quitar un vaso">
            − 250 ml
          </Button>
          <span className="min-w-20 text-center font-display text-2xl font-bold tabular-nums" aria-live="polite">
            {liters(water)}
          </span>
          <Button variant="secondary" size="sm" onClick={() => set({ waterLiters: roundWater(water + 0.25) })} disabled={water >= LOG_LIMITS.maxWater} aria-label="Añadir un vaso">
            + 250 ml
          </Button>
          <Button variant="ghost" size="sm" onClick={() => set({ waterLiters: roundWater(water + 0.5) })} disabled={water >= LOG_LIMITS.maxWater}>
            + 500 ml
          </Button>
        </div>
        {waterGoal != null && (
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-raised" aria-hidden="true">
            <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (water / waterGoal) * 100)}%` }} />
          </div>
        )}
      </Field>

      {(Object.keys(SCALES) as ScaleKey[]).map((k) => (
        <Field key={k} title={SCALES[k].title}>
          <Chips
            options={SCALES[k].labels.map((l, i) => [i + 1, l] as [number, string])}
            value={log[k]}
            onChange={(v) => set({ [k]: v })}
            label={SCALES[k].title}
          />
        </Field>
      ))}

      <label className="flex flex-col gap-1">
        <span className="text-sm font-semibold">Notas</span>
        <textarea
          value={log.notes}
          maxLength={LOG_LIMITS.notes}
          rows={2}
          onChange={(e) => set({ notes: e.target.value })}
          placeholder="Ej.: comí fuera; me sentó pesada la cena; poca hambre tras el partido."
          className="w-full resize-y rounded-xl border border-line bg-surface px-3 py-2 text-base placeholder:text-faint focus:border-accent focus:outline-none"
        />
      </label>

      <p className="text-xs text-faint" role="status">
        {save.state === 'saving' ? 'Guardando…' : save.state === 'saved' ? 'Guardado' : save.state === 'error' ? '' : 'Se guarda solo al cambiar algo.'}
      </p>
      {save.state === 'error' && <Notice tone="error">{save.message}</Notice>}
    </div>
  )
}

function Field({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div>
        <p className="text-sm font-semibold">{title}</p>
        {hint && <p className="text-xs text-faint">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

/** Botones de opción; pulsar el elegido lo quita. */
function Chips({ options, value, onChange, label }: { options: [number, string][]; value: number | null; onChange: (v: number | null) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(value === v ? null : v)}
          className={`min-h-10 rounded-xl border px-3 text-sm ${value === v ? 'border-accent bg-accent-strong font-semibold text-on-accent' : 'border-line hover:border-faint'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/** Peso: se lee y se apunta en las medidas de Progreso, sin duplicar datos. */
function WeightCard({ owner, measurements, targetKg }: { owner: NutritionOwner; measurements: WithId<BodyMeasurementDoc>[]; targetKg: number | null }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const points = useMemo(
    () =>
      measurements
        .filter((m) => m.weightKg != null && m.date >= daysAgo(180))
        // Mismo día: manda la última que se apuntó.
        .sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0))
        .map((m) => ({ id: m.id, date: m.date, value: m.weightKg!, label: `${m.weightKg!.toLocaleString('es-ES')} kg` })),
    [measurements],
  )
  const last = points[points.length - 1]
  const first30 = points.find((p) => p.date >= daysAgo(30))
  const diff = last && first30 && first30.id !== last.id ? last.value - first30.value : null
  const today = daysAgo(0)
  const trainerId = owner.role === 'client' ? owner.coachId : owner.uid
  const canAdd = owner.role !== 'client' || (owner.client?.status === 'active' && !!trainerId)

  async function add() {
    const kg = parseNumber(text)
    if (kg == null || kg < 25 || kg > 300) {
      setMessage({ tone: 'error', text: 'Escribe tu peso en kg, por ejemplo 72,5.' })
      return
    }
    setBusy(true)
    setMessage(null)
    try {
      await addMeasurement(
        db,
        trainerId,
        owner.uid,
        { date: today, weightKg: kg, heightCm: null, waistCm: null, hipCm: null, chestCm: null, armCm: null, thighCm: null, skinfolds: EMPTY_SKINFOLDS, notes: '' },
        owner.uid,
      )
      setText('')
      setMessage({ tone: 'success', text: 'Peso apuntado. También lo verás en Progreso.' })
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold">Peso</h2>
        {last && (
          <p className="text-sm text-muted">
            Último: <span className="font-semibold text-fg">{last.label}</span>
            {diff != null && Math.abs(diff) >= 0.1 && ` · ${diff > 0 ? '+' : '−'}${Math.abs(diff).toLocaleString('es-ES', { maximumFractionDigits: 1 })} kg en 30 días`}
          </p>
        )}
      </div>
      {points.length >= 2 ? (
        <LineChart
          points={points}
          unit="kg"
          format={(v) => v.toLocaleString('es-ES', { maximumFractionDigits: 1 })}
          title="Peso, últimos 6 meses"
          target={targetKg ? { value: targetKg, label: 'Objetivo' } : undefined}
        />
      ) : (
        <p className="text-sm text-faint">Con dos pesos apuntados verás aquí tu evolución.</p>
      )}
      {canAdd && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void add()
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium">Peso de hoy (kg)</span>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              inputMode="decimal"
              placeholder="72,5"
              className="h-11 w-28 rounded-xl border border-line bg-surface px-3 text-base focus:border-accent focus:outline-none"
            />
          </label>
          <Button type="submit" variant="secondary" loading={busy} disabled={!text.trim()}>
            Apuntar
          </Button>
        </form>
      )}
      <p className="text-xs text-faint">
        Pésate en condiciones parecidas (por la mañana, en ayunas). El peso varía de un día a otro: fíjate en la tendencia de varias semanas.
      </p>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </Card>
  )
}
