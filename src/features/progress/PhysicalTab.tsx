import { useState, type ReactNode } from 'react'
import { Card } from '../../components/ui/Card'
import { Select } from '../../components/ui/Select'
import { BODY_METRICS, inPeriod, type BodyMetric, type PeriodKey } from '../../lib/progress'
import { bodyPoints, type ProgressContext, type ProgressData } from './derive'
import { Evolution } from './Evolution'
import { Chips, DeltaText, Empty, SectionTitle, fmtISO, num, trendOf } from './ui'

/** EVOLUCIÓN FÍSICA: peso, composición corporal y perímetros, con los registros reales de mediciones. */
export function PhysicalTab({ data, ctx, period, measurePanel }: { data: ProgressData; ctx: ProgressContext; period: PeriodKey; measurePanel?: ReactNode }) {
  const series = BODY_METRICS.map((m) => ({ ...m, all: bodyPoints(data, m.key) }))
  const has = (g: string) => series.filter((s) => s.group === g && s.all.length > 0)
  const weight = series.find((s) => s.key === 'weight')!
  const composition = has('composition')
  const perimeters = has('perimeter')
  const weightGoal = data.goals.find((g) => g.status === 'active' && g.source === 'body' && g.ref === 'weight')
  const noData = !data.measurements.length
  const cta = ctx.measureLink ? { to: ctx.measureLink, cta: 'Registrar medición' } : {}

  return (
    <div className="flex flex-col gap-6">
      {measurePanel}
      {noData ? (
        <Card>
          <Empty
            title="Aún no hay mediciones"
            text={`Registra ${ctx.you ? 'tu' : 'su'} peso, perímetros o pliegues y aquí verás la evolución física con gráficas. No se muestra nada que no se haya medido.`}
            {...(measurePanel ? {} : cta)}
          />
        </Card>
      ) : (
        <>
          <Card className="flex flex-col gap-5 animate-enter">
            <SectionTitle icon="scale" title="Evolución del peso" text="Cada punto es una medición. Toca un punto para ver el valor exacto." />
            {weight.all.length ? (
              <Evolution
                all={weight.all}
                points={weight.all.filter((p) => inPeriod(p.date, period))}
                name="Peso (kg)"
                unit="kg"
                decimals={1}
                goodIsHigh={weightGoal ? weightGoal.better === 'higher' : null}
                target={weightGoal ? { value: weightGoal.targetValue, label: 'Objetivo', better: weightGoal.better } : undefined}
              />
            ) : (
              <Empty title="Sin registros de peso" text="Las mediciones que hay no incluyen el peso." {...cta} />
            )}
          </Card>

          <MetricGroup
            icon="activity"
            title="Composición corporal"
            text="Solo lo que se ha medido: el % de grasa con pliegues se calcula con fórmulas validadas; el de báscula se guarda tal cual."
            list={composition}
            period={period}
            empty={`Para ver la composición corporal, registra pliegues${data.sex && data.birthDate ? '' : ' (y el sexo y la fecha de nacimiento en el perfil)'} o los datos de una báscula de bioimpedancia.`}
            cta={cta}
          />

          <MetricGroup
            icon="user"
            title="Medidas corporales"
            text="Perímetros con cinta métrica."
            list={perimeters}
            period={period}
            empty="Registra cintura, cadera, pecho, brazo o muslo para ver su evolución."
            cta={cta}
          >
            {perimeters.length > 0 && <CompareDates data={data} />}
          </MetricGroup>
        </>
      )}
    </div>
  )
}

type Series = (typeof BODY_METRICS)[number] & { all: ReturnType<typeof bodyPoints> }

function MetricGroup({
  icon,
  title,
  text,
  list,
  period,
  empty,
  cta,
  children,
}: {
  icon: 'activity' | 'user'
  title: string
  text: string
  list: Series[]
  period: PeriodKey
  empty: string
  cta: { to?: string; cta?: string }
  children?: ReactNode
}) {
  const [key, setKey] = useState<BodyMetric | ''>('')
  const current = list.find((s) => s.key === key) ?? list[0]
  return (
    <Card className="flex flex-col gap-5 animate-enter">
      <SectionTitle icon={icon} title={title} text={text} />
      {!current ? (
        <Empty title="Sin datos todavía" text={empty} {...cta} />
      ) : (
        <>
          <Chips label={title} value={current.key} onChange={setKey} options={list.map((s) => ({ key: s.key, label: s.label }))} />
          <Evolution
            all={current.all}
            points={current.all.filter((p) => inPeriod(p.date, period))}
            name={`${current.label} (${current.unit})`}
            unit={current.unit}
            decimals={current.decimals}
            goodIsHigh={current.goodIsHigh}
          />
          <p className="text-xs text-faint">Origen del dato: {current.source}.</p>
          {children}
        </>
      )}
    </Card>
  )
}

/** Compara todos los perímetros entre dos mediciones. */
function CompareDates({ data }: { data: ProgressData }) {
  const dates = [...new Set(data.measurements.map((m) => m.date))].sort()
  const [a, setA] = useState(dates[0])
  const [b, setB] = useState(dates[dates.length - 1])
  if (dates.length < 2) return null
  const at = (date: string) => data.measurements.filter((m) => m.date === date)
  const rows = BODY_METRICS.filter((m) => m.group === 'perimeter').map((m) => {
    const pick = (date: string) => bodyPoints({ ...data, measurements: at(date) }, m.key)[0]?.value ?? null
    return { ...m, from: pick(a), to: pick(b) }
  })
  const opts = dates.map((d) => [d, fmtISO(d)] as [string, string])
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-5">
      <h3 className="font-semibold">Comparar dos fechas</h3>
      <div className="grid grid-cols-2 gap-3 sm:max-w-lg">
        <Select label="Desde" value={a} onChange={setA} options={opts} />
        <Select label="Hasta" value={b} onChange={setB} options={opts} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-left text-xs text-faint">
              <th className="py-2 font-medium">Medida</th>
              <th className="py-2 font-medium">{fmtISO(a)}</th>
              <th className="py-2 font-medium">{fmtISO(b)}</th>
              <th className="py-2 font-medium">Diferencia</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-line">
                <td className="py-2.5 text-muted">{r.label}</td>
                <td className="py-2.5 tabular-nums">{r.from != null ? `${num(r.from, 1)} cm` : '—'}</td>
                <td className="py-2.5 tabular-nums">{r.to != null ? `${num(r.to, 1)} cm` : '—'}</td>
                <td className="py-2.5">
                  {r.from != null && r.to != null ? (
                    <DeltaText diff={r.to - r.from} pct={(100 * (r.to - r.from)) / r.from} unit="cm" decimals={1} trend={trendOf(r.to - r.from, r.goodIsHigh, 1)} />
                  ) : (
                    <span className="text-faint">Sin dato</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
