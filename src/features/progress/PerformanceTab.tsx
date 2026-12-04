import { useMemo, useState } from 'react'
import { RadarChart } from '../../components/charts/RadarChart'
import { Card } from '../../components/ui/Card'
import { Select } from '../../components/ui/Select'
import { CATEGORIES, TEST_BY_KEY, change, formatValue, type CategoryKey } from '../../lib/performance'
import { evaluationDates, inPeriod, radarScores, valueAt, type PeriodKey } from '../../lib/progress'
import { allPerfSeries, seriesName, type PerfRow, type ProgressContext, type ProgressData } from './derive'
import { Evolution } from './Evolution'
import { Chips, DeltaText, Empty, SectionTitle, fmtISO, num } from './ui'

const CAT_KEYS = CATEGORIES.map((c) => c.key)
const RADAR_AXES = [
  { key: 'strength', label: 'Fuerza' },
  { key: 'power', label: 'Potencia' },
  { key: 'speed', label: 'Velocidad' },
  { key: 'endurance', label: 'Resistencia' },
  { key: 'agility', label: 'Agilidad' },
  { key: 'mobility', label: 'Movilidad' },
]
const betterOf = (t: string) => TEST_BY_KEY.get(t)?.better ?? 'higher'

/** RENDIMIENTO DEPORTIVO: lee las pruebas del apartado RENDIMIENTO (no hay otro registro) y las convierte en gráficas. */
export function PerformanceTab({ data, ctx, period }: { data: ProgressData; ctx: ProgressContext; period: PeriodKey }) {
  const series = useMemo(() => allPerfSeries(data.tests), [data.tests])
  const dates = useMemo(() => evaluationDates(data.tests), [data.tests])
  const [category, setCategory] = useState<CategoryKey | 'all'>('all')
  const [a, setA] = useState('')
  const [b, setB] = useState('')

  if (!data.tests.length)
    return (
      <Card className="theme-performance">
        <Empty
          title="Aún no hay pruebas de rendimiento"
          text="Registra la primera evaluación (sprints, saltos, fuerza, agilidad, resistencia o movilidad) en RENDIMIENTO y aquí verás la evolución, el perfil y las comparativas."
          to={ctx.perfLink}
          cta="Registrar primera evaluación"
        />
      </Card>
    )

  const from = dates.includes(a) ? a : dates[0]
  const to = dates.includes(b) ? b : dates[dates.length - 1]
  const before = radarScores(series, from, betterOf, CAT_KEYS)
  const after = radarScores(series, to, betterOf, CAT_KEYS)
  const scores = (r: typeof after) => Object.fromEntries(CAT_KEYS.map((k) => [k, r[k].score]))
  const dateOpts = dates.map((d) => [d, fmtISO(d)] as [string, string])
  const counts = Object.fromEntries(CAT_KEYS.map((k) => [k, data.tests.filter((t) => t.category === k).length]))
  const shown = series.filter((s) => category === 'all' || s.category === category)

  return (
    <div className="theme-performance flex flex-col gap-6">
      <Chips
        label="Categoría"
        value={category}
        onChange={setCategory}
        options={[
          { key: 'all' as const, label: 'Todas', hint: String(data.tests.length) },
          ...CATEGORIES.map((c) => ({ key: c.key, label: c.name, hint: counts[c.key] ? String(counts[c.key]) : undefined })),
        ]}
      />

      {dates.length > 1 && (
        <Card className="grid grid-cols-2 gap-3 p-4 sm:max-w-xl sm:p-5">
          <Select label="Evaluación inicial" value={from} onChange={setA} options={dateOpts} />
          <Select label="Evaluación actual" value={to} onChange={setB} options={dateOpts} />
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card className="flex flex-col gap-5 animate-enter">
          <SectionTitle icon="radar" title="Perfil de rendimiento" text="Cada capacidad, de 0 a 100 respecto a tu mejor marca personal." />
          <RadarChart
            axes={RADAR_AXES}
            title="Perfil de rendimiento"
            series={
              dates.length > 1 && from !== to
                ? [
                    { name: fmtISO(from), values: scores(before), tone: 'ghost' },
                    { name: fmtISO(to), values: scores(after), tone: 'main' },
                  ]
                : [{ name: fmtISO(to), values: scores(after), tone: 'main' }]
            }
          />
          <details className="rounded-2xl bg-surface px-4 py-3 text-sm text-muted">
            <summary className="cursor-pointer font-medium text-fg">¿Cómo se calcula?</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Para cada prueba se toma el último resultado hasta la fecha elegida y se compara con la mejor marca personal de esa prueba.</li>
              <li>Si más es mejor (saltos, fuerza, Cooper): resultado ÷ mejor marca × 100. Si menos es mejor (sprints, agilidad): mejor marca ÷ resultado × 100.</li>
              <li>Cada capacidad es la media de sus pruebas. 100 significa estar en el mejor nivel personal en todas.</li>
              <li>No usa baremos de población. Las pruebas con valores negativos o cero no entran. Sin pruebas: «Sin datos».</li>
            </ul>
          </details>
        </Card>

        <Card className="flex flex-col gap-5 animate-enter">
          <SectionTitle
            icon="history"
            title="Comparar evaluaciones"
            text={dates.length > 1 ? `De ${fmtISO(from)} a ${fmtISO(to)}. En cada prueba se usa el último resultado hasta esa fecha.` : 'Con una segunda evaluación podrás comparar.'}
          />
          <CompareTable list={shown} from={from} to={to} />
        </Card>
      </div>

      <SeriesCharts list={shown} period={period} />
    </div>
  )
}

function CompareTable({ list, from, to }: { list: ReturnType<typeof allPerfSeries>; from: string; to: string }) {
  const rows = list
    .map((s) => ({ s, test: TEST_BY_KEY.get(s.test), a: valueAt(s, from), b: valueAt(s, to) }))
    .filter((r) => r.test && (r.a || r.b))
  if (!rows.length) return <p className="text-sm text-faint">No hay pruebas de esta categoría hasta esas fechas.</p>
  return (
    <ul className="flex flex-col divide-y divide-line">
      {rows.map(({ s, test, a, b }) => {
        const t = test!
        const c = a && b ? change(t, a.value, b.value) : null
        const sameRecord = a && b && a.id === b.id
        return (
          <li key={s.key} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <p className="truncate font-medium">{seriesName(s)}</p>
              <p className="text-xs text-faint tabular-nums">
                Inicial: {a ? `${formatValue(a.value, t.decimals)} ${t.unit}` : 'sin dato'} · Actual: {b ? `${formatValue(b.value, t.decimals)} ${t.unit}` : 'sin dato'}
              </p>
            </div>
            <div className="shrink-0 text-sm font-semibold">
              {!c ? (
                <span className="text-faint">Sin dato para comparar</span>
              ) : sameRecord ? (
                <span className="text-faint">Sin nueva medición</span>
              ) : (
                <DeltaText
                  diff={c.diff}
                  pct={a!.value > 0 ? c.pct : null}
                  unit={t.unit}
                  decimals={t.decimals}
                  trend={c.same ? 'same' : c.better ? 'better' : 'worse'}
                />
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Gráfica de evolución de cada prueba (y de la potencia estimada en los saltos con peso corporal). */
function SeriesCharts({ list, period }: { list: ReturnType<typeof allPerfSeries>; period: PeriodKey }) {
  const [key, setKey] = useState('')
  const current = list.find((s) => s.key === key) ?? list[0]
  if (!current) return null
  const test = TEST_BY_KEY.get(current.test)
  if (!test) return null
  const toPoint = (r: PerfRow) => ({ id: r.id, date: r.date, value: r.value, label: r.notes || r.label })
  const all = current.results.map(toPoint)
  const power = current.results
    .map((r) => ({ r, d: test.derived?.(r.value, r.extra, test).find((x) => x.label === 'Potencia estimada') }))
    .filter((x) => x.d)
    .map(({ r, d }) => ({ id: `${r.id}-w`, date: r.date, value: d!.value, label: '' }))
  const goodIsHigh = test.better === 'higher'
  return (
    <Card className="flex flex-col gap-5 animate-enter">
      <SectionTitle icon="activity" title="Evolución por prueba" text={test.better === 'lower' ? 'En esta prueba, un valor más bajo es mejor.' : 'En esta prueba, un valor más alto es mejor.'} />
      <Chips label="Prueba" value={current.key} onChange={setKey} options={list.map((s) => ({ key: s.key, label: seriesName(s), hint: String(s.results.length) }))} />
      <Evolution
        all={all}
        points={all.filter((p) => inPeriod(p.date, period))}
        name={`${seriesName(current)} (${test.unit})`}
        unit={test.unit}
        decimals={test.decimals}
        goodIsHigh={goodIsHigh}
      />
      {power.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-line pt-5">
          <h3 className="font-semibold">Potencia estimada (Sayers)</h3>
          <Evolution all={power} points={power.filter((p) => inPeriod(p.date, period))} name="Potencia estimada (W)" unit="W" decimals={0} goodIsHigh />
        </div>
      )}
      <p className="text-xs text-faint">
        Mejor marca: {formatValue(current.results.reduce((b, r) => (goodIsHigh ? Math.max(b, r.value) : Math.min(b, r.value)), current.results[0].value), test.decimals)} {test.unit} ·{' '}
        {num(current.results.length)} {current.results.length === 1 ? 'registro' : 'registros'}
      </p>
    </Card>
  )
}
