import { useEffect, useRef, useState } from 'react'

export interface Point {
  id: string
  /** AAAA-MM-DD */
  date: string
  value: number
  label: string
}

const dateFmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
const dateFull = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
const toTime = (iso: string) => new Date(`${iso}T12:00:00`).getTime()

function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1
    min -= pad
    max += pad
  }
  const raw = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const start = Math.floor(min / step) * step
  const out: number[] = []
  for (let v = start; v <= max + step * 0.001; v += step) out.push(Math.round(v * 1e6) / 1e6)
  if (out[out.length - 1] < max) out.push(out[out.length - 1] + step)
  return out
}

/**
 * Evolución de una prueba: una sola serie, así que el título hace de leyenda.
 * Eje X proporcional al tiempo. Cada punto muestra su valor al pasar el ratón o al tocarlo.
 */
export function LineChart({
  points,
  unit,
  format,
  title,
  target,
}: {
  points: Point[]
  unit: string
  format: (v: number) => string
  title: string
  /** Línea discontinua de referencia (p. ej. el objetivo). */
  target?: { value: number; label: string }
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const H = 200
  const pad = { l: 44, r: 16, t: 16, b: 28 }
  const values = [...points.map((p) => p.value), ...(target ? [target.value] : [])]
  const ticks = niceTicks(Math.min(...values), Math.max(...values))
  const yMin = ticks[0]
  const yMax = ticks[ticks.length - 1]
  const times = points.map((p) => toTime(p.date))
  const tMin = Math.min(...times)
  const tMax = Math.max(...times)
  const x = (t: number) => (tMax === tMin ? (pad.l + width - pad.r) / 2 : pad.l + ((t - tMin) / (tMax - tMin)) * (width - pad.l - pad.r))
  const y = (v: number) => pad.t + (1 - (v - yMin) / (yMax - yMin || 1)) * (H - pad.t - pad.b)
  const coords = points.map((p) => ({ ...p, cx: x(toTime(p.date)), cy: y(p.value) }))
  const path = coords.map((c, i) => `${i ? 'L' : 'M'}${c.cx.toFixed(1)},${c.cy.toFixed(1)}`).join(' ')
  const shown = coords.find((c) => c.id === active)
  const last = coords[coords.length - 1]

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-sm font-medium text-muted">{title}</figcaption>
      <div ref={ref} className="relative w-full" onMouseLeave={() => setActive(null)}>
        <svg width={width} height={H} role="img" aria-label={`${title}: ${points.length} resultados`} className="block overflow-visible">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth="1" />
              <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--color-faint)" className="tabular-nums">
                {format(t)}
              </text>
            </g>
          ))}
          {coords.length > 1 && (
            <>
              <text x={x(tMin)} y={H - 8} fontSize="11" fill="var(--color-faint)" textAnchor="start">
                {dateFmt.format(new Date(tMin))}
              </text>
              <text x={x(tMax)} y={H - 8} fontSize="11" fill="var(--color-faint)" textAnchor="end">
                {dateFmt.format(new Date(tMax))}
              </text>
            </>
          )}
          {target && (
            <g>
              <line x1={pad.l} x2={width - pad.r} y1={y(target.value)} y2={y(target.value)} stroke="var(--color-success)" strokeWidth="1.5" strokeDasharray="6 4" />
              <text x={pad.l + 6} y={y(target.value) - 6} fontSize="11" fontWeight="600" fill="var(--color-muted)">
                {target.label}: {format(target.value)} {unit}
              </text>
            </g>
          )}
          <path d={path} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {shown && <line x1={shown.cx} x2={shown.cx} y1={pad.t} y2={H - pad.b} stroke="var(--color-faint)" strokeDasharray="3 3" />}
          {coords.map((c) => (
            <g key={c.id}>
              <circle cx={c.cx} cy={c.cy} r={c.id === active ? 6 : 4.5} fill="var(--color-accent)" stroke="var(--color-card)" strokeWidth="2" />
              {/* Zona de toque más grande que el punto. */}
              <circle
                cx={c.cx}
                cy={c.cy}
                r={16}
                fill="transparent"
                tabIndex={0}
                aria-label={`${dateFull.format(new Date(toTime(c.date)))}: ${format(c.value)} ${unit}`}
                onMouseEnter={() => setActive(c.id)}
                onFocus={() => setActive(c.id)}
                onClick={() => setActive(c.id)}
                className="cursor-pointer outline-none"
              />
            </g>
          ))}
          {!shown && last && (
            <text x={last.cx} y={last.cy - 12} textAnchor={last.cx > width - 60 ? 'end' : 'middle'} fontSize="12" fontWeight="600" fill="var(--color-fg)" className="tabular-nums">
              {format(last.value)}
            </text>
          )}
        </svg>
        {shown && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-raised px-3 py-2 text-xs shadow-lg"
            style={{ left: Math.min(Math.max(shown.cx, 70), width - 70), top: shown.cy - 12 }}
          >
            <p className="font-semibold tabular-nums">
              {format(shown.value)} {unit}
            </p>
            <p className="text-faint">{dateFull.format(new Date(toTime(shown.date)))}</p>
            {shown.label && <p className="text-muted">{shown.label}</p>}
          </div>
        )}
      </div>
    </figure>
  )
}
