import { useEffect, useMemo, useRef, useState } from 'react'
import { exerciseKey } from '../../lib/progress'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/errors'
import { parseVideoUrl } from '../../lib/exercises'
import { db } from '../../lib/firebase'
import { EMPTY_WELLNESS, discardSession, emptySet, finishSession, saveSessionProgress, sessionSummary, type SessionProgress } from '../../lib/sessions'
import type { SessionExercise, SetLog, Wellness } from '../../lib/types'
import { WellnessCard } from './Wellness'
import { VideoEmbed } from '../exercises/VideoEmbed'
import { useSession, useSessions } from './data'
import { bestE1rmByExercise, isRecordSet, lastTimeFor, lastTimeText, newRecords, plannedKg, suggestLoad, type LastTime, type Suggestion } from '../../lib/lastTime'
import { RestTimer } from './RestTimer'
import { PlatesPanel } from './PlatesPanel'
import { BAR_KG } from '../../lib/plates'
import { unlockRestSound } from '../../lib/restSound'
import { loadActiveRest, nextPending, rememberRest, rememberedRest, restFor, saveActiveRest, skipsRest } from '../../lib/rest'
import { useWakeLock } from '../../lib/useWakeLock'
import { SessionRpePicker } from './SessionRpe'
import { useAthlete } from '../auth/AuthProvider'

const cellInput =
  'h-11 w-full min-w-0 rounded-lg border border-line bg-surface px-2 text-center text-base tabular-nums text-fg placeholder:text-faint focus:border-accent focus:outline-none'

function toNumber(text: string, max: number): number | null {
  const t = text.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  if (!Number.isFinite(n) || n < 0) return null
  return Math.min(Math.round(n * 100) / 100, max)
}

/** Campo numérico que deja escribir "72," sin perder la coma mientras se teclea. */
function NumberCell({ value, onChange, label, placeholder, max }: { value: number | null; onChange: (v: number | null) => void; label: string; placeholder?: string; max: number }) {
  const [text, setText] = useState(value == null ? '' : String(value).replace('.', ','))
  return (
    <input
      inputMode="decimal"
      aria-label={label}
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        onChange(toNumber(e.target.value, max))
      }}
      className={cellInput}
    />
  )
}

function SetRow({
  index,
  set,
  plannedReps,
  unit,
  weightHint,
  useRir,
  record,
  onChange,
  onDone,
}: {
  index: number
  set: SetLog
  /** La serie supera la mejor marca anterior del ejercicio. */
  record?: boolean
  plannedReps: string
  /** Segundos o metros en lugar de repeticiones (ejercicios por tiempo o distancia). */
  unit?: 's' | 'm'
  /** Peso que se propone (el mandado o el sugerido). Se ve en gris y se apunta al marcar la serie si no se escribe otro. */
  weightHint: number | null
  useRir: boolean
  onChange: (s: SetLog) => void
  onDone: () => void
}) {
  const [showNote, setShowNote] = useState(Boolean(set.notes))
  return (
    <li className="flex flex-col gap-2">
      <div className="grid grid-cols-[1.75rem_1fr_1fr_1fr_2.75rem] items-center gap-2">
        <span className="text-center text-sm font-semibold text-faint">{index + 1}</span>
        <NumberCell label={`Peso serie ${index + 1}`} placeholder={weightHint != null ? String(weightHint).replace('.', ',') : 'kg'} max={1000} value={set.weightKg} onChange={(v) => onChange({ ...set, weightKg: v })} />
        <NumberCell label={`${unit === 's' ? 'Segundos' : unit === 'm' ? 'Metros' : 'Repeticiones'} serie ${index + 1}`} placeholder={plannedReps || (unit === 's' ? 's' : unit === 'm' ? 'm' : 'reps')} max={unit ? 100000 : 500} value={set.reps} onChange={(v) => onChange({ ...set, reps: v == null ? null : Math.round(v) })} />
        {useRir ? (
          <select
            aria-label={`Repeticiones en recámara serie ${index + 1}`}
            value={set.rir ?? ''}
            onChange={(e) => onChange({ ...set, rir: e.target.value ? Number(e.target.value) : null })}
            className={`${cellInput} px-1`}
          >
            <option value="">RIR</option>
            {[0, 1, 2, 3, 4, 5].map((v) => (
              <option key={v} value={v}>
                {v === 5 ? '5+' : v}
              </option>
            ))}
          </select>
        ) : (
          <select
            aria-label={`Esfuerzo serie ${index + 1}`}
            value={set.rpe ?? ''}
            onChange={(e) => onChange({ ...set, rpe: e.target.value ? Number(e.target.value) : null })}
            className={`${cellInput} px-1`}
          >
            <option value="">RPE</option>
            {[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((v) => (
              <option key={v} value={v}>
                {String(v).replace('.', ',')}
              </option>
            ))}
          </select>
        )}
        <button
          onClick={() => {
            const done = !set.done
            // Si no escribió las repeticiones y el plan dice un número fijo, se da por hecho lo planificado.
            const planned = /^\d{1,5}$/.test(plannedReps.trim()) ? Number(plannedReps.trim()) : null
            onChange({
              ...set,
              done,
              reps: done && set.reps == null ? planned : set.reps,
              weightKg: done && set.weightKg == null ? weightHint : set.weightKg,
            })
            if (done) onDone()
          }}
          aria-pressed={set.done}
          aria-label={set.done ? `Serie ${index + 1} hecha. Desmarcar` : `Marcar serie ${index + 1} como hecha`}
          className={`grid h-11 w-11 place-items-center rounded-lg border transition-colors ${set.done ? 'border-success bg-success/15 text-success' : 'border-line text-faint hover:text-fg'}`}
        >
          <Icon name="check" size={20} />
        </button>
      </div>
      {showNote ? (
        <input
          aria-label={`Observación serie ${index + 1}`}
          value={set.notes}
          maxLength={300}
          placeholder="Observación de esta serie (molestias, técnica, sensaciones…)"
          onChange={(e) => onChange({ ...set, notes: e.target.value })}
          className="ml-9 h-10 rounded-lg border border-line bg-surface px-3 text-sm text-fg placeholder:text-faint focus:border-accent focus:outline-none"
        />
      ) : (
        <button onClick={() => setShowNote(true)} className="ml-9 self-start text-xs font-medium text-muted hover:text-fg">
          + Observación
        </button>
      )}
      {record && (
        <p className="ml-9 flex items-center gap-1 text-xs font-semibold text-success" role="status">
          <Icon name="bolt" size={14} /> ¡Nuevo récord en este ejercicio!
        </p>
      )}
    </li>
  )
}

function ExerciseBlock({
  exercise,
  index,
  last,
  suggestion,
  best,
  onChange,
  onSetDone,
}: {
  exercise: SessionExercise
  index: number
  last: LastTime | null
  suggestion: Suggestion | null
  /** Mejor 1RM estimado anterior de este ejercicio. */
  best?: number
  onChange: (e: SessionExercise) => void
  onSetDone: (setIndex: number) => void
}) {
  const [showVideo, setShowVideo] = useState(false)
  const [showPlates, setShowPlates] = useState(false)
  // Peso propuesto: lo que mandó el entrenador va primero; si no mandó kilos, la sugerencia de la última vez.
  const mandated = plannedKg(exercise.planned.load)
  const weightHint = mandated ?? suggestion?.kg ?? null
  const video = exercise.videoUrl ? parseVideoUrl(exercise.videoUrl) : null
  const p = exercise.planned
  const u = p.unit === 's' ? ' s' : p.unit === 'm' ? ' m' : ''
  const plan = [p.sets && p.reps ? `${p.sets} × ${p.reps}${u}` : p.sets ? `${p.sets} series` : p.reps ? `${p.reps}${u || ' reps'}` : '', p.rest ? `descanso ${p.rest}` : '']
    .filter(Boolean)
    .join(' · ')
  const doneCount = exercise.sets.filter((s) => s.done).length
  // Carga de trabajo para el calentamiento y los discos: la de la próxima serie, o la propuesta.
  const workKg = exercise.sets.find((s) => !s.done && s.weightKg)?.weightKg ?? weightHint
  // Si el entrenador lo planificó con RIR, el cliente apunta el RIR real; si no, el RPE.
  const useRir = Boolean(p.rir)

  function setAt(i: number, s: SetLog) {
    onChange({ ...exercise, sets: exercise.sets.map((x, j) => (j === i ? s : x)) })
  }

  return (
    <section className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-card p-4" aria-labelledby={`ej-${index}`}>
      <header className="flex items-start gap-3">
        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-sm font-bold text-accent">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`ej-${index}`} className="font-semibold">
            {exercise.name}
          </h2>
          {plan && <p className="text-sm text-muted">{plan}</p>}
        </div>
        <span className={`text-xs font-medium ${doneCount === exercise.sets.length ? 'text-success' : 'text-faint'}`}>
          {doneCount}/{exercise.sets.length}
        </span>
      </header>
      {p.notes && <p className="whitespace-pre-line rounded-xl bg-surface px-3 py-2 text-sm text-muted">{p.notes}</p>}
      {last && (
        <div className="flex flex-col gap-1 rounded-xl border border-line px-3 py-2 text-sm">
          <p>
            <span className="font-semibold">Última vez</span>
            <span className="text-faint"> · {last.date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</span>
          </p>
          <p className="tabular-nums text-muted">{lastTimeText(last, p.unit)}</p>
          {suggestion && mandated == null && (
            <p className={suggestion.action === 'up' ? 'text-success' : 'text-muted'}>
              {suggestion.action === 'up' && <Icon name="up" size={14} className="mr-1 inline" />}
              {suggestion.why}
            </p>
          )}
        </div>
      )}
      {(video || (!p.unit && workKg != null && workKg > BAR_KG)) && (
        <div className="flex flex-wrap gap-2">
          {video && (
            <button
              onClick={() => setShowVideo((v) => !v)}
              aria-expanded={showVideo}
              className="flex h-10 items-center gap-2 rounded-xl border border-line px-3 text-sm font-medium hover:border-faint"
            >
              <Icon name="play" size={14} className="text-accent" />
              {showVideo ? 'Ocultar vídeo' : 'Ver vídeo'}
            </button>
          )}
          {!p.unit && workKg != null && workKg > BAR_KG && (
            <button
              onClick={() => setShowPlates((v) => !v)}
              aria-expanded={showPlates}
              className="flex h-10 items-center gap-2 rounded-xl border border-line px-3 text-sm font-medium hover:border-faint"
            >
              <Icon name="plate" size={14} className="text-accent" />
              {showPlates ? 'Ocultar calentamiento' : 'Calentamiento y discos'}
            </button>
          )}
        </div>
      )}
      {showVideo && video && <VideoEmbed video={video} title={exercise.name} />}
      {showPlates && workKg != null && <PlatesPanel workKg={workKg} />}

      <div>
        <div className="grid grid-cols-[1.75rem_1fr_1fr_1fr_2.75rem] gap-2 pb-1 text-center text-[11px] font-medium uppercase tracking-wide text-faint">
          <span>#</span>
          <span>Kg</span>
          <span>{p.unit === 's' ? 'Seg.' : p.unit === 'm' ? 'Metros' : 'Reps'}</span>
          <span>{useRir ? 'RIR' : 'RPE'}</span>
          <span>Hecha</span>
        </div>
        <ol className="flex flex-col gap-2">
          {exercise.sets.map((s, i) => (
            <SetRow key={i} index={i} set={s} plannedReps={p.reps} unit={p.unit} weightHint={weightHint} useRir={useRir} record={isRecordSet(s, best)} onChange={(v) => setAt(i, v)} onDone={() => onSetDone(i)} />
          ))}
        </ol>
        <div className="mt-3 flex gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              const last = exercise.sets[exercise.sets.length - 1]
              // La nueva serie copia el peso de la anterior, que es lo habitual.
              onChange({ ...exercise, sets: [...exercise.sets, { ...emptySet(), weightKg: last?.weightKg ?? null }] })
            }}
            disabled={exercise.sets.length >= 20}
          >
            <Icon name="plus" size={16} />
            Serie
          </Button>
          {exercise.sets.length > 1 && !exercise.sets[exercise.sets.length - 1].done && (
            <Button variant="ghost" onClick={() => onChange({ ...exercise, sets: exercise.sets.slice(0, -1) })}>
              Quitar última
            </Button>
          )}
        </div>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-muted">Observaciones del ejercicio</span>
        <textarea
          value={exercise.notes}
          maxLength={1000}
          rows={2}
          placeholder="Cómo te has sentido, molestias, si el peso era adecuado…"
          onChange={(e) => onChange({ ...exercise, notes: e.target.value })}
          className="min-h-16 rounded-xl border border-line bg-surface px-3 py-2 text-base text-fg placeholder:text-faint focus:border-accent focus:outline-none"
        />
      </label>
    </section>
  )
}

export function WorkoutPage() {
  const { base, user } = useAthlete()
  const { sessionId = '' } = useParams()
  const history = useSessions(user.uid)
  const navigate = useNavigate()
  const session = useSession(sessionId)
  const [exercises, setExercises] = useState<SessionExercise[] | null>(null)
  const [notes, setNotes] = useState('')
  const [wellness, setWellness] = useState<Wellness>(EMPTY_WELLNESS)
  const [error, setError] = useState<string | null>(null)
  const [rest, setRest] = useState<{ seconds: number; fromPlan: boolean; next: string; key: number; endsAt?: number } | null>(() => {
    const r = loadActiveRest(sessionId)
    return r ? { seconds: r.total, fromPlan: r.fromPlan, next: r.next, key: 0, endsAt: r.end } : null
  })
  const [confirm, setConfirm] = useState<'finish' | 'discard' | null>(null)
  const [sessionRpe, setSessionRpe] = useState<number | null>(null)
  const timer = useRef<number | undefined>(undefined)
  // Pantalla encendida mientras se entrena, para ver el descanso sin desbloquear el móvil.
  useWakeLock(!!session.data)
  // Mejores marcas anteriores, para avisar en directo de un récord.
  const bests = useMemo(() => bestE1rmByExercise(history.data, sessionId), [history.data, sessionId])
  const latest = useRef<SessionProgress | null>(null)

  // Se carga una vez desde el servidor (o desde el móvil si no hay conexión); luego manda lo que escribe el cliente.
  useEffect(() => {
    if (session.data && exercises == null) {
      setExercises(session.data.exercises)
      setNotes(session.data.notes)
      setWellness(session.data.wellness ?? EMPTY_WELLNESS)
    }
  }, [session.data, exercises])

  // Guarda lo pendiente al salir de la pantalla.
  useEffect(
    () => () => {
      if (timer.current !== undefined && latest.current) {
        window.clearTimeout(timer.current)
        saveSessionProgress(db, sessionId, latest.current, () => {})
      }
    },
    [sessionId],
  )

  const onError = (err: unknown) => setError(errorMessage(err))

  function scheduleSave(next: SessionProgress) {
    latest.current = next
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      saveSessionProgress(db, sessionId, next, onError)
    }, 700)
  }

  if (session.loading || (session.data && !exercises)) {
    return (
      <div className="py-10 text-accent">
        <Spinner label="Cargando entrenamiento…" />
      </div>
    )
  }
  if (session.error || !session.data || !exercises) {
    return <Notice tone="error">No encontramos este entrenamiento.</Notice>
  }
  if (session.data.status === 'completed') {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="success">Entrenamiento terminado y guardado en tu historial.</Notice>
        <Link to={base} className="text-accent">
          Volver a Hoy
        </Link>
      </div>
    )
  }

  const summary = sessionSummary({ exercises })

  function updateExercise(i: number, e: SessionExercise) {
    const next = exercises!.map((x, j) => (j === i ? e : x))
    setExercises(next)
    scheduleSave({ exercises: next, notes, wellness })
  }

  function closeRest() {
    setRest(null)
    saveActiveRest(null)
  }

  function onSetDone(i: number, s: number) {
    unlockRestSound()
    // Superseries y circuitos (A1, A2…): entre ejercicios del mismo bloque no hay descanso; se descansa al acabar la vuelta.
    if (skipsRest(exercises!, i)) return
    const next = nextPending(exercises!, i, s)
    // Con todo hecho no hace falta descanso.
    if (!next) return closeRest()
    const r = restFor(exercises![i].planned.rest, rememberedRest())
    setRest({ seconds: r.seconds, fromPlan: r.fromPlan, next: next.label, key: Date.now() })
  }

  function onFinish() {
    saveActiveRest(null)
    window.clearTimeout(timer.current)
    timer.current = undefined
    const records = newRecords(exercises!, history.data, sessionId)
    finishSession(db, sessionId, { exercises: exercises!, notes, wellness, sessionRpe }, onError)
    navigate(base, { replace: true, state: { finished: true, records } })
  }

  function onDiscard() {
    saveActiveRest(null)
    window.clearTimeout(timer.current)
    timer.current = undefined
    discardSession(db, sessionId, onError)
    navigate(base, { replace: true })
  }

  return (
    <div className={`flex flex-col gap-5 ${rest ? 'pb-44' : 'pb-16'}`}>
      <header className="flex flex-col gap-1">
        <Link to={base} className="flex items-center gap-1 text-sm text-muted hover:text-fg">
          <Icon name="back" size={16} />
          Hoy
        </Link>
        <h1 className="text-2xl font-extrabold tracking-tight">Entrenamiento</h1>
        {session.data.title && <p className="font-medium">{session.data.title}</p>}
        <p className="text-sm text-muted">
          {summary.doneSets} de {summary.totalSets} series hechas
          {summary.volume > 0 && ` · ${summary.volume.toLocaleString('es-ES')} kg movidos`}
        </p>
        <p className="text-xs text-faint" role="status">
          {session.pending ? 'Guardado en el móvil. Se subirá cuando haya conexión.' : 'Todo guardado.'}
        </p>
      </header>

      {error && <Notice tone="error">{error}</Notice>}

      {exercises.map((e, i) => {
        const last = lastTimeFor(history.data, e.name, sessionId)
        return (
          <ExerciseBlock
            key={i}
            exercise={e}
            index={i}
            last={last}
            suggestion={suggestLoad(last, e.planned)}
            best={bests.get(exerciseKey(e.name))}
            onChange={(v) => updateExercise(i, v)}
            onSetDone={(s) => onSetDone(i, s)}
          />
        )
      })}

      <WellnessCard
        value={wellness}
        onChange={(w) => {
          setWellness(w)
          scheduleSave({ exercises, notes, wellness: w })
        }}
      />

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-muted">Observaciones generales</span>
        <textarea
          value={notes}
          maxLength={2000}
          rows={3}
          placeholder="Cómo ha ido el entrenamiento en general: energía, sueño, molestias…"
          onChange={(e) => {
            setNotes(e.target.value)
            scheduleSave({ exercises, notes: e.target.value, wellness })
          }}
          className="min-h-20 rounded-xl border border-line bg-surface px-3 py-2 text-base text-fg placeholder:text-faint focus:border-accent focus:outline-none"
        />
      </label>

      {confirm ? (
        <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-card p-4">
          <p className="text-sm">
            {confirm === 'finish'
              ? summary.doneSets < summary.totalSets
                ? `Te quedan ${summary.totalSets - summary.doneSets} series sin marcar. ¿Terminar igualmente?`
                : 'Se guardará en tu historial. Si te equivocas en algún dato, podrás corregirlo desde el historial.'
              : 'Se borrará este entrenamiento sin guardarlo.'}
          </p>
          {confirm === 'finish' && <SessionRpePicker value={sessionRpe} onChange={setSessionRpe} />}
          <div className="flex gap-2">
            <Button variant={confirm === 'finish' ? 'primary' : 'danger'} onClick={confirm === 'finish' ? onFinish : onDiscard}>
              {confirm === 'finish' ? 'Sí, terminar' : 'Sí, descartar'}
            </Button>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Button size="lg" block onClick={() => setConfirm('finish')}>
            Terminar entrenamiento
          </Button>
          <Button variant="ghost" block onClick={() => setConfirm('discard')}>
            Descartar
          </Button>
        </div>
      )}

      {rest && (
        <RestTimer
          key={rest.key}
          seconds={rest.seconds}
          endsAt={rest.endsAt}
          next={rest.next}
          onClose={closeRest}
          onTimeChange={(end, total) => saveActiveRest({ sessionId, end, total, fromPlan: rest.fromPlan, next: rest.next })}
          onDurationChange={(secs) => !rest.fromPlan && rememberRest(secs)}
        />
      )}
    </div>
  )
}

