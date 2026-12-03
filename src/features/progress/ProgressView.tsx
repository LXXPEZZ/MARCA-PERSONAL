import { useMemo, useState } from 'react'
import { BarChart } from '../../components/charts/BarChart'
import { LineChart } from '../../components/charts/LineChart'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import type { Sex } from '../../lib/bodycomp'
import { BODY_METRICS, bodySeries, consistency, exerciseHistory, weeklyStats, wellnessAverages, type BodyMetric } from '../../lib/progress'
import { useMeasurements } from '../measurements/data'
import { formatISODate } from '../measurements/MeasurementCard'
import { useSessions } from '../workout/data'

const dateFmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
const num = (v: number, d = 0) => v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
/** Volumen: kilos hasta 1000; a partir de ahí, toneladas con un decimal. */
const kg = (v: number) => (v >= 1000 ? `${num(v / 1000, 1)} t` : `${num(Math.round(v))} kg`)
const tons = (v: number) => num(v / 1000, 1)

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="flex flex-col gap-1.5 p-4 sm:p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="font-display text-2xl font-extrabold tabular-nums sm:text-3xl">{value}</p>
      {hint && <p className="text-xs text-faint">{hint}</p>}
    </Card>
  )
}

/** «+3 respecto a las 4 anteriores» / «igual que…». */
function versus(now: number, before: number, fmt: (v: number) => string = (v) => num(v)) {
  if (!now && !before) return undefined
  const d = now - before
  if (Math.abs(d) < 1e-9) return 'Igual que las 4 semanas anteriores'
  return `${d > 0 ? '+' : '−'}${fmt(Math.abs(d))} respecto a las 4 anteriores`
}

/**
 * Progreso de una persona: constancia, carga semanal, fuerza por ejercicio, medidas corporales y sensaciones.
 * Todo sale de sus entrenamientos y medidas; no guarda nada nuevo.
 * El entrenador pasa su uid en `trainerId` (lo exigen las reglas); el cliente y el independiente no.
 */
export function ProgressView({
  athleteId,
  trainerId,
  sex,
  birthDate,
  measureHint,
}: {
  athleteId: string
  trainerId?: string
  sex: Sex | null
  birthDate: string
  /** Dónde se registran las medidas, para el mensaje cuando no hay ninguna. */
  measureHint: string
}) {
  const sessions = useSessions(athleteId, trainerId)
  const measurements = useMeasurements(athleteId, trainerId)

  const data = useMemo(() => {
    const now = new Date()
    return {
      weeks: weeklyStats(sessions.data, 12, now),
      c: consistency(sessions.data, now),
      exercises: exerciseHistory(sessions.data),
      wellness: wellnessAverages(sessions.data, now),
      completed: sessions.data.filter((s) => s.status === 'completed').length,
    }
  }, [sessions.data])

  if (sessions.loading || measurements.loading) {
    return (
      <div className="py-10 text-accent">
        <Spinner label="Cargando progreso…" />
      </div>
    )
  }
  if (sessions.error || measurements.error) return <Notice tone="error">No se pudo cargar el progreso. Revisa tu conexión y vuelve a intentarlo.</Notice>

  const { weeks, c, exercises, wellness, completed } = data
  const weekLabel = (i: number, start: Date) => (i === weeks.length - 1 ? 'Esta' : i % 3 === 2 ? dateFmt.format(start).replace('.', '') : '')

  return (
    <div className="flex flex-col gap-6">
      {completed === 0 && (
        <Notice tone="info">Aún no hay entrenamientos terminados. En cuanto termines el primero, aquí verás tu constancia, tu carga y tu fuerza.</Notice>
      )}

      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Entrenos, últimas 4 semanas" value={num(c.last4)} hint={versus(c.last4, c.previous4)} />
        <Stat label="Media por semana" value={num(c.perWeek, c.perWeek % 1 ? 1 : 0)} hint="Últimas 4 semanas" />
        <Stat label="Racha" value={`${c.streak} ${c.streak === 1 ? 'semana' : 'semanas'}`} hint="Semanas seguidas entrenando" />
        <Stat label="Volumen, últimas 4 semanas" value={kg(c.volume4)} hint={versus(c.volume4, c.volumePrev4, kg) ?? 'Kilos × repeticiones de las series hechas'} />
      </section>

      <Card className="flex flex-col gap-6">
        <h2 className="text-lg font-bold">Carga semanal</h2>
        <div className="grid gap-8 lg:grid-cols-2">
          <BarChart
            title="Entrenamientos por semana, últimas 12"
            label="entrenamientos"
            sparseLabels
            data={weeks.map((w, i) => ({ key: w.start.toISOString(), label: weekLabel(i, w.start), full: `Semana del ${dateFmt.format(w.start)}`, count: w.sessions }))}
          />
          <BarChart
            title="Volumen por semana, en toneladas (kg × repeticiones)"
            label="t de volumen"
            format={tons}
            sparseLabels
            data={weeks.map((w, i) => ({ key: w.start.toISOString(), label: weekLabel(i, w.start), full: `Semana del ${dateFmt.format(w.start)}`, count: Math.round(w.volume) }))}
          />
        </div>
      </Card>

      <StrengthCard exercises={exercises} />
      <BodyCard list={measurements.data} sex={sex} birthDate={birthDate} hint={measureHint} />
      <WellnessCard items={wellness} />
    </div>
  )
}

function StrengthCard({ exercises }: { exercises: ReturnType<typeof exerciseHistory> }) {
  const [key, setKey] = useState('')
  const current = exercises.find((e) => e.key === key) ?? exercises[0]
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold">Fuerza por ejercicio</h2>
        <p className="text-sm text-muted">1RM estimado: el peso que podrías levantar una vez, calculado con tu mejor serie de cada día (de 1 a 12 repeticiones).</p>
      </div>
      {!current ? (
        <p className="text-sm text-faint">Cuando termines entrenamientos apuntando peso y repeticiones, aquí verás cómo sube tu fuerza en cada ejercicio.</p>
      ) : (
        <>
          <Select
            label="Ejercicio"
            value={current.key}
            onChange={setKey}
            options={exercises.map((e) => [e.key, `${e.name} (${e.points.length} ${e.points.length === 1 ? 'día' : 'días'})`] as [string, string])}
            className="max-w-sm"
          />
          <Evolution
            points={current.points.map((p) => ({ id: p.id, date: p.date, value: p.e1rm, label: p.best }))}
            unit="kg"
            decimals={1}
            title={`${current.name}: 1RM estimado (kg)`}
            goodIsHigh
            detail={(p) => p.label}
          />
        </>
      )}
    </Card>
  )
}

function BodyCard({
  list,
  sex,
  birthDate,
  hint,
}: {
  list: Parameters<typeof bodySeries>[0]
  sex: Sex | null
  birthDate: string
  hint: string
}) {
  const available = BODY_METRICS.map((m) => ({ ...m, points: bodySeries(list, m.key, sex, birthDate) })).filter((m) => m.points.length > 0)
  const [key, setKey] = useState<BodyMetric | ''>('')
  const current = available.find((m) => m.key === key) ?? available[0]
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-lg font-bold">Medidas corporales</h2>
      {!current ? (
        <p className="text-sm text-faint">Aún no hay medidas. {hint}</p>
      ) : (
        <>
          <Select
            label="Medida"
            value={current.key}
            onChange={(v) => setKey(v as BodyMetric)}
            options={available.map((m) => [m.key, m.label] as [string, string])}
            className="max-w-sm"
          />
          <Evolution
            points={current.points}
            unit={current.unit}
            decimals={current.decimals}
            title={`${current.label} (${current.unit})`}
            goodIsHigh={current.key === 'lean' ? true : current.key === 'fat' || current.key === 'skinfolds' ? false : null}
          />
          {current.key === 'fat' || current.key === 'lean' ? (
            <p className="text-xs text-faint">Calculado con los pliegues de cada toma{sex ? '' : ' (hace falta el sexo y la fecha de nacimiento en la ficha)'}.</p>
          ) : null}
        </>
      )}
    </Card>
  )
}

interface P {
  id: string
  date: string
  value: number
  label: string
}

/**
 * Gráfica de una serie con el cambio entre la primera y la última toma.
 * `goodIsHigh` colorea el cambio (verde si mejora); null lo deja neutro (p. ej. peso: depende del objetivo).
 */
function Evolution({
  points,
  unit,
  decimals,
  title,
  goodIsHigh,
  detail,
}: {
  points: P[]
  unit: string
  decimals: number
  title: string
  goodIsHigh: boolean | null
  detail?: (p: P) => string
}) {
  const fmt = (v: number) => num(v, decimals)
  const first = points[0]
  const last = points[points.length - 1]
  const best = points.reduce((b, p) => ((goodIsHigh === false ? p.value < b.value : p.value > b.value) ? p : b), first)
  const diff = last.value - first.value
  const tone = goodIsHigh == null || Math.abs(diff) < 1e-9 ? 'text-fg' : diff > 0 === goodIsHigh ? 'text-success' : 'text-danger'

  if (points.length < 2) {
    return (
      <p className="text-sm text-muted">
        Una sola toma por ahora: <span className="font-semibold tabular-nums text-fg">{fmt(last.value)} {unit}</span> el {formatISODate(last.date)}
        {detail && last.label ? ` (${detail(last)})` : ''}. Con la siguiente verás la evolución.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <div className="rounded-xl bg-surface px-3 py-2">
          <dt className="text-faint">Última</dt>
          <dd className="font-semibold tabular-nums">
            {fmt(last.value)} {unit}
          </dd>
          <dd className="text-xs text-faint">{formatISODate(last.date)}{detail && last.label ? ` · ${detail(last)}` : ''}</dd>
        </div>
        <div className="rounded-xl bg-surface px-3 py-2">
          <dt className="text-faint">Desde el principio</dt>
          <dd className={`inline-flex items-center gap-1 font-semibold tabular-nums ${tone}`}>
            {Math.abs(diff) >= 1e-9 && <Icon name={diff > 0 ? 'up' : 'down'} size={14} />}
            {diff > 0 ? '+' : diff < 0 ? '−' : ''}
            {fmt(Math.abs(diff))} {unit}
          </dd>
          <dd className="text-xs text-faint">Desde el {formatISODate(first.date)}</dd>
        </div>
        {goodIsHigh != null && (
          <div className="col-span-2 rounded-xl bg-surface px-3 py-2 sm:col-span-1">
            <dt className="text-faint">Mejor marca</dt>
            <dd className="font-semibold tabular-nums">
              {fmt(best.value)} {unit}
            </dd>
            <dd className="text-xs text-faint">{formatISODate(best.date)}{detail && best.label ? ` · ${detail(best)}` : ''}</dd>
          </div>
        )}
      </dl>
      <LineChart points={points} unit={unit} format={fmt} title={title} />
    </div>
  )
}

function WellnessCard({ items }: { items: ReturnType<typeof wellnessAverages> }) {
  const any = items.some((w) => w.now != null)
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold">Sensaciones</h2>
        <p className="text-sm text-muted">Media de lo que se apunta al terminar cada entrenamiento (de 1 a 5), últimos 28 días.</p>
      </div>
      {!any ? (
        <p className="text-sm text-faint">Sin datos en los últimos 28 días. Al terminar un entrenamiento se pueden apuntar energía, sueño, agujetas y estrés.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {items.map((w) => {
            const warn = w.now != null && (w.goodIsHigh ? w.now <= 2 : w.now >= 4)
            const d = w.now != null && w.before != null ? w.now - w.before : null
            const better = d != null && Math.abs(d) >= 0.05 ? d > 0 === w.goodIsHigh : null
            return (
              <li key={w.key} className="rounded-xl bg-surface px-3 py-2.5">
                <p className="text-sm text-faint">{w.label}</p>
                <p className={`font-display text-2xl font-extrabold tabular-nums ${warn ? 'text-warning' : ''}`}>
                  {w.now != null ? num(w.now, 1) : '–'}
                  <span className="text-sm font-medium text-faint">/5</span>
                </p>
                <p className="text-xs text-faint">
                  {d == null ? 'Sin datos del mes anterior' : better == null ? 'Igual que el mes anterior' : (
                    <span className={better ? 'text-success' : 'text-danger'}>
                      {d > 0 ? '+' : '−'}
                      {num(Math.abs(d), 1)} {better ? '(mejor)' : '(peor)'} que el mes anterior
                    </span>
                  )}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
