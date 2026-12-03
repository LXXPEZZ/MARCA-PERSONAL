import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon, type IconName } from '../../components/ui/Icon'

export const num = (v: number, d = 0) => v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
const dateLong = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
export const shortDate = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
export function fmtISO(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return dateLong.format(new Date(y, m - 1, d))
}

/** Botones de opción en fila (periodo, semana/mes…). Se desliza en horizontal en el móvil si no cabe. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  size = 'md',
}: {
  label: string
  value: T
  options: readonly { key: T; label: string }[]
  onChange: (v: T) => void
  size?: 'sm' | 'md'
}) {
  return (
    <div className="-mx-1 max-w-full overflow-x-auto px-1" role="radiogroup" aria-label={label}>
      <div className="inline-flex w-max gap-1 rounded-full border border-line bg-surface p-1">
        {options.map((o) => {
          const active = o.key === value
          return (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(o.key)}
              className={`rounded-full font-medium whitespace-nowrap transition-colors ${size === 'sm' ? 'h-8 px-3 text-xs' : 'h-9 px-4 text-sm'} ${
                active ? 'bg-accent text-white shadow-sm' : 'text-muted hover:text-fg'
              }`}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Fichas para elegir una entre varias series (medidas, ejercicios, categorías). */
export function Chips<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly { key: T; label: string; hint?: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="-mx-1 overflow-x-auto px-1" role="radiogroup" aria-label={label}>
      <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        {options.map((o) => {
          const active = o.key === value
          return (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(o.key)}
              className={`flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
                active ? 'border-accent bg-accent-soft text-fg' : 'border-line text-muted hover:text-fg'
              }`}
            >
              {o.label}
              {o.hint && <span className="text-xs text-faint">{o.hint}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function SectionTitle({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          <Icon name={icon} size={20} />
        </span>
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          {text && <p className="text-sm text-muted">{text}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

/** Estado vacío elegante con lo que hay que registrar y un enlace para hacerlo. */
export function Empty({ title, text, to, cta }: { title: string; text: string; to?: string; cta?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-8 text-center">
      <p className="font-semibold">{title}</p>
      <p className="max-w-md text-sm text-muted">{text}</p>
      {to && cta && (
        <Link to={to} className="mt-1 inline-flex h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-strong">
          <Icon name="plus" size={16} />
          {cta}
        </Link>
      )}
    </div>
  )
}

export type Trend = 'better' | 'worse' | 'same' | 'neutral'

/** Tono de un cambio: mejor, peor, igual, o neutro si no se sabe qué es mejor (p. ej. peso). */
export function trendOf(diff: number, goodIsHigh: boolean | null, decimals: number): Trend {
  if (Math.abs(diff) < 0.5 * 10 ** -decimals) return 'same'
  if (goodIsHigh == null) return 'neutral'
  return diff > 0 === goodIsHigh ? 'better' : 'worse'
}

const trendClass: Record<Trend, string> = { better: 'text-success', worse: 'text-danger', same: 'text-faint', neutral: 'text-fg' }
const trendText: Record<Trend, string> = { better: 'mejora', worse: 'empeora', same: 'se mantiene', neutral: '' }

/** «▲ +5,0 cm (+14,7 %)» con color e icono según si es mejora. */
export function DeltaText({ diff, pct, unit, decimals, trend, showPct = true }: { diff: number; pct?: number | null; unit: string; decimals: number; trend: Trend; showPct?: boolean }) {
  if (trend === 'same')
    return (
      <span className="inline-flex items-center gap-1 text-faint">
        <span aria-hidden="true">=</span> Igual
      </span>
    )
  return (
    <span className={`inline-flex items-center gap-1 tabular-nums ${trendClass[trend]}`}>
      <Icon name={diff > 0 ? 'up' : 'down'} size={14} />
      {diff > 0 ? '+' : '−'}
      {num(Math.abs(diff), decimals)} {unit}
      {showPct && pct != null && Number.isFinite(pct) && <span className="text-faint">({diff > 0 ? '+' : '−'}{num(Math.abs(pct), 1)} %)</span>}
      {trendText[trend] && <span className="sr-only">{trendText[trend]}</span>}
    </span>
  )
}

/** Barra de progreso de un objetivo. */
export function ProgressBar({ value, done }: { value: number; done?: boolean }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-raised" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <div className={`h-full rounded-full transition-[width] duration-700 ease-out ${done ? 'bg-success' : 'bg-accent'}`} style={{ width: `${Math.max(2, value * 100)}%` }} />
    </div>
  )
}
