/**
 * Radar de 0 a 100 con una o dos series (antes y ahora).
 * Las capacidades sin datos se dibujan en gris con «Sin datos» y no cuentan en el polígono (se cierra por el centro).
 */
export interface RadarAxis {
  key: string
  label: string
}

export interface RadarSeries {
  name: string
  values: Record<string, number | null>
  /** 'main' = azul relleno; 'ghost' = contorno gris discontinuo (la evaluación anterior). */
  tone: 'main' | 'ghost'
}

export function RadarChart({ axes, series, title }: { axes: RadarAxis[]; series: RadarSeries[]; title: string }) {
  const S = 320
  const c = S / 2
  const R = 112
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / axes.length
  const pt = (i: number, v: number) => [c + Math.cos(angle(i)) * R * (v / 100), c + Math.sin(angle(i)) * R * (v / 100)] as const
  const poly = (values: Record<string, number | null>) =>
    axes
      .map((a, i) => pt(i, values[a.key] ?? 0))
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ')
  const main = series.find((s) => s.tone === 'main')

  return (
    <figure className="flex flex-col items-center gap-3">
      <svg viewBox={`0 0 ${S} ${S}`} className="w-full max-w-[340px] overflow-visible" role="img" aria-label={title}>
        {[25, 50, 75, 100].map((r) => (
          <polygon key={r} points={axes.map((_, i) => pt(i, r).join(',')).join(' ')} fill="none" stroke="var(--color-line)" strokeWidth="1" />
        ))}
        {axes.map((a, i) => {
          const [x, y] = pt(i, 100)
          return <line key={a.key} x1={c} y1={c} x2={x} y2={y} stroke="var(--color-line)" strokeWidth="1" />
        })}
        <text x={c + 4} y={c - R * 0.5 - 3} fontSize="9" fill="var(--color-faint)">
          50
        </text>
        {series.map((s) =>
          s.tone === 'ghost' ? (
            <polygon key={s.name} points={poly(s.values)} fill="none" stroke="var(--color-faint)" strokeWidth="1.5" strokeDasharray="4 3" strokeLinejoin="round" />
          ) : (
            <polygon
              key={s.name}
              points={poly(s.values)}
              fill="var(--color-accent-soft)"
              stroke="var(--color-accent)"
              strokeWidth="2"
              strokeLinejoin="round"
              className="origin-center animate-fade"
            />
          ),
        )}
        {main &&
          axes.map((a, i) => {
            const v = main.values[a.key]
            if (v == null) return null
            const [x, y] = pt(i, v)
            return <circle key={a.key} cx={x} cy={y} r="3.5" fill="var(--color-accent)" stroke="var(--color-card)" strokeWidth="1.5" />
          })}
        {axes.map((a, i) => {
          const [x, y] = pt(i, 126)
          const v = main?.values[a.key]
          const anchor = Math.abs(x - c) < 8 ? 'middle' : x > c ? 'start' : 'end'
          return (
            <g key={a.key}>
              <text x={x} y={y} textAnchor={anchor} fontSize="11.5" fontWeight="600" fill={v == null ? 'var(--color-faint)' : 'var(--color-fg)'}>
                {a.label}
              </text>
              <text x={x} y={y + 14} textAnchor={anchor} fontSize="11" fill="var(--color-faint)" className="tabular-nums">
                {v == null ? 'Sin datos' : Math.round(v)}
              </text>
            </g>
          )
        })}
      </svg>
      {series.length > 1 && (
        <figcaption className="flex flex-wrap justify-center gap-4 text-xs text-muted">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={s.tone === 'main' ? 'h-2.5 w-4 rounded-sm bg-accent' : 'h-0 w-4 border-t-2 border-dashed border-faint'}
              />
              {s.name}
            </span>
          ))}
        </figcaption>
      )}
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Capacidad</th>
            {series.map((s) => (
              <th key={s.name}>{s.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {axes.map((a) => (
            <tr key={a.key}>
              <th scope="row">{a.label}</th>
              {series.map((s) => (
                <td key={s.name}>{s.values[a.key] == null ? 'Sin datos' : Math.round(s.values[a.key]!)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
