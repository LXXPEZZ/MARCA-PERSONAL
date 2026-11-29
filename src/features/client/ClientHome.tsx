import { Card, Eyebrow } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { greeting, todayLabel } from '../../lib/dates'
import { useClient } from '../auth/AuthProvider'

export function ClientHome() {
  const { profile } = useClient()
  const firstName = profile.displayName.split(' ')[0]
  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-sm text-faint">{todayLabel()}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
          {greeting()}, {firstName}
        </h1>
      </header>

      <Card className="flex flex-col gap-2">
        <Eyebrow>Entrenamiento de hoy</Eyebrow>
        <EmptyState title="Aún no tienes entrenamientos asignados">
          Cuando tu entrenador te asigne una rutina, aparecerá aquí y podrás empezarla con un toque.
        </EmptyState>
      </Card>
    </div>
  )
}
