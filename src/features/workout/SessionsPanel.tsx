import { Card } from '../../components/ui/Card'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { useSessions } from './data'
import { SessionCard } from './SessionCard'

/** En la ficha del cliente: los entrenamientos que ha hecho, con sus series y observaciones. */
export function SessionsPanel({ clientId, trainerId, clientName }: { clientId: string; trainerId: string; clientName: string }) {
  const sessions = useSessions(clientId, trainerId)
  const done = sessions.data.filter((s) => s.status === 'completed')
  const inProgress = sessions.data.some((s) => s.status === 'in_progress')
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold">Entrenamientos realizados</h2>
        <p className="mt-1 text-sm text-muted">
          Lo que ha registrado {clientName}, con sus observaciones por serie y por ejercicio.
          {inProgress && ` Ahora mismo tiene un entrenamiento en curso.`}
        </p>
      </div>
      {sessions.loading ? (
        <div className="py-4 text-accent">
          <Spinner label="Cargando…" />
        </div>
      ) : sessions.error ? (
        <Notice tone="error">No se han podido cargar los entrenamientos.</Notice>
      ) : done.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">Todavía no ha terminado ningún entrenamiento.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {done.map((s, i) => (
            <SessionCard key={s.id} session={s} defaultOpen={i === 0} />
          ))}
        </div>
      )}
    </Card>
  )
}
