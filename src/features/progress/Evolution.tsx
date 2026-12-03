import { LineChart } from '../../components/charts/LineChart'
import { DeltaText, fmtISO, num, trendOf } from './ui'

export interface EvoPoint {
  id: string
  date: string
  value: number
  label: string
}

/**
 * Evolución de una serie en el periodo elegido: inicial, actual, cambio (y objetivo si lo hay) y la gráfica.
 * `all` son todos los registros; `points`, los del periodo. Nunca dibuja una gráfica sin datos.
 */
export function Evolution({
  all,
  points,
  name,
  unit,
  decimals,
  goodIsHigh,
  target,
}: {
  all: EvoPoint[]
  points: EvoPoint[]
  name: string
  unit: string
  decimals: number
  goodIsHigh: boolean | null
  target?: { value: number; label: string; better: 'higher' | 'lower' }
}) {
  const fmt = (v: number) => num(v, decimals)
  if (!all.length) return null
  if (!points.length) {
    const last = all[all.length - 1]
    return (
      <p className="rounded-2xl bg-surface px-4 py-3 text-sm text-muted">
        No hay registros en este periodo. El último es de {fmtISO(last.date)}:{' '}
        <span className="font-semibold tabular-nums text-fg">
          {fmt(last.value)} {unit}
        </span>
        . Elige un periodo más largo para ver la evolución.
      </p>
    )
  }
  const first = points[0]
  const last = points[points.length - 1]
  const diff = last.value - first.value
  const trend = trendOf(diff, goodIsHigh, decimals)
  const tiles = [
    { k: 'Inicial', v: `${fmt(first.value)} ${unit}`, sub: fmtISO(first.date) },
    { k: 'Actual', v: `${fmt(last.value)} ${unit}`, sub: fmtISO(last.date) },
  ]
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.k} className="rounded-2xl bg-surface px-3.5 py-2.5">
            <dt className="text-xs text-faint">{t.k}</dt>
            <dd className="font-semibold tabular-nums">{t.v}</dd>
            <dd className="text-xs text-faint">{t.sub}</dd>
          </div>
        ))}
        <div className="rounded-2xl bg-surface px-3.5 py-2.5">
          <dt className="text-xs text-faint">Cambio</dt>
          <dd className="text-sm font-semibold">{points.length > 1 ? <DeltaText diff={diff} pct={first.value && unit !== '%' ? (diff / Math.abs(first.value)) * 100 : null} unit={unit === '%' ? 'pts' : unit} decimals={decimals} trend={trend} /> : '—'}</dd>
          <dd className="text-xs text-faint">
            {points.length} {points.length === 1 ? 'registro' : 'registros'}
          </dd>
        </div>
        <div className="rounded-2xl bg-surface px-3.5 py-2.5">
          <dt className="text-xs text-faint">Objetivo</dt>
          <dd className="font-semibold tabular-nums">{target ? `${fmt(target.value)} ${unit}` : '—'}</dd>
          <dd className="text-xs text-faint">
            {target
              ? (target.better === 'higher' ? last.value >= target.value : last.value <= target.value)
                ? 'Conseguido'
                : `Faltan ${fmt(Math.abs(target.value - last.value))} ${unit}`
              : 'Sin objetivo'}
          </dd>
        </div>
      </dl>
      {points.length > 1 ? (
        <LineChart points={points} unit={unit} format={fmt} title={name} target={target} />
      ) : (
        <p className="text-sm text-faint">Con un segundo registro en este periodo verás la gráfica.</p>
      )}
    </div>
  )
}
