import { useMemo, useState } from 'react'
import { BarChart } from '../../components/charts/BarChart'
import { Heatmap } from '../../components/charts/Heatmap'
import { Card } from '../../components/ui/Card'
import { Select } from '../../components/ui/Select'
import { activityBuckets, activityHeatmap, consistency, exerciseHistory, inPeriod, PERIODS, wellnessAverages, type PeriodKey } from '../../lib/progress'
import type { ProgressContext, ProgressData } from './derive'
import { loadRatio, weeklyLoad } from '../../lib/compliance'
import type { ActivityCalendarDoc } from '../../lib/nutrition/types'
import { useDocLive } from '../nutrition/data'
import { Evolution } from './Evolution'
import { Empty, SectionTitle, Segmented, num, shortDate } from './ui'

type Metric = 'sessions' | 'sets' | 'volume' | 'minutes'
const METRICS: { key: Metric; label: string; unit: string; short: string; fmt: (v: number) => string; title: string }[] = [
  { key: 'sessions', label: 'Entrenos', unit: 'entrenamientos', short: 'entrenamientos', fmt: (v) => num(v), title: 'Entrenamientos terminados' },
  { key: 'sets', label: 'Series', unit: 'series', short: 'series', fmt: (v) => num(v), title: 'Series hechas' },
  { key: 'volume', label: 'Volumen', unit: 't de volumen', short: 't', fmt: (v) => num(v / 1000, 1), title: 'Volumen de carga, en toneladas (kg × repeticiones)' },
  { key: 'minutes', label: 'Tiempo', unit: 'h', short: 'h', fmt: (v) => num(v / 60, 1), title: 'Tiempo entrenando, en horas' },
]
const monthFmt = new Intl.DateTimeFormat('es-ES', { month: 'short' })
const monthFull = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' })

/** ACTIVIDAD Y ENTRENAMIENTO: solo cuentan los entrenamientos terminados (no los programados ni los que están en curso). */
export function TrainingTab({ data, ctx, period }: { data: ProgressData; ctx: ProgressContext; period: PeriodKey }) {
  const [metric, setMetric] = useState<Metric>('sessions')
  const [unit, setUnit] = useState<'week' | 'month'>('week')
  const derived = useMemo(() => {
    const now = new Date()
    const days = PERIODS.find((p) => p.key === period)?.days
    return {
      buckets: activityBuckets(data.sessions, unit, period, now),
      heat: activityHeatmap(data.sessions, Math.min(53, Math.max(13, Math.ceil((days ?? 365) / 7))), now),
      c: consistency(data.sessions, now),
      exercises: exerciseHistory(data.sessions),
      wellness: wellnessAverages(data.sessions, now),
    }
  }, [data.sessions, unit, period])

  if (!ctx.training)
    return (
      <Card>
        <Empty
          title="Sin entrenamientos registrados"
          text="Los entrenamientos se registran desde «Hoy» al seguir una rutina. Como entrenador, tus pruebas y medidas sí aparecen en las otras pestañas."
        />
      </Card>
    )
  const completed = data.sessions.filter((s) => s.status === 'completed').length
  if (!completed)
    return (
      <Card>
        <Empty
          title="Aún no hay entrenamientos terminados"
          text={`En cuanto ${ctx.you ? 'termines tu' : 'termine su'} primer entrenamiento desde «Hoy», aquí verás la carga semanal, el mapa de actividad y la fuerza por ejercicio.`}
        />
      </Card>
    )

  const m = METRICS.find((x) => x.key === metric)!
  const { buckets, heat, c, exercises, wellness } = derived
  const n = buckets.length
  const every = n > 26 ? 6 : n > 12 ? 3 : 1
  const total = buckets.reduce((v, b) => v + b[metric], 0)
  const trainedWeeks = activityBuckets(data.sessions, 'week', period).filter((b) => b.sessions > 0).length

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-5 animate-enter">
        <SectionTitle icon="chart" title="Volumen de entrenamiento" text={`Total en el periodo: ${m.fmt(total)} ${m.short}.`} />
        <div className="flex flex-wrap gap-3">
          <Segmented label="Qué medir" value={metric} onChange={setMetric} options={METRICS} size="sm" />
          <Segmented
            label="Agrupar por"
            value={unit}
            onChange={setUnit}
            size="sm"
            options={[
              { key: 'week', label: 'Semanal' },
              { key: 'month', label: 'Mensual' },
            ]}
          />
        </div>
        <BarChart
          title={m.title}
          label={m.unit}
          format={m.fmt}
          sparseLabels
          data={buckets.map((b, i) => ({
            key: b.start.toISOString(),
            label:
              i === n - 1
                ? unit === 'week'
                  ? 'Esta'
                  : monthFmt.format(b.start).replace('.', '')
                : (n - 1 - i) % every === 0
                  ? unit === 'week'
                    ? shortDate.format(b.start).replace('.', '')
                    : monthFmt.format(b.start).replace('.', '')
                  : '',
            full: unit === 'week' ? `Semana del ${shortDate.format(b.start)}` : monthFull.format(b.start),
            count: Math.round(b[metric]),
          }))}
        />
        {metric === 'minutes' && <p className="text-xs text-faint">El tiempo va de empezar a terminar cada entrenamiento.</p>}
      </Card>

      <Card className="flex flex-col gap-5 animate-enter">
        <SectionTitle icon="calendar" title="Constancia" text="Cada casilla es un día. Solo cuentan los entrenamientos terminados." />
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ['Días entrenados', num(heat.trainedDays)],
            ['Días de descanso', num(heat.restDays)],
            ['Media por semana', num(c.perWeek, c.perWeek % 1 ? 1 : 0), 'últimas 4 semanas'],
            ['Racha', `${c.streak} ${c.streak === 1 ? 'semana' : 'semanas'}`, 'seguidas entrenando'],
          ].map(([k, v, sub]) => (
            <div key={k} className="rounded-2xl bg-surface px-3.5 py-2.5">
              <dt className="text-xs text-faint">{k}</dt>
              <dd className="font-display text-xl font-extrabold tabular-nums">{v}</dd>
              {sub && <dd className="text-xs text-faint">{sub}</dd>}
            </div>
          ))}
        </dl>
        <Heatmap weeks={heat.weeks} title="Mapa de actividad" />
        <p className="text-xs text-faint">Semanas con algún entrenamiento en el periodo: {trainedWeeks}.</p>
      </Card>

      <LoadCard data={data} ctx={ctx} />
      <StrengthCard exercises={exercises} period={period} />
      <WellnessCard items={wellness} />
    </div>
  )
}

function StrengthCard({ exercises, period }: { exercises: ReturnType<typeof exerciseHistory>; period: PeriodKey }) {
  const [key, setKey] = useState('')
  const current = exercises.find((e) => e.key === key) ?? exercises[0]
  return (
    <Card className="flex flex-col gap-5 animate-enter">
      <SectionTitle
        icon="dumbbell"
        title="Fuerza en los entrenamientos"
        text="1RM estimado: el peso que se podría levantar una vez, calculado con la mejor serie de cada día (de 1 a 12 repeticiones)."
      />
      {!current ? (
        <Empty title="Sin series con peso" text="Cuando se apunten peso y repeticiones en los entrenamientos, aquí se verá cómo sube la fuerza en cada ejercicio." />
      ) : (
        <>
          <Select
            label="Ejercicio"
            value={current.key}
            onChange={setKey}
            options={exercises.map((e) => [e.key, `${e.name} (${e.points.length} ${e.points.length === 1 ? 'día' : 'días'})`] as [string, string])}
            className="max-w-sm"
          />
          {(() => {
            const all = current.points.map((p) => ({ id: p.id, date: p.date, value: p.e1rm, label: `Mejor serie: ${p.best}` }))
            const best = current.points.reduce((b, p) => (p.e1rm > b.e1rm ? p : b), current.points[0])
            const top = current.points.reduce((b, p) => Math.max(b, p.topWeight), 0)
            return (
              <>
                <Evolution all={all} points={all.filter((p) => inPeriod(p.date, period))} name={`${current.name}: 1RM estimado (kg)`} unit="kg" decimals={1} goodIsHigh />
                <p className="text-sm text-muted">
                  Registro máximo: <span className="font-semibold text-fg tabular-nums">{num(best.e1rm, 1)} kg</span> estimados ({best.best}). Carga más alta usada:{' '}
                  <span className="font-semibold text-fg tabular-nums">{num(top, 1)} kg</span>.
                </p>
              </>
            )
          })()}
        </>
      )}
    </Card>
  )
}

function WellnessCard({ items }: { items: ReturnType<typeof wellnessAverages> }) {
  const any = items.some((w) => w.now != null)
  return (
    <Card className="flex flex-col gap-4 animate-enter">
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

const pad2 = (n: number) => String(n).padStart(2, '0')
const isoDay = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
const dayFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric' })

/**
 * CARGA SEMANAL: esfuerzo de la sesión (1-10) × minutos, sumado por semana (método de Foster).
 * Compara esta semana con la media de las 3 anteriores y avisa si sube de golpe, mirando los partidos del calendario.
 */
function LoadCard({ data, ctx }: { data: ProgressData; ctx: ProgressContext }) {
  const calendar = useDocLive<ActivityCalendarDoc>('activityCalendars', ctx.athleteId)
  const weeks = useMemo(() => weeklyLoad(data.sessions, 8), [data.sessions])
  const ratio = loadRatio(weeks)
  const current = weeks[weeks.length - 1]
  const anyRpe = weeks.some((w) => w.load > 0)
  const missing = weeks.reduce((n, w) => n + w.missing, 0)
  const today = new Date()
  const in7 = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7)
  const matches = (calendar.data?.competitions ?? []).filter((c) => c.date >= isoDay(today) && c.date <= isoDay(in7)).sort((a, b) => a.date.localeCompare(b.date))
  const who = ctx.you ? 'tu' : 'su'

  let advice: { tone: 'ok' | 'warn' | 'info'; text: string } | null = null
  if (ratio != null && ratio > 1.5)
    advice = { tone: 'warn', text: `La carga de esta semana es ${num(ratio, 1)} veces la media de las 3 anteriores. Subir tanto de golpe aumenta la fatiga${matches.length ? ' y hay partido en los próximos días' : ''}: mejor repartir o bajar algo.` }
  else if (ratio != null && ratio < 0.6 && current.sessions > 0)
    advice = { tone: 'info', text: `Semana bastante más suave que las anteriores (${num(ratio, 1)} veces la media).${matches.length ? ' Bien si es para llegar fresco al partido.' : ''}` }
  else if (ratio != null) advice = { tone: 'ok', text: `Carga parecida a las semanas anteriores (${num(ratio, 1)} veces la media).` }

  return (
    <Card className="flex flex-col gap-5 animate-enter">
      <SectionTitle
        icon="activity"
        title="Carga semanal"
        text="Esfuerzo de cada sesión (1-10) × minutos, sumado por semana. Se pide al terminar cada entreno."
      />
      {!anyRpe ? (
        <p className="text-sm text-faint">
          Aún no hay entrenos con el esfuerzo de la sesión. Al terminar el próximo, indica cuánto ha costado (1-10) y aquí verás {who} carga semana a semana.
        </p>
      ) : (
        <>
          <BarChart
            title="Carga semanal"
            label="unidades de carga"
            format={(v) => num(v)}
            data={weeks.map((w, i) => {
              const [y, m, d] = w.week.split('-').map(Number)
              const start = new Date(y, m - 1, d)
              return { key: w.week, label: i === weeks.length - 1 ? 'Esta' : shortDate.format(start).replace('.', ''), full: `Semana del ${shortDate.format(start)}`, count: Math.round(w.load) }
            })}
          />
          {advice && (
            <p className={`rounded-xl px-3 py-2 text-sm ${advice.tone === 'warn' ? 'bg-warning/15 text-warning' : 'bg-surface text-muted'}`}>{advice.text}</p>
          )}
        </>
      )}
      {matches.length > 0 && (
        <p className="text-sm">
          <span className="font-semibold">Próximos días: </span>
          {matches.map((c) => `${c.name || 'Partido'} (${dayFmt.format(new Date(`${c.date}T12:00:00`))})`).join(' · ')}
        </p>
      )}
      {missing > 0 && anyRpe && <p className="text-xs text-faint">{missing} entrenos sin esfuerzo indicado no suman carga.</p>}
    </Card>
  )
}
