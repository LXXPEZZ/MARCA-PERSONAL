import type { Wellness } from '../../lib/types'

/** Las cuatro preguntas de cómo se siente el cliente. Las etiquetas extremas explican qué es 1 y qué es 5. */
export const WELLNESS_ITEMS: { key: keyof Wellness; label: string; low: string; high: string; goodIsHigh: boolean }[] = [
  { key: 'energy', label: 'Energía', low: 'Muy baja', high: 'Muy alta', goodIsHigh: true },
  { key: 'sleep', label: 'Sueño', low: 'Muy mal', high: 'Muy bien', goodIsHigh: true },
  { key: 'soreness', label: 'Agujetas', low: 'Ninguna', high: 'Muchas', goodIsHigh: false },
  { key: 'stress', label: 'Estrés', low: 'Nada', high: 'Mucho', goodIsHigh: false },
]

/** Formulario rápido: cinco botones por pregunta. Tocar el mismo número otra vez lo borra. */
export function WellnessCard({ value, onChange }: { value: Wellness; onChange: (w: Wellness) => void }) {
  return (
    <section className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-card p-4" aria-labelledby="sensaciones">
      <div>
        <h2 id="sensaciones" className="font-semibold">
          ¿Cómo te encuentras hoy?
        </h2>
        <p className="text-sm text-muted">Opcional. Ayuda a tu entrenador a ajustar la carga.</p>
      </div>
      {WELLNESS_ITEMS.map((item) => (
        <fieldset key={item.key} className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">{item.label}</legend>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((n) => {
              const on = value[item.key] === n
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${item.label}: ${n} de 5`}
                  onClick={() => onChange({ ...value, [item.key]: on ? null : n })}
                  className={`h-11 rounded-lg border text-base font-semibold tabular-nums transition-colors ${on ? 'border-accent bg-accent-strong text-white' : 'border-line text-muted hover:text-fg'}`}
                >
                  {n}
                </button>
              )
            })}
          </div>
          <div className="flex justify-between text-[11px] text-faint">
            <span>{item.low}</span>
            <span>{item.high}</span>
          </div>
        </fieldset>
      ))}
    </section>
  )
}

/** Resumen corto para el historial: «Energía 4 · Sueño 2 · …». Marca en naranja lo que conviene vigilar. */
export function WellnessSummary({ value }: { value: Wellness | undefined }) {
  if (!value) return null
  const items = WELLNESS_ITEMS.filter((i) => value[i.key] != null)
  if (!items.length) return null
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Sensaciones">
      {items.map((i) => {
        const v = value[i.key]!
        const warn = i.goodIsHigh ? v <= 2 : v >= 4
        return (
          <li key={i.key} className={`rounded-full px-2.5 py-1 text-xs font-medium ${warn ? 'bg-warning/15 text-warning' : 'bg-raised text-muted'}`}>
            {i.label} {v}/5
          </li>
        )
      })}
    </ul>
  )
}
