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
import { emptySet, plannedSetCount, sessionSummary, startSession } from '../../lib/sessions'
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
import { countExercises } from '../../lib/programs'
import { nextDay, sessionTitle } from '../../lib/nextDay'

export function ClientHome() {
  const { user, profile, client, base, mode, trainerId } = useAthlete()
  const self = mode === 'independent'
  const navigate = useNavigate()
  const location = useLocation()
  const justFinished = (location.state as { finished?: boolean } | null)?.finished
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

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-sm text-faint">{todayLabel()}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
          {greeting()}, {firstName}
        </h1>
      </header>

      {justFinished && <Notice tone="success">{self ? '¡Entrenamiento guardado en tu historial!' : '¡Entrenamiento guardado! Tu entrenador ya puede verlo.'}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}

      {current && (
        <Card className="flex flex-col gap-3 border-accent/50">
          <p className="font-semibold">Tienes un entrenamiento a medias</p>
          <p className="text-sm text-muted">
            {current.title && `${current.title} · `}
            {sessionSummary(current).doneSets} de {sessionSummary(current).totalSets} series hechas.
          </p>
          <Button size="lg" block onClick={() => navigate(`${base}/entrenar/${current.id}`)}>
            Continuar entrenamiento
          </Button>
        </Card>
      )}

      {!current && main && due && (
        <Card className="flex flex-col gap-3 border-accent/50">
          {due === 'week-done' ? (
            <>
              <Eyebrow>Esta semana</Eyebrow>
              <p className="text-xl font-bold">Semana completada</p>
              <p className="text-sm text-muted">Has hecho todos los días de {main.name} de esta semana. Descansa o haz algo suave.</p>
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
