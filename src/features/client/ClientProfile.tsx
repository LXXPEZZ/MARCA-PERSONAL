import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { formatDate } from '../../lib/dates'
import { logout, useClient } from '../auth/AuthProvider'

export function ClientProfile() {
  const { profile, client } = useClient()
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Perfil</h1>
      <Card>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
          <dt className="text-faint">Nombre</dt>
          <dd className="font-medium">{profile.displayName}</dd>
          <dt className="text-faint">Email</dt>
          <dd className="break-all">{profile.email}</dd>
          <dt className="text-faint">Cliente desde</dt>
          <dd>{formatDate(client?.startDate)}</dd>
        </dl>
      </Card>
      {client?.goals && (
        <Card className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-muted">Tus objetivos</h2>
          <p className="whitespace-pre-line">{client.goals}</p>
        </Card>
      )}
      <Button variant="secondary" size="lg" block onClick={() => logout()}>
        Cerrar sesión
      </Button>
    </div>
  )
}
