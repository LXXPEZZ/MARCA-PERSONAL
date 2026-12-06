import { useMemo, useState } from 'react'
import { Card } from '../../components/ui/Card'
import { Select } from '../../components/ui/Select'
import { CATEGORIES, TEST_BY_KEY, change, formatValue, type CategoryKey } from '../../lib/performance'
import { evaluationDates, inPeriod, valueAt, type PeriodKey } from '../../lib/progress'
import { allPerfSeries, seriesName, type PerfRow, type ProgressContext, type ProgressData } from './derive'
import { Evolution } from './Evolution'
import { Chips, DeltaText, Empty, SectionTitle, fmtISO, num } from './ui'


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
  // Resumen por capacidad: cuántas pruebas mejoran, empeoran o siguen igual entre las dos evaluaciones.
  // Sustituye al radar de 0 a 100, que comparaba con la propia mejor marca y casi siempre marcaba 100.
  const summary = CATEGORIES.map((c) => {
    let up = 0
    let down = 0
    let same = 0
    for (const s of series) {
      if (s.category !== c.key) continue
      const t = TEST_BY_KEY.get(s.test)
      const x = valueAt(s, from)
      const y = valueAt(s, to)
      if (!t || !x || !y || x.id === y.id) continue
      const ch = change(t, x.value, y.value)
      if (ch.same) same++
      else if (ch.better) up++
      else down++
    }
    return { ...c, up, down, same }
  }).filter((c) => c.up + c.down + c.same > 0)
  const dateOpts = dates.map((d) => [d, fmtISO(d)] as [string, string])
  const counts = Object.fromEntries(CATEGORIES.map((c) => c.key).map((k) => [k, data.tests.filter((t) => t.category === k).length]))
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
        <Card className="flex flex-col gap-4 animate-enter">
          <SectionTitle icon="radar" title="Qué ha mejorado" text={summary.length ? `Por capacidad, de ${fmtISO(from)} a ${fmtISO(to)}.` : 'Con dos evaluaciones de la misma prueba verás qué mejora y qué no.'} />
          {summary.length > 0 && (
            <ul className="flex flex-col divide-y divide-line">
              {summary.map((c) => (
                <li key={c.key} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="font-medium">{c.name}</span>
                  <span className="flex gap-3 tabular-nums">
                    {c.up > 0 && <span className="text-success">▲ {c.up} mejora{c.up > 1 ? 'n' : ''}</span>}
                    {c.down > 0 && <span className="text-danger">▼ {c.down} empeora{c.down > 1 ? 'n' : ''}</span>}
                    {c.same > 0 && <span className="text-faint">= {c.same} igual</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-faint">
            Los cambios muy pequeños pueden ser ruido de la medición (cronometrar a mano, cansancio del día). Repite las pruebas en condiciones parecidas: misma hora, mismo calentamiento y mismo suelo.
          </p>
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
