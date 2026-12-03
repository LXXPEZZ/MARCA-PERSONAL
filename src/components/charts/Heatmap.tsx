import { useState } from 'react'
import type { HeatDay } from '../../lib/progress'

const DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const full = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const month = new Intl.DateTimeFormat('es-ES', { month: 'short' })
const toDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/**
 * Mapa de actividad: una columna por semana, una fila por día (lunes arriba).
 * Azul = entrenado (más intenso si hubo dos o más); gris = descanso. Se desliza en horizontal en el móvil.
 */
export function Heatmap({ weeks, title }: { weeks: HeatDay[][]; title: string }) {
  const [picked, setPicked] = useState<HeatDay | null>(null)
  const describe = (d: HeatDay) =>
    `${full.format(toDate(d.date))}: ${d.count ? `${d.count} ${d.count === 1 ? 'entrenamiento' : 'entrenamientos'}` : 'descanso'}`
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sr-only">{title}</figcaption>
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <div className="inline-flex gap-[3px]">
          <div className="mr-1 grid grid-rows-[14px_repeat(7,14px)] gap-[3px] text-[10px] leading-[14px] text-faint" aria-hidden="true">
            <span />
            {DAYS.map((d, i) => (
              <span key={d}>{i % 2 === 0 ? d : ''}</span>
            ))}
          </div>
          {weeks.map((w, i) => {
            const first = toDate(w[0].date)
            const showMonth = i === 0 || first.getDate() <= 7
            return (
              <div key={w[0].date} className="grid grid-rows-[14px_repeat(7,14px)] gap-[3px]">
                <span className="text-[10px] leading-[14px] whitespace-nowrap text-faint" aria-hidden="true">
                  {showMonth ? month.format(first).replace('.', '') : ''}
                </span>
                {w.map((d) =>
                  d.future ? (
                    <span key={d.date} className="h-[14px] w-[14px]" />
                  ) : (
                    <button
                      key={d.date}
                      type="button"
                      title={describe(d)}
                      aria-label={describe(d)}
                      onClick={() => setPicked(d)}
                      onMouseEnter={() => setPicked(d)}
                      className={`h-[14px] w-[14px] rounded-[4px] outline-offset-1 transition-transform hover:scale-125 ${
                        picked?.date === d.date ? 'outline-2 outline-fg' : ''
                      } ${d.count >= 2 ? 'bg-accent' : d.count === 1 ? 'bg-accent/65' : 'bg-raised'}`}
                    />
                  ),
                )}
              </div>
            )
          })}
        </div>
      </div>
      <p className="min-h-5 text-sm text-muted first-letter:uppercase" aria-live="polite">
        {picked ? describe(picked) : 'Toca un día para ver el detalle.'}
      </p>
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px] bg-raised" /> Descanso
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px] bg-accent/65" /> 1 entreno
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px] bg-accent" /> 2 o más
        </span>
      </div>
    </figure>
  )
}
