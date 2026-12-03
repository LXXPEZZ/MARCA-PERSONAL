import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Select } from '../../components/ui/Select'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { addGoal, goalProgress, goalReached, removeGoal, setGoalStatus, updateGoal, type GoalInput } from '../../lib/goals'
import { CATEGORIES, TEST_BY_KEY, testsOf } from '../../lib/performance'
import { BODY_METRICS, BODY_METRIC_BY_KEY, perfSeriesKey, type BodyMetric, type PerfSeries } from '../../lib/progress'
import type { GoalDoc, WithId } from '../../lib/types'
import { goalCurrent, hasLabel, type PerfRow, type ProgressContext, type ProgressData } from './derive'
import { Empty, ProgressBar, SectionTitle, fmtISO, num } from './ui'

const today = () => new Date().toISOString().slice(0, 10)
const parse = (v: string) => {
  const n = Number(v.trim().replace(',', '.'))
  return v.trim() && Number.isFinite(n) ? n : null
}
const show = (v: number | null | undefined) => (v == null ? '' : String(Math.round(v * 100) / 100).replace('.', ','))
export const decimalsOf = (g: Pick<GoalDoc, 'source' | 'ref'>) =>
  g.source === 'performance' ? (TEST_BY_KEY.get(g.ref.split('|')[0])?.decimals ?? 1) : g.source === 'body' ? (BODY_METRIC_BY_KEY.get(g.ref as BodyMetric)?.decimals ?? 1) : 2

/** OBJETIVOS PERSONALES: enlazados a pruebas o medidas (se actualizan solos) o manuales. */
export function GoalsTab({ data, ctx, series }: { data: ProgressData; ctx: ProgressContext; series: PerfSeries<PerfRow>[] }) {
  const [editing, setEditing] = useState<'new' | string | null>(null)
  const active = data.goals.filter((g) => g.status === 'active')
  const done = data.goals.filter((g) => g.status === 'completed')
  const current = editing && editing !== 'new' ? data.goals.find((g) => g.id === editing) : undefined

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-5 animate-enter">
        <SectionTitle
          icon="target"
          title="Objetivos"
          text="Enlázalos a una prueba o a una medida y el progreso se actualiza solo con cada registro nuevo."
          action={
            !editing && (
              <Button onClick={() => setEditing('new')}>
                <Icon name="plus" size={18} /> Nuevo objetivo
              </Button>
            )
          }
        />
        {editing && (
          <GoalForm
            key={editing}
            existing={current}
            data={data}
            series={series}
            onCancel={() => setEditing(null)}
            onSave={async (input) => {
              if (current) await updateGoal(db, current.id, input)
              else await addGoal(db, { athleteId: ctx.athleteId, trainerId: ctx.coachId, createdBy: ctx.viewerId }, input)
              setEditing(null)
            }}
          />
        )}
        {!editing && !data.goals.length && (
          <Empty
            title="Sin objetivos todavía"
            text="Por ejemplo: «CMJ a 40 cm», «Sprint 10 m por debajo de 1,85 s» o «Peso 75 kg». Pon el valor de partida, el objetivo y, si quieres, una fecha."
          />
        )}
      </Card>

      {active.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="Objetivos activos">
          <h3 className="text-sm font-semibold tracking-wide text-muted uppercase">Activos · {active.length}</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {active.map((g) => (
              <GoalCard key={g.id} goal={g} data={data} series={series} onEdit={() => setEditing(g.id)} />
            ))}
          </div>
        </section>
      )}
      {done.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="Objetivos completados">
          <h3 className="text-sm font-semibold tracking-wide text-muted uppercase">Completados · {done.length}</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {done.map((g) => (
              <GoalCard key={g.id} goal={g} data={data} series={series} onEdit={() => setEditing(g.id)} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export function goalState(g: WithId<GoalDoc>, data: ProgressData, series: PerfSeries<PerfRow>[]) {
  const cur = goalCurrent(g, data, series)
  return { ...cur, progress: goalProgress(g.startValue, g.targetValue, cur.value), reached: goalReached(g, cur.value) }
}

function GoalCard({ goal: g, data, series, onEdit }: { goal: WithId<GoalDoc>; data: ProgressData; series: PerfSeries<PerfRow>[]; onEdit: () => void }) {
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const s = goalState(g, data, series)
  const d = decimalsOf(g)
  const fmt = (v: number) => `${num(v, d)} ${g.unit}`.trim()
  const completed = g.status === 'completed'
  const daysLeft = g.dueDate ? Math.ceil((new Date(`${g.dueDate}T23:59:59`).getTime() - Date.now()) / 86400000) : null
  const source =
    g.source === 'performance'
      ? `Prueba: ${TEST_BY_KEY.get(g.ref.split('|')[0])?.name ?? g.ref}${g.ref.includes('|') ? ` · ${g.ref.split('|')[1]}` : ''}`
      : g.source === 'body'
        ? `Medida: ${BODY_METRIC_BY_KEY.get(g.ref as BodyMetric)?.label ?? g.ref}`
        : 'Seguimiento manual'

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className={`flex flex-col gap-4 rounded-[var(--radius-card)] border p-5 ${completed ? 'border-success/30 bg-card' : s.reached ? 'border-success/50 bg-card' : 'border-line bg-card'}`}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="font-bold">{g.title}</h4>
          <p className="text-xs text-faint">{source}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${completed ? 'bg-success/15 text-success' : s.reached ? 'bg-success/15 text-success' : 'bg-accent-soft text-accent'}`}
        >
          {completed ? 'Completado' : s.reached ? 'Conseguido' : s.progress != null ? `${Math.round(s.progress * 100)} %` : 'Sin datos'}
        </span>
      </header>
      <ProgressBar value={completed ? 1 : (s.progress ?? 0)} done={completed || s.reached} />
      <dl className="grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-xs text-faint">Inicial</dt>
          <dd className="font-semibold tabular-nums">{fmt(g.startValue)}</dd>
        </div>
        <div>
          <dt className="text-xs text-faint">Actual</dt>
          <dd className="font-semibold tabular-nums">{s.value != null ? fmt(s.value) : '—'}</dd>
          {s.date && <dd className="text-xs text-faint">{fmtISO(s.date)}</dd>}
        </div>
        <div>
          <dt className="text-xs text-faint">Objetivo</dt>
          <dd className="font-semibold tabular-nums">{fmt(g.targetValue)}</dd>
        </div>
      </dl>
      <p className="text-xs text-faint">
        {s.value == null && g.source !== 'manual' && 'Aún no hay registros de esto: aparecerá en cuanto se registre. '}
        {g.dueDate
          ? completed
            ? `Fecha objetivo: ${fmtISO(g.dueDate)}.`
            : daysLeft! >= 0
              ? `Fecha objetivo: ${fmtISO(g.dueDate)} (${daysLeft === 0 ? 'hoy' : `faltan ${daysLeft} ${daysLeft === 1 ? 'día' : 'días'}`}).`
              : `La fecha objetivo (${fmtISO(g.dueDate)}) ya ha pasado.`
          : 'Sin fecha objetivo.'}
      </p>
      {error && <Notice tone="error">{error}</Notice>}
      {confirm ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">¿Borrar este objetivo?</span>
          <Button variant="secondary" loading={busy} onClick={() => run(() => removeGoal(db, g.id))}>
            Sí, borrar
          </Button>
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            Cancelar
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant={s.reached && !completed ? 'primary' : 'secondary'} loading={busy} onClick={() => run(() => setGoalStatus(db, g.id, completed ? 'active' : 'completed'))}>
            <Icon name={completed ? 'history' : 'check'} size={16} /> {completed ? 'Reabrir' : 'Marcar como completado'}
          </Button>
          <Button variant="ghost" onClick={onEdit} aria-label="Editar objetivo">
            <Icon name="edit" size={16} />
          </Button>
          <Button variant="ghost" onClick={() => setConfirm(true)} aria-label="Borrar objetivo">
            <Icon name="trash" size={16} />
          </Button>
        </div>
      )}
    </article>
  )
}

function GoalForm({
  existing,
  data,
  series,
  onSave,
  onCancel,
}: {
  existing?: WithId<GoalDoc>
  data: ProgressData
  series: PerfSeries<PerfRow>[]
  onSave: (g: GoalInput) => Promise<void>
  onCancel: () => void
}) {
  const [source, setSource] = useState<GoalDoc['source']>(existing?.source ?? 'performance')
  const [test, setTest] = useState(existing?.source === 'performance' ? existing.ref.split('|')[0] : 'cmj')
  const [label, setLabel] = useState(() => {
    if (existing?.source !== 'performance' || !existing.ref.includes('|')) return ''
    const s = series.find((x) => x.key === existing.ref)
    return s?.label ?? existing.ref.split('|')[1]
  })
  const [metric, setMetric] = useState<BodyMetric>(existing?.source === 'body' ? (existing.ref as BodyMetric) : 'weight')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [unit, setUnit] = useState(existing?.source === 'manual' ? existing.unit : '')
  const [start, setStart] = useState(show(existing?.startValue))
  const [target, setTarget] = useState(show(existing?.targetValue))
  const [currentManual, setCurrentManual] = useState(show(existing?.currentValue))
  const [due, setDue] = useState(existing?.dueDate ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const t = TEST_BY_KEY.get(test)!
  const ref = source === 'performance' ? perfSeriesKey({ test, label }, hasLabel(test)) : source === 'body' ? metric : ''
  const autoUnit = source === 'performance' ? t.unit : source === 'body' ? BODY_METRIC_BY_KEY.get(metric)!.unit : unit
  const latest = source === 'manual' ? null : goalCurrent({ source, ref } as GoalDoc, data, series)
  const suggestedTitle =
    source === 'performance' ? `${t.name}${label.trim() ? ` · ${label.trim()}` : ''}` : source === 'body' ? BODY_METRIC_BY_KEY.get(metric)!.label : ''

  async function submit(e: FormEvent) {
    e.preventDefault()
    const s = parse(start)
    const tv = parse(target)
    const cm = parse(currentManual)
    const name = (title.trim() || (suggestedTitle && tv != null ? `${suggestedTitle}: ${show(tv)} ${autoUnit}` : '')).slice(0, 80)
    if (!name) return setError('Ponle un nombre al objetivo.')
    if (source === 'performance' && t.label?.required && !label.trim()) return setError(`Indica el ${t.label.name.toLowerCase()}.`)
    if (s == null || tv == null) return setError('Indica el valor inicial y el objetivo (números).')
    if (s === tv) return setError('El objetivo tiene que ser distinto del valor inicial.')
    const better = tv > s ? 'higher' : 'lower'
    if (source === 'performance' && better !== t.better)
      return setError(t.better === 'lower' ? 'En esta prueba menos es mejor: el objetivo debe ser menor que el valor inicial.' : 'En esta prueba más es mejor: el objetivo debe ser mayor que el valor inicial.')
    if (source === 'manual' && currentManual.trim() && cm == null) return setError('El valor actual tiene que ser un número.')
    setBusy(true)
    setError(null)
    try {
      await onSave({ title: name, source, ref, unit: autoUnit.slice(0, 12), better, startValue: s, targetValue: tv, currentValue: source === 'manual' ? (cm ?? s) : null, dueDate: due })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-2xl border border-accent/40 bg-surface p-4" noValidate>
      <Select
        label="Qué quieres mejorar"
        value={source}
        onChange={(v) => setSource(v as GoalDoc['source'])}
        options={[
          ['performance', 'Una prueba de rendimiento (se actualiza sola)'],
          ['body', 'Una medida corporal (se actualiza sola)'],
          ['manual', 'Otro objetivo (lo actualizas tú)'],
        ]}
      />
      {source === 'performance' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Prueba"
            value={test}
            onChange={setTest}
            options={CATEGORIES.flatMap((c) => testsOf(c.key).map((x) => [x.key, `${c.name} · ${x.name}`] as [string, string]))}
          />
          {t.label && <Field label={t.label.name} value={label} maxLength={60} placeholder={t.label.placeholder} onChange={(e) => setLabel(e.target.value)} />}
        </div>
      )}
      {source === 'body' && (
        <Select label="Medida" value={metric} onChange={(v) => setMetric(v as BodyMetric)} options={BODY_METRICS.map((m) => [m.key, m.label] as [string, string])} />
      )}
      <Field label="Nombre" value={title} maxLength={80} placeholder={suggestedTitle ? `${suggestedTitle}: …` : 'Correr 10 km sin parar'} onChange={(e) => setTitle(e.target.value)} />
      {latest?.value != null && (
        <p className="-mt-2 text-xs text-faint">
          Último registro: {num(latest.value, decimalsOf({ source, ref }))} {autoUnit}
          {latest.date ? ` (${fmtISO(latest.date)})` : ''}.{' '}
          {!start && (
            <button type="button" className="font-medium text-accent" onClick={() => setStart(show(latest.value))}>
              Usarlo como valor inicial
            </button>
          )}
        </p>
      )}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Field label={`Inicial${autoUnit ? ` (${autoUnit})` : ''}`} inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} />
        <Field label={`Objetivo${autoUnit ? ` (${autoUnit})` : ''}`} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
        {source === 'manual' && (
          <>
            <Field label="Actual" inputMode="decimal" value={currentManual} onChange={(e) => setCurrentManual(e.target.value)} />
            <Field label="Unidad" value={unit} maxLength={12} placeholder="km, min…" onChange={(e) => setUnit(e.target.value)} />
          </>
        )}
        <Field label="Fecha objetivo (opcional)" type="date" value={due} min={existing ? undefined : today()} onChange={(e) => setDue(e.target.value)} />
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy}>
          {existing ? 'Guardar cambios' : 'Crear objetivo'}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
