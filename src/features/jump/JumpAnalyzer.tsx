import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { JUMP_TYPES, estimateFps, jumpErrorCm, jumpHeightCm, realFlightMs, type JumpType } from '../../lib/jump'
import { todayISO } from '../../lib/measurements'

const nf1 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const FPS_OPTIONS = [30, 60, 120, 240]

export interface JumpResult {
  date: string
  type: JumpType
  flightTimeMs: number
  captureFps: number
  notes: string
}

/**
 * Analiza un vídeo de salto en el propio móvil: no se sube a ningún sitio.
 * El usuario avanza fotograma a fotograma y marca el despegue y el aterrizaje.
 */
export function JumpAnalyzer({ onSave, onCancel }: { onSave: (r: JumpResult) => Promise<void>; onCancel: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [detectedFps, setDetectedFps] = useState<number | null>(null)
  const [playbackFps, setPlaybackFps] = useState(30)
  const [captureFps, setCaptureFps] = useState(30)
  const [takeoff, setTakeoff] = useState<number | null>(null)
  const [landing, setLanding] = useState<number | null>(null)
  const [type, setType] = useState<JumpType>('cmj')
  const [date, setDate] = useState(todayISO())
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const frameTimes = useRef<number[]>([])

  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])

  // Mide los fps reales del vídeo mientras se reproduce (si el navegador lo permite).
  useEffect(() => {
    const v = videoRef.current
    if (!v || !url || !('requestVideoFrameCallback' in v)) return
    let handle = 0
    const onFrame = (_now: number, meta: { mediaTime: number }) => {
      frameTimes.current.push(meta.mediaTime)
      if (frameTimes.current.length > 400) frameTimes.current.shift()
      const fps = estimateFps(frameTimes.current)
      if (fps && fps !== detectedFps) {
        setDetectedFps(fps)
        setPlaybackFps(fps)
        setCaptureFps((c) => (c < fps ? fps : c))
      }
      handle = v.requestVideoFrameCallback(onFrame)
    }
    handle = v.requestVideoFrameCallback(onFrame)
    return () => v.cancelVideoFrameCallback(handle)
  }, [url, detectedFps])

  function onFile(file: File | undefined) {
    if (!file) return
    if (url) URL.revokeObjectURL(url)
    frameTimes.current = []
    setDetectedFps(null)
    setTakeoff(null)
    setLanding(null)
    setTime(0)
    setUrl(URL.createObjectURL(file))
  }

  function seek(t: number) {
    const v = videoRef.current
    if (!v) return
    v.pause()
    // Se coloca en el centro del fotograma: si se busca justo en el borde, algunos navegadores muestran el anterior.
    const last = Math.max(Math.floor((v.duration || 0) * playbackFps) - 1, 0)
    const frame = Math.min(Math.max(Math.floor(t * playbackFps + 1e-6), 0), last)
    const target = (frame + 0.5) / playbackFps
    v.currentTime = target
    setTime(target)
  }

  function step(frames: number) {
    seek(time + frames / playbackFps)
  }

  function togglePlay() {
    const v = videoRef.current
    if (!v) return
    if (v.paused) {
      // Reproducir lento ayuda a ver el momento justo; también sirve para medir los fps.
      v.playbackRate = 0.25
      void v.play()
    } else v.pause()
  }

  const flightMs = takeoff != null && landing != null && landing > takeoff ? realFlightMs(takeoff, landing, playbackFps, captureFps) : null
  const height = flightMs != null ? jumpHeightCm(flightMs) : null
  const errorCm = flightMs != null ? jumpErrorCm(flightMs, captureFps) : null
  const outOfRange = flightMs != null && (flightMs < 100 || flightMs > 1200)
  const slowMotion = captureFps > playbackFps

  async function save() {
    if (flightMs == null || outOfRange) return
    setBusy(true)
    setError(null)
    try {
      await onSave({ date, type, flightTimeMs: flightMs, captureFps, notes })
    } catch {
      setError('No se ha podido guardar el salto. Inténtalo de nuevo.')
      setBusy(false)
    }
  }

  const frameLabel = (t: number) => `${t.toFixed(3).replace('.', ',')} s · fotograma ${Math.floor(t * playbackFps + 1e-6)}`

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">
        <p className="font-medium text-fg">Cómo grabar</p>
        <ol className="mt-1 list-decimal pl-5">
          <li>Móvil quieto en el suelo o en un trípode, de lado, enfocando los pies.</li>
          <li>Graba a cámara lenta (120 o 240 fps) si tu móvil lo permite.</li>
          <li>Despega y aterriza con las piernas estiradas: si flexionas al caer, la altura sale más alta de lo real.</li>
        </ol>
        <p className="mt-2 text-xs text-faint">El vídeo no sale de tu móvil: se analiza aquí y solo se guarda el resultado.</p>
      </div>

      <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line text-sm font-medium hover:border-faint">
        <Icon name="play" size={16} className="text-accent" />
        {url ? 'Elegir otro vídeo' : 'Elegir o grabar vídeo del salto'}
        <input type="file" accept="video/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Vídeo del salto" />
      </label>

      {url && (
        <>
          <video
            ref={videoRef}
            src={url}
            playsInline
            muted
            preload="auto"
            className="max-h-[60vh] w-full rounded-xl bg-black object-contain"
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />

          <div className="flex flex-col gap-3">
            <input
              type="range"
              min={0}
              max={duration || 0}
              step={1 / playbackFps}
              value={time}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Posición del vídeo"
              className="w-full accent-[var(--color-accent)]"
            />
            <p className="text-center text-sm tabular-nums text-muted">{frameLabel(time)}</p>
            <div className="grid grid-cols-5 gap-2">
              <Button variant="secondary" onClick={() => step(-5)} aria-label="Retroceder 5 fotogramas">−5</Button>
              <Button variant="secondary" onClick={() => step(-1)} aria-label="Retroceder 1 fotograma">−1</Button>
              <Button variant="secondary" onClick={togglePlay} aria-label={playing ? 'Pausar' : 'Reproducir a cámara lenta'}>
                {playing ? '❚❚' : '▶'}
              </Button>
              <Button variant="secondary" onClick={() => step(1)} aria-label="Avanzar 1 fotograma">+1</Button>
              <Button variant="secondary" onClick={() => step(5)} aria-label="Avanzar 5 fotogramas">+5</Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant={takeoff != null ? 'secondary' : 'primary'} onClick={() => setTakeoff(time)}>
                Marcar despegue
              </Button>
              <Button variant={landing != null ? 'secondary' : 'primary'} onClick={() => setLanding(time)} disabled={takeoff == null}>
                Marcar aterrizaje
              </Button>
            </div>
            <p className="text-xs text-faint">
              Despegue: primer fotograma con los dos pies en el aire. Aterrizaje: primer fotograma en que un pie toca el suelo.
            </p>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-surface px-3 py-2">
                <dt className="text-xs text-faint">Despegue</dt>
                <dd className="tabular-nums">{takeoff != null ? frameLabel(takeoff) : '—'}</dd>
              </div>
              <div className="rounded-xl bg-surface px-3 py-2">
                <dt className="text-xs text-faint">Aterrizaje</dt>
                <dd className="tabular-nums">{landing != null ? frameLabel(landing) : '—'}</dd>
              </div>
            </dl>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="fps-rep" className="text-sm font-medium text-muted">
                Fotogramas del vídeo
              </label>
              <select
                id="fps-rep"
                value={playbackFps}
                onChange={(e) => setPlaybackFps(Number(e.target.value))}
                className="h-12 rounded-xl border border-line bg-surface px-3 text-base focus:border-accent focus:outline-none"
              >
                {[...new Set([...(detectedFps ? [detectedFps] : []), 24, 25, ...FPS_OPTIONS])].sort((a, b) => a - b).map((f) => (
                  <option key={f} value={f}>
                    {f} fps{f === detectedFps ? ' (detectado)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="fps-cap" className="text-sm font-medium text-muted">
                Grabado a
              </label>
              <select
                id="fps-cap"
                value={captureFps}
                onChange={(e) => setCaptureFps(Number(e.target.value))}
                className="h-12 rounded-xl border border-line bg-surface px-3 text-base focus:border-accent focus:outline-none"
              >
                {[...new Set([playbackFps, ...FPS_OPTIONS])].filter((f) => f >= playbackFps).sort((a, b) => a - b).map((f) => (
                  <option key={f} value={f}>
                    {f} fps
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="-mt-3 text-xs text-faint">
            {detectedFps ? 'Los fotogramas del vídeo se han detectado al reproducirlo. ' : 'Reproduce el vídeo unos segundos para detectar sus fotogramas. '}
            Si el vídeo se ve a cámara lenta (p. ej. grabado a 240 y guardado a 30), indica en «Grabado a» los fps reales de la grabación.
          </p>
        </>
      )}

      {flightMs != null && (
        <div className={`rounded-[var(--radius-card)] border p-4 ${outOfRange ? 'border-warning/50' : 'border-accent/50 bg-accent-soft'}`} role="status">
          {outOfRange ? (
            <p className="text-sm text-warning">El tiempo de vuelo ({Math.round(flightMs)} ms) no parece un salto. Revisa las marcas y los fps.</p>
          ) : (
            <>
              <p className="text-sm text-muted">Altura de salto</p>
              <p className="text-4xl font-extrabold tabular-nums">
                {nf1.format(height!)} <span className="text-xl font-semibold text-muted">cm</span>
              </p>
              <p className="mt-1 text-sm text-muted">
                Vuelo {Math.round(flightMs)} ms · margen ±{nf1.format(errorCm!)} cm a {captureFps} fps
                {slowMotion && ` · cámara lenta ×${nf1.format(captureFps / playbackFps)}`}
              </p>
              {captureFps < 120 && <p className="mt-1 text-xs text-warning">A {captureFps} fps el margen es grande. Para más precisión graba a 120 o 240 fps.</p>}
            </>
          )}
        </div>
      )}

      {flightMs != null && !outOfRange && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo de salto">
            {JUMP_TYPES.map((t) => (
              <button
                key={t.value}
                role="radio"
                aria-checked={type === t.value}
                onClick={() => setType(t.value)}
                title={t.hint}
                className={`h-9 rounded-full border px-3.5 text-sm font-medium ${type === t.value ? 'border-accent bg-accent-soft text-fg' : 'border-line text-muted'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="-mt-2 text-xs text-faint">{JUMP_TYPES.find((t) => t.value === type)?.hint}</p>
          <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
            <Field label="Fecha" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
            <Field label="Notas (opcional)" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        <Button onClick={save} loading={busy} disabled={flightMs == null || outOfRange}>
          Guardar salto
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}
