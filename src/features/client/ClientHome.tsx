import { CoachCard } from '../coach/CoachPages'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card, Eyebrow } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { greeting, todayLabel } from '../../lib/dates'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { dayToSessionExercises, type ProgramDay, type ProgramDoc } from '../../lib/programs'
import { discardSession, emptySet, finishSession, plannedSetCount, sessionSummary, startSession } from '../../lib/sessions'
import type { SessionDoc } from '../../lib/types'
import type { WithId } from '../../lib/types'
import { useAthlete } from '../auth/AuthProvider'
import { useClientExercises } from '../exercises/data'
import { ClientProgramView } from '../programs/ClientProgramView'
import { useMyPrograms } from '../programs/data'
import { ExerciseItem } from '../exercises/ExerciseItem'
import { useSessions } from '../workout/data'
import { StreakCard } from './StreakCard'
import { SessionCard } from '../workout/SessionCard'
import { Icon } from '../../components/ui/Icon'
import { countExercises, currentWeekIndex, daysSinceProgramEnd } from '../../lib/programs'
import { nextDay, sessionTitle } from '../../lib/nextDay'
import type { NewRecord } from '../../lib/lastTime'

export function ClientHome() {
  const { user, profile, client, base, mode, trainerId } = useAthlete()
  const self = mode === 'independent'
  const navigate = useNavigate()
  const location = useLocation()
  const finishState = location.state as { finished?: boolean; records?: NewRecord[] } | null
  const justFinished = finishState?.finished
  const records = finishState?.records ?? []
  const exercises = useClientExercises(user.uid)
  const sessions = useSessions(user.uid)
  const programs = useMyPrograms(user.uid)
  const [error, setError] = useState<string | null>(null)
  const firstName = profile.displayName.split(' ')[0]
  const current = sessions.data.find((s) => s.status === 'in_progress')
  const history = sessions.data.filter((s) => s.status === 'completed')

  function onStart() {
    if (!client) return
    setError(null)
    const id = startSession(db, { clientId: user.uid, trainerId, exercises: exercises.data }, (err) =>
      setError(errorMessage(err)),
    )
    navigate(`${base}/entrenar/${id}`)
  }

  function onStartDay(program: WithId<ProgramDoc>, weekIndex: number, day: ProgramDay) {
    if (!client) return
    setError(null)
    const id = startSession(
      db,
      {
        clientId: user.uid,
        trainerId,
        exercises: dayToSessionExercises(day, plannedSetCount, emptySet),
        title: sessionTitle(program, weekIndex, day),
      },
      (err) => setError(errorMessage(err)),
    )
    navigate(`${base}/entrenar/${id}`)
  }

  const hasProgram = programs.data.length > 0
  const main = programs.data[0]
  const due = main && !sessions.loading ? nextDay(main, sessions.data) : null
  // Semana completa: se puede adelantar el primer día de la semana siguiente (o repetir la actual si es la última).
  const ahead = main && due === 'week-done' ? firstDayOf(main, Math.min(currentWeekIndex(main) + 1, main.weeks.length - 1)) : null

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-sm text-faint">{todayLabel()}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
          {greeting()}, {firstName}
        </h1>
      </header>

      {justFinished && <Notice tone="success">{self ? '¡Entrenamiento guardado en tu historial!' : '¡Entrenamiento guardado! Tu entrenador ya puede verlo.'}</Notice>}
      {records.length > 0 && (
        <Card className="flex flex-col gap-2 border-success/50">
          <p className="flex items-center gap-2 font-bold text-success">
            <Icon name="bolt" size={18} /> {records.length === 1 ? '¡Récord nuevo!' : `¡${records.length} récords nuevos!`}
          </p>
          <ul className="flex flex-col gap-1 text-sm">
            {records.map((r) => (
              <li key={r.name}>
                <span className="font-semibold">{r.name}</span>: {r.best} · 1RM estimado {r.e1rm.toLocaleString('es-ES', { maximumFractionDigits: 1 })} kg
                <span className="text-faint"> (antes {r.previous.toLocaleString('es-ES', { maximumFractionDigits: 1 })} kg)</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {error && <Notice tone="error">{error}</Notice>}

      {current && <UnfinishedCard session={current} onContinue={() => navigate(`${base}/entrenar/${current.id}`)} onError={(e) => setError(errorMessage(e))} />}

      {main && daysSinceProgramEnd(main) != null && (
        <Notice tone="info">
          {self
            ? `Tu rutina «${main.name}» ya ha terminado. Puedes repetir la última semana o crear una nueva en Rutinas.`
            : `Tu rutina «${main.name}» ya ha terminado. Mientras tu entrenador prepara la siguiente, repites la última semana.`}
        </Notice>
      )}

      {!current && main && due && (
        <Card className="flex flex-col gap-3 border-accent/50">
          {due === 'week-done' ? (
            <>
              <Eyebrow>Esta semana</Eyebrow>
              <p className="text-xl font-bold">Semana completada</p>
              <p className="text-sm text-muted">Has hecho todos los días de {main.name} de esta semana. Descansa o haz algo suave.</p>
              {ahead && (
                <Button variant="secondary" block onClick={() => onStartDay(main, ahead.weekIndex, ahead.day)}>
                  Adelantar {ahead.day.name}
                  {main.weeks.length > 1 && ` (${main.weeks[ahead.weekIndex].name})`}
                </Button>
              )}
            </>
          ) : (
            <>
              <Eyebrow>Hoy toca</Eyebrow>
              <div>
                <p className="text-xl font-bold">{due.day.name}</p>
                <p className="text-sm text-muted">
                  {main.name}
                  {main.weeks.length > 1 && ` · ${main.weeks[due.weekIndex].name}`} · {countExercises(due.day)} ejercicios · {due.done} de {due.total} días hechos esta semana
                </p>
              </div>
              <Button size="lg" block onClick={() => onStartDay(main, due.weekIndex, due.day)}>
                <Icon name="play" size={16} /> Empezar {due.day.name}
              </Button>
            </>
          )}
        </Card>
      )}

      {!self && client && <CoachCard uid={user.uid} trainerId={trainerId} active={client.status === 'active'} />}

      {!current && !sessions.loading && <StreakCard sessions={sessions.data} base={base} />}

      {hasProgram && (
        <section className="flex flex-col gap-3" aria-labelledby="mi-rutina">
          <Eyebrow>
            <span id="mi-rutina">Tu rutina</span>
          </Eyebrow>
          <ClientProgramView programs={programs.data} onStart={onStartDay} disabled={sessions.loading || !!current} />
        </section>
      )}

      {(!hasProgram || exercises.data.length > 0) && (
        <section className="flex flex-col gap-3" aria-labelledby="mis-ejercicios">
          <Eyebrow>
            <span id="mis-ejercicios">{hasProgram ? 'Otros ejercicios' : 'Tus ejercicios'}</span>
          </Eyebrow>
          {exercises.loading || programs.loading ? (
            <div className="py-6 text-accent">
              <Spinner label="Cargando ejercicios…" />
            </div>
          ) : exercises.error ? (
            <Notice tone="error">No se han podido cargar tus ejercicios. Revisa tu conexión.</Notice>
          ) : exercises.data.length === 0 ? (
            <Card>
              {self ? (
                <EmptyState
                  title="Aún no tienes rutina"
                  action={
                    <Link to={`${base}/rutinas/nueva`}>
                      <Button>Crear mi rutina</Button>
                    </Link>
                  }
                >
                  Crea tu rutina con sus semanas y días. Cuando esté activa, aquí tendrás el día que toca para empezar a entrenar.
                </EmptyState>
              ) : (
                <EmptyState title="Aún no tienes ejercicios">
                  Cuando tu entrenador te prepare la rutina, aparecerá aquí con sus vídeos explicativos.
                </EmptyState>
              )}
            </Card>
          ) : (
            <>
              {!current && (
                <Button size="lg" block variant={hasProgram ? 'secondary' : 'primary'} onClick={onStart} disabled={sessions.loading}>
                  {hasProgram ? 'Entrenar estos ejercicios' : 'Empezar entrenamiento'}
                </Button>
              )}
              <ol className="flex flex-col gap-3">
                {exercises.data.map((e, i) => (
                  <li key={e.id}>
                    <ExerciseItem exercise={e} index={i} />
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      )}

      {history.length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="historial">
          <Eyebrow>
            <span id="historial">Historial</span>
          </Eyebrow>
          {history.slice(0, 10).map((s) => (
            <SessionCard key={s.id} session={s} />
          ))}
        </section>
      )}
    </div>
  )
}

const STALE_MS = 12 * 60 * 60 * 1000
const startedFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })

/**
 * Entreno a medias. Si se empezó hace más de 12 horas, seguramente se olvidó cerrarlo: se ofrece guardarlo como está
 * (con las series marcadas) o descartarlo, para que no quede bloqueando «Hoy».
 */
function UnfinishedCard({ session, onContinue, onError }: { session: WithId<SessionDoc>; onContinue: () => void; onError: (e: unknown) => void }) {
  const [confirm, setConfirm] = useState<'save' | 'discard' | null>(null)
  const sum = sessionSummary(session)
  const started = session.startedAt?.toDate?.()
  const stale = started ? Date.now() - started.getTime() > STALE_MS : false
  return (
    <Card className="flex flex-col gap-3 border-accent/50">
      <p className="font-semibold">{stale ? 'Se quedó un entrenamiento sin terminar' : 'Tienes un entrenamiento a medias'}</p>
      <p className="text-sm text-muted">
        {session.title && `${session.title} · `}
        {sum.doneSets} de {sum.totalSets} series hechas
        {stale && started && ` · empezado el ${startedFmt.format(started)}`}.
      </p>
      {confirm ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            {confirm === 'save'
              ? `Se guardará en tu historial con las ${sum.doneSets} series marcadas.`
              : 'Se borrará este entrenamiento sin guardarlo.'}
          </p>
          <div className="flex gap-2">
            <Button
              variant={confirm === 'save' ? 'primary' : 'danger'}
              onClick={() => {
                if (confirm === 'save') finishSession(db, session.id, { exercises: session.exercises, notes: session.notes, wellness: session.wellness ?? null }, onError)
                else discardSession(db, session.id, onError)
                setConfirm(null)
              }}
            >
              {confirm === 'save' ? 'Sí, guardar' : 'Sí, descartar'}
            </Button>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <>
          <Button size="lg" block onClick={onContinue}>
            Continuar entrenamiento
          </Button>
          {stale && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => setConfirm('save')} disabled={sum.doneSets === 0}>
                Guardar como está
              </Button>
              <Button variant="ghost" onClick={() => setConfirm('discard')}>
                Descartar
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  )
}

function firstDayOf(program: ProgramDoc, weekIndex: number): { weekIndex: number; day: ProgramDay } | null {
  const day = program.weeks[weekIndex]?.days.find((d) => countExercises(d) > 0)
  return day ? { weekIndex, day } : null
}
