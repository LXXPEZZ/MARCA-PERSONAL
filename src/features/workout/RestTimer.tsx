import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/ui/Icon'
import { REST_PRESETS } from '../../lib/rest'
import { beep } from '../../lib/restSound'

function fmt(total: number) {
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Cuenta atrás del descanso tras cada serie. Se calcula con la hora real, así no se desfasa si el móvil
 * bloquea la pantalla. Pita 3 segundos antes y al terminar, y vibra al llegar a cero.
 */
export function RestTimer({
  seconds,
  endsAt,
  next,
  onClose,
  onDurationChange,
  onTimeChange,
}: {
  seconds: number
  /** Hora de fin si se retoma un descanso ya empezado. */
  endsAt?: number
  /** Qué toca después («Press banca · serie 3 de 4»). */
  next?: string | null
  onClose: () => void
  /** Cuando se cambia la duración a mano (para recordarla). */
  onDurationChange?: (seconds: number) => void
  /** Cada vez que cambia la hora de fin o la duración (para guardarlas). */
  onTimeChange?: (end: number, total: number) => void
}) {
  const [total, setTotal] = useState(seconds)
  const [end, setEnd] = useState(() => endsAt ?? Date.now() + seconds * 1000)
  const [now, setNow] = useState(() => Date.now())
  const left = Math.max(0, Math.ceil((end - now) / 1000))
  // Si se retoma un descanso ya acabado, no vuelve a pitar.
  const warned = useRef(left <= 3)
  const finished = useRef(left === 0)
  const closeRef = useRef(onClose)

  const timeRef = useRef(onTimeChange)
  useEffect(() => {
    closeRef.current = onClose
    timeRef.current = onTimeChange
  }, [onClose, onTimeChange])

  useEffect(() => {
    timeRef.current?.(end, total)
  }, [end, total])

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (left > 3) {
      warned.current = false
      finished.current = false
    } else if (left > 0 && !warned.current) {
      warned.current = true
      beep(1, 660)
    } else if (left === 0 && !finished.current) {
      finished.current = true
      beep(3)
      if ('vibrate' in navigator) navigator.vibrate?.([300, 120, 300, 120, 300])
    }
  }, [left])

  // Se cierra solo un rato después de acabar, para no tapar la pantalla.
  useEffect(() => {
    if (left !== 0) return
    const id = window.setTimeout(() => closeRef.current(), 20000)
    return () => window.clearTimeout(id)
  }, [left])

  function change(delta: number) {
    const nextTotal = Math.max(5, total + delta)
    setTotal(nextTotal)
    setEnd((e) => Math.max(Date.now(), e + delta * 1000))
    onDurationChange?.(nextTotal)
  }

  function restart(secs: number) {
    setTotal(secs)
    setEnd(Date.now() + secs * 1000)
    onDurationChange?.(secs)
  }

  const pct = total > 0 ? Math.min(100, ((total - left) / total) * 100) : 100
  const over = left === 0

  return (
    <div
      role="timer"
      aria-live="polite"
      className={`fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] lg:bottom-6 lg:rounded-2xl lg:border z-20 mx-auto max-w-md overflow-hidden border-t bg-raised/95 backdrop-blur ${over ? 'border-success' : 'border-line'}`}
    >
      <div className="h-1 bg-line">
        <div className={`h-full transition-[width] duration-300 ${over ? 'bg-success' : 'bg-accent'}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="flex items-center gap-3 px-5 pt-3">
        <div className="min-w-0 flex-1">
          <p className={`text-xs ${over ? 'font-semibold text-success' : 'text-faint'}`}>{over ? '¡A por la siguiente serie!' : 'Descanso'}</p>
          <p className={`text-3xl font-bold tabular-nums ${over ? 'text-success' : ''}`}>{fmt(left)}</p>
        </div>
        <button onClick={() => change(-15)} className="h-11 rounded-lg border border-line px-3 text-sm font-medium" aria-label="Quitar 15 segundos">
          −15
        </button>
        <button onClick={() => change(15)} className="h-11 rounded-lg border border-line px-3 text-sm font-medium" aria-label="Añadir 15 segundos">
          +15
        </button>
        <button onClick={onClose} className="rounded-lg p-2 text-muted hover:text-fg" aria-label={over ? 'Cerrar descanso' : 'Saltar descanso'}>
          <Icon name="close" size={20} />
        </button>
      </div>
      <p className="truncate px-5 pt-1 text-sm text-muted">{next ? <>Siguiente: <span className="text-fg">{next}</span></> : 'Última serie hecha'}</p>
      <div className="flex items-center gap-2 px-5 pb-3 pt-2">
        <span className="flex-1 text-xs text-faint">Descanso de</span>
        {REST_PRESETS.map((p) => (
          <button
            key={p}
            onClick={() => restart(p)}
            className={`h-7 shrink-0 rounded-full border px-2 text-xs tabular-nums ${total === p ? 'border-accent text-accent' : 'border-line text-muted'}`}
            aria-label={`Descanso de ${fmt(p)}`}
          >
            {fmt(p)}
          </button>
        ))}
      </div>
    </div>
  )
}
