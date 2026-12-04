import { useState } from 'react'
import { BarChart } from '../../../components/charts/BarChart'
import { ADHERENCE_OPTIONS, SCALES, lastDays, weekTrend, type LogFields, type ScaleKey } from '../../../lib/nutrition/tracking'

type Metric = 'adherence' | 'waterLiters' | ScaleKey

const METRICS: { key: Metric; title: string; unit: string; format: (v: number) => string }[] = [
  { key: 'adherence', title: 'Cumplimiento del plan', unit: '%', format: (v) => `${Math.round(v)} %` },
  { key: 'waterLiters', title: 'Agua', unit: 'L', format: (v) => `${v.toLocaleString('es-ES', { maximumFractionDigits: 1 })} L` },
  { key: 'hunger', title: SCALES.hunger.title, unit: 'de 5', format: (v) => v.toLocaleString('es-ES', { maximumFractionDigits: 1 }) },
  { key: 'satiety', title: SCALES.satiety.title, unit: 'de 5', format: (v) => v.toLocaleString('es-ES', { maximumFractionDigits: 1 }) },
  { key: 'digestion', title: SCALES.digestion.title, unit: 'de 5', format: (v) => v.toLocaleString('es-ES', { maximumFractionDigits: 1 }) },
]

const dayFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'narrow' })
const fullFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const toDate = (iso: string) => new Date(`${iso}T12:00:00`)

/** Medias de la última semana y gráfica de 14 días. La usan la persona y su entrenador (solo lectura). */
export function TrackingSummary({ logs, today = new Date() }: { logs: LogFields[]; today?: Date }) {
  const [metric, setMetric] = useState<Metric>('adherence')
  const days = lastDays(logs, 14, today)
  const recorded = days.filter((d) => d.log).length
  const m = METRICS.find((x) => x.key === metric)!
  const adherenceText = (v: number) => ADHERENCE_OPTIONS.reduce((best, o) => (Math.abs(o[0] - v) < Math.abs(best[0] - v) ? o : best))[1].toLowerCase()

  if (recorded === 0) return <p className="text-sm text-faint">Aún no hay días registrados en las dos últimas semanas.</p>

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {METRICS.map((x) => {
          const t = weekTrend(logs, x.key, today)
          const diff = t.now != null && t.before != null ? t.now - t.before : null
          return (
            <li key={x.key} className="flex flex-col gap-0.5 rounded-xl border border-line px-3 py-2.5">
              <span className="text-xs text-faint">{x.title}</span>
              <span className="font-display text-lg font-bold tabular-nums">
                {t.now == null ? '—' : x.format(t.now)}
                {t.now != null && x.unit === 'de 5' && <span className="text-xs font-normal text-faint"> /5</span>}
              </span>
              <span className="text-[11px] text-faint">
                {t.now == null
                  ? 'sin datos esta semana'
                  : x.key === 'adherence'
                    ? `media 7 días · ${adherenceText(t.now)}`
                    : diff == null || Math.abs(diff) < 0.05
                      ? 'media 7 días'
                      : `${diff > 0 ? '↑' : '↓'} ${x.format(Math.abs(diff))} vs semana anterior`}
              </span>
            </li>
          )
        })}
      </ul>

      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Qué dato ver en la gráfica">
        {METRICS.map((x) => (
          <button
            key={x.key}
            type="button"
            role="radio"
            aria-checked={metric === x.key}
            onClick={() => setMetric(x.key)}
            className={`rounded-full border px-3 py-1.5 text-sm ${metric === x.key ? 'border-accent bg-accent-soft text-fg' : 'border-line text-muted hover:text-fg'}`}
          >
            {x.title}
          </button>
        ))}
      </div>
      <BarChart
        title={`${m.title}, últimos 14 días`}
        label={m.unit}
        format={(v) => (metric === 'adherence' ? `${v}` : v.toLocaleString('es-ES', { maximumFractionDigits: 2 }))}
        data={days.map((d) => ({
          key: d.date,
          label: dayFmt.format(toDate(d.date)),
          full: fullFmt.format(toDate(d.date)),
          count: d.log?.[metric] ?? 0,
        }))}
      />
      <p className="text-xs text-faint">
        {recorded} de 14 días registrados. Los días sin dato (o con 0) salen en gris.
      </p>
    </div>
  )
}
