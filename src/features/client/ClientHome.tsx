import { Card, Eyebrow } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { greeting, todayLabel } from '../../lib/dates'
import { useClient } from '../auth/AuthProvider'
import { useClientExercises } from '../exercises/data'
import { ExerciseItem } from '../exercises/ExerciseItem'

export function ClientHome() {
  const { user, profile } = useClient()
  const exercises = useClientExercises(user.uid)
  const firstName = profile.displayName.split(' ')[0]
  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-sm text-faint">{todayLabel()}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
          {greeting()}, {firstName}
        </h1>
      </header>

      <section className="flex flex-col gap-3" aria-labelledby="mis-ejercicios">
        <Eyebrow>
          <span id="mis-ejercicios">Tus ejercicios</span>
        </Eyebrow>
        {exercises.loading ? (
          <div className="py-6 text-accent">
            <Spinner label="Cargando ejercicios…" />
          </div>
        ) : exercises.error ? (
          <Notice tone="error">No se han podido cargar tus ejercicios. Revisa tu conexión.</Notice>
        ) : exercises.data.length === 0 ? (
          <Card>
            <EmptyState title="Aún no tienes ejercicios">
              Cuando tu entrenador te añada ejercicios, aparecerán aquí con su vídeo explicativo.
            </EmptyState>
          </Card>
        ) : (
          <ol className="flex flex-col gap-3">
            {exercises.data.map((e, i) => (
              <li key={e.id}>
                <ExerciseItem exercise={e} index={i} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
