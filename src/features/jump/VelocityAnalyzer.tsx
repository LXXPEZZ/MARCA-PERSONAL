import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { estimateFps } from '../../lib/jump'
import { todayISO } from '../../lib/measurements'
import {
  computeVelocity,
  cutTemplate,
  matchTemplate,
  pxPerMeter,
  toGray,
  type Point,
  type TrackPoint,
  type VelocityResult,
} from '../../lib/velocity'

const nf2 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const W = 360 // ancho de trabajo: imágenes pequeñas para que el análisis vaya rápido en el móvil
const TEMPLATE = 24
const FPS_OPTIONS = [24, 25, 30, 60, 120, 240]

type Mode = 'calibA' | 'calibB' | 'start' | null

export interface VelocityResultToSave {
  date: string
  exercise: string
  loadKg: number
  meanVelocity: number
  peakVelocity: number
  rangeM: number
  captureFps: number
  notes: string
}

export function VelocityAnalyzer({ onSave, onCancel }: { onSave: (r: VelocityResultToSave) => Promise<void>; onCancel: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [size, setSize] = useState({ w: W, h: W })
  const [duration, setDuration] = useState(0)
  const [time, setTime] = useState(0)
  const [playbackFps, setPlaybackFps] = useState(30)
  const [captureFps, setCaptureFps] = useState(30)
  const [detected, setDetected] = useState<number | null>(null)
  const [mode, setMode] = useState<Mode>(null)
  const [calibA, setCalibA] = useState<Point | null>(null)
  const [calibB, setCalibB] = useState<Point | null>(null)
  const [diameterCm, setDiameterCm] = useState('45')
  const [start, setStart] = useState<{ t: number; p: Point } | null>(null)
  const [endT, setEndT] = useState<number | null>(null)
  const [track, setTrack] = useState<(Point & { t: number })[]>([])
  const [progress, setProgress] = useState<number | null>(null)
  const [result, setResult] = useState<VelocityResult | null>(null)
  const [exercise, setExercise] = useState('Sentadilla')
  const [load, setLoad] = useState('')
  const [date, setDate] = useState(todayISO())
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])

  const frameOf = (t: number) => Math.floor(t * playbackFps + 1e-6)

  function draw(extra?: { track?: (Point & { t: number })[] }) {
    const v = videoRef.current
    const c = canvasRef.current
    if (!v || !c || !v.videoWidth) return
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(v, 0, 0, c.width, c.height)
    ctx.lineWidth = 2
    const dot = (p: Point, color: string) => {
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2)
      ctx.stroke()
    }
    if (calibA) dot(calibA, '#f5b841')
    if (calibB) dot(calibB, '#f5b841')
    if (calibA && calibB) {
      ctx.strokeStyle = '#f5b841'
      ctx.beginPath()
      ctx.moveTo(calibA.x, calibA.y)
      ctx.lineTo(calibB.x, calibB.y)
      ctx.stroke()
    }
    const path = extra?.track ?? track
    if (path.length > 1) {
      ctx.strokeStyle = '#4f7cff'
      ctx.beginPath()
      path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
      ctx.stroke()
    }
    if (start) dot(start.p, '#3dd68c')
  }

  async function seekTo(t: number) {
    const v = videoRef.current
    if (!v) return
    const last = Math.max(Math.floor(v.duration * playbackFps) - 1, 0)
    const frame = Math.min(Math.max(Math.floor(t * playbackFps + 1e-6), 0), last)
    const target = (frame + 0.5) / playbackFps
    await new Promise<void>((resolve) => {
      const done = () => {
        v.removeEventListener('seeked', done)
        resolve()
      }
      v.addEventListener('seeked', done)
      v.currentTime = target
    })
    setTime(target)
    draw()
  }

  // Al cargar: se reproduce un momento para medir los fps del vídeo y se vuelve al principio.
  async function onLoaded() {
    const v = videoRef.current!
    const h = Math.round((v.videoHeight / v.videoWidth) * W)
    setSize({ w: W, h })
    setDuration(v.duration)
    const times: number[] = []
    if ('requestVideoFrameCallback' in v) {
      let handle = 0
      const cb = (_n: number, meta: { mediaTime: number }) => {
        times.push(meta.mediaTime)
        handle = v.requestVideoFrameCallback(cb)
      }
      handle = v.requestVideoFrameCallback(cb)
      v.muted = true
      await v.play().catch(() => {})
      await new Promise((r) => setTimeout(r, 1200))
      v.pause()
      v.cancelVideoFrameCallback(handle)
    }
    const fps = estimateFps(times)
    if (fps) {
      setDetected(fps)
      setPlaybackFps(fps)
      setCaptureFps(fps)
    }
    requestAnimationFrame(() => void seekTo(0))
  }

  useEffect(() => draw(), [calibA, calibB, start, track, size]) // eslint-disable-line react-hooks/exhaustive-deps

  function onFile(file: File | undefined) {
    if (!file) return
    if (url) URL.revokeObjectURL(url)
    setCalibA(null)
    setCalibB(null)
    setStart(null)
    setEndT(null)
    setTrack([])
    setResult(null)
    setDetected(null)
    setUrl(URL.createObjectURL(file))
    setMode('calibA')
  }

  function onCanvasClick(e: MouseEvent<HTMLCanvasElement>) {
    const c = canvasRef.current!
    const r = c.getBoundingClientRect()
    const p = { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height }
    if (mode === 'calibA') {
      setCalibA(p)
      setCalibB(null)
      setMode('calibB')
    } else if (mode === 'calibB') {
      setCalibB(p)
      setMode(null)
    } else if (mode === 'start') {
      setStart({ t: time, p })
      setTrack([])
      setResult(null)
      setMode(null)
    }
  }

  const scale = calibA && calibB ? pxPerMeter(calibA, calibB, Number(diameterCm.replace(',', '.')) / 100) : null
  const slow = playbackFps / captureFps // factor para pasar de tiempo de vídeo a tiempo real

  async function analyze() {
    const c = canvasRef.current
    if (!c || !start || endT == null || !scale) return
    setError(null)
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    const grab = () => {
      const img = ctx.getImageData(0, 0, c.width, c.height)
      return { data: toGray(img.data, c.width, c.height), width: c.width, height: c.height }
    }
    const first = frameOf(start.t)
    const last = frameOf(endT)
    if (last - first < 2) {
      setError('El final debe estar al menos 3 fotogramas después del inicio.')
      return
    }
    await seekTo(start.t)
    const g0 = grab()
    const template = { data: cutTemplate(g0, start.p, TEMPLATE), size: TEMPLATE }
    const pts: (Point & { t: number })[] = [{ ...start.p, t: start.t }]
    let pos = start.p
    for (let f = first + 1; f <= last; f++) {
      await seekTo(f / playbackFps)
      pos = matchTemplate(grab(), template, pos, 14)
      pts.push({ ...pos, t: (f + 0.5) / playbackFps })
      setProgress((f - first) / (last - first))
    }
    setProgress(null)
    setTrack(pts)
    draw({ track: pts })
    const real: TrackPoint[] = pts.map((p) => ({ t: p.t * slow, y: p.y }))
    const r = computeVelocity(real, scale)
    if (!r || r.rangeM < 0.05) {
      setError('No se ha detectado subida de la barra. Revisa el punto de inicio y el final.')
      setResult(null)
      return
    }
    setResult(r)
  }

  async function save() {
    if (!result) return
    const loadKg = Number(load.replace(',', '.'))
    if (!exercise.trim() || !(loadKg >= 0) || load.trim() === '') {
      setError('Indica el ejercicio y la carga.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onSave({
        date,
        exercise,
        loadKg,
        meanVelocity: result.meanVelocity,
        peakVelocity: result.peakVelocity,
        rangeM: result.rangeM,
        captureFps,
        notes,
      })
    } catch {
      setError('No se ha podido guardar. Revisa que los valores sean razonables.')
      setBusy(false)
    }
  }

  const stepLabel =
    mode === 'calibA'
      ? '1. Toca un borde del disco (por ejemplo, el izquierdo).'
      : mode === 'calibB'
        ? '2. Toca el borde opuesto del disco, a la misma altura.'
        : mode === 'start'
          ? '4. Toca el centro del disco en este fotograma.'
          : !scale
            ? 'Marca el diámetro del disco para saber la escala.'
            : !start
              ? '3. Ve al fotograma más bajo (inicio de la subida) y pulsa «Marcar inicio».'
              : endT == null
                ? '5. Ve al fotograma más alto (final de la subida) y pulsa «Marcar final».'
                : '6. Pulsa «Analizar».'

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">
        <p className="font-medium text-fg">Cómo grabar</p>
        <ol className="mt-1 list-decimal pl-5">
          <li>Móvil quieto, de lado, a la altura de la barra y mirando de frente al disco.</li>
          <li>Que se vea el disco entero durante todo el movimiento.</li>
          <li>Mejor a 60 fps o más. El vídeo no sale de tu móvil.</li>
        </ol>
      </div>

      <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line text-sm font-medium hover:border-faint">
        <Icon name="play" size={16} className="text-accent" />
        {url ? 'Elegir otro vídeo' : 'Elegir o grabar vídeo'}
        <input type="file" accept="video/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Vídeo de la serie" />
      </label>

      {url && (
        <>
          <video ref={videoRef} src={url} playsInline muted preload="auto" className="hidden" onLoadedData={onLoaded} />
          <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm" role="status">
            {stepLabel}
          </p>
          <canvas
            ref={canvasRef}
            width={size.w}
            height={size.h}
            onClick={onCanvasClick}
            aria-label="Fotograma del vídeo. Toca para marcar."
            className={`max-h-[60vh] w-full rounded-xl bg-black object-contain ${mode ? 'cursor-crosshair' : ''}`}
            style={{ aspectRatio: `${size.w} / ${size.h}` }}
          />
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={1 / playbackFps}
            value={time}
            onChange={(e) => void seekTo(Number(e.target.value))}
            aria-label="Posición del vídeo"
            className="w-full"
          />
          <p className="-mt-3 text-center text-sm tabular-nums text-muted">
            {time.toFixed(3).replace('.', ',')} s · fotograma {frameOf(time)}
          </p>
          <div className="grid grid-cols-4 gap-2">
            <Button variant="secondary" onClick={() => void seekTo(time - 5 / playbackFps)} aria-label="Retroceder 5 fotogramas">−5</Button>
            <Button variant="secondary" onClick={() => void seekTo(time - 1 / playbackFps)} aria-label="Retroceder 1 fotograma">−1</Button>
            <Button variant="secondary" onClick={() => void seekTo(time + 1 / playbackFps)} aria-label="Avanzar 1 fotograma">+1</Button>
            <Button variant="secondary" onClick={() => void seekTo(time + 5 / playbackFps)} aria-label="Avanzar 5 fotogramas">+5</Button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Diámetro del disco (cm)" inputMode="decimal" value={diameterCm} onChange={(e) => setDiameterCm(e.target.value)} />
            <div className="flex items-end">
              <Button variant="secondary" block onClick={() => setMode('calibA')}>
                {scale ? 'Volver a marcar disco' : 'Marcar disco'}
              </Button>
            </div>
            <Button variant={start ? 'secondary' : 'primary'} onClick={() => setMode('start')} disabled={!scale}>
              Marcar inicio
            </Button>
            <Button variant={endT != null ? 'secondary' : 'primary'} onClick={() => setEndT(time)} disabled={!start || time <= start.t}>
              Marcar final
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="vfps" className="text-sm font-medium text-muted">Fotogramas del vídeo</label>
              <select id="vfps" value={playbackFps} onChange={(e) => setPlaybackFps(Number(e.target.value))} className="h-12 rounded-xl border border-line bg-surface px-3">
                {[...new Set([...(detected ? [detected] : []), ...FPS_OPTIONS])].sort((a, b) => a - b).map((f) => (
                  <option key={f} value={f}>{f} fps{f === detected ? ' (detectado)' : ''}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="vcap" className="text-sm font-medium text-muted">Grabado a</label>
              <select id="vcap" value={captureFps} onChange={(e) => setCaptureFps(Number(e.target.value))} className="h-12 rounded-xl border border-line bg-surface px-3">
                {[...new Set([playbackFps, 60, 120, 240])].filter((f) => f >= playbackFps).sort((a, b) => a - b).map((f) => (
                  <option key={f} value={f}>{f} fps</option>
                ))}
              </select>
            </div>
          </div>

          <Button onClick={analyze} disabled={!scale || !start || endT == null || progress != null}>
            {progress != null ? `Analizando… ${Math.round(progress * 100)} %` : 'Analizar'}
          </Button>
        </>
      )}

      {result && (
        <div className="rounded-[var(--radius-card)] border border-accent/50 bg-accent-soft p-4" role="status" aria-label="Resultado de velocidad">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <p className="text-xs text-muted">Velocidad media</p>
              <p className="text-2xl font-extrabold tabular-nums">{nf2.format(result.meanVelocity)}<span className="ml-1 text-sm font-medium text-muted">m/s</span></p>
            </div>
            <div>
              <p className="text-xs text-muted">Velocidad pico</p>
              <p className="text-2xl font-extrabold tabular-nums">{nf2.format(result.peakVelocity)}<span className="ml-1 text-sm font-medium text-muted">m/s</span></p>
            </div>
            <div>
              <p className="text-xs text-muted">Recorrido</p>
              <p className="text-2xl font-extrabold tabular-nums">{Math.round(result.rangeM * 100)}<span className="ml-1 text-sm font-medium text-muted">cm</span></p>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted">
            Subida en {Math.round(result.durationS * 1000)} ms. La línea azul del vídeo es el recorrido detectado: si no sigue al disco, vuelve a marcar el inicio.
          </p>
        </div>
      )}

      {result && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Ejercicio" value={exercise} maxLength={80} list="ejercicios-velocidad" onChange={(e) => setExercise(e.target.value)} />
          <datalist id="ejercicios-velocidad">
            {['Sentadilla', 'Press banca', 'Peso muerto', 'Press militar', 'Hip thrust'].map((n) => <option key={n} value={n} />)}
          </datalist>
          <Field label="Carga (kg)" inputMode="decimal" value={load} onChange={(e) => setLoad(e.target.value)} />
          <Field label="Fecha" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
          <Field label="Notas (opcional)" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
        </div>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        <Button onClick={save} loading={busy} disabled={!result}>
          Guardar
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}
