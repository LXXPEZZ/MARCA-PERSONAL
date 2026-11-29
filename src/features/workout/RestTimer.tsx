import { useEffect, useState } from 'react'
import { Icon } from '../../components/ui/Icon'

function fmt(total: number) {
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Cuenta atrás del descanso. Se calcula con la hora real, así no se desfasa si el móvil bloquea la pantalla. */
export function RestTimer({ seconds, onClose }: { seconds: number; onClose: () => void }) {
  const [end, setEnd] = useState(() => Date.now() + seconds * 1000)
  const [now, setNow] = useState(() => Date.now())
  const left = Math.max(0, Math.ceil((end - now) / 1000))

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (left === 0 && 'vibrate' in navigator) navigator.vibrate?.([200, 100, 200])
  }, [left])

  return (
    <div
      role="timer"
      aria-live="polite"
      className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] lg:bottom-6 lg:rounded-2xl lg:border z-20 mx-auto flex max-w-md items-center gap-3 border-t border-line bg-raised/95 px-5 py-3 backdrop-blur"
    >
      <div className="flex-1">
        <p className="text-xs text-faint">{left === 0 ? 'Descanso terminado' : 'Descanso'}</p>
        <p className={`text-2xl font-bold tabular-nums ${left === 0 ? 'text-success' : ''}`}>{fmt(left)}</p>
      </div>
      <button onClick={() => setEnd((e) => e - 15000)} className="h-10 rounded-lg border border-line px-3 text-sm font-medium" aria-label="Quitar 15 segundos">
        −15
      </button>
      <button onClick={() => setEnd((e) => e + 15000)} className="h-10 rounded-lg border border-line px-3 text-sm font-medium" aria-label="Añadir 15 segundos">
        +15
      </button>
      <button onClick={onClose} className="rounded-lg p-2 text-muted hover:text-fg" aria-label="Cerrar descanso">
        <Icon name="close" size={20} />
      </button>
    </div>
  )
}
