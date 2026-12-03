import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { formatDate } from '../../lib/dates'
import { emptyIntake, intakeToFields, withIntake } from '../../lib/intake'
import { logout, useClient } from '../auth/AuthProvider'
import { ExportCard } from '../backup/ExportCard'
import { MeasurementsPanel } from '../measurements/MeasurementsPanel'
import { IntakeForm } from './IntakeForm'
import { IntakeView } from './IntakeView'

export function ClientProfile() {
  const { user, profile, client, intake } = useClient()
  const [editing, setEditing] = useState(false)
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

      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Mi ficha</h2>
            <p className="mt-1 text-sm text-muted">Tu entrenador la ve para preparar tus entrenamientos. Mantenla al día.</p>
          </div>
          {!editing && (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Editar ficha
            </Button>
          )}
        </div>
        {editing ? (
          <IntakeForm
            uid={user.uid}
            trainerId={client?.trainerId ?? ''}
            initial={intake ? intakeToFields(intake) : emptyIntake(client, profile.displayName)}
            existing={intake}
            submitLabel="Guardar ficha"
            onSaved={() => setEditing(false)}
          />
        ) : intake ? (
          <IntakeView data={intakeToFields(intake)} doc={intake} />
        ) : null}
        {editing && (
          <Button variant="ghost" onClick={() => setEditing(false)}>
            Cancelar
          </Button>
        )}
      </Card>

      {client && <MeasurementsPanel client={withIntake(user.uid, client, intake)} trainerId={client.trainerId} as="client" viewerId={user.uid} />}
      <ExportCard scope="client" uid={user.uid} />
      <Button variant="secondary" size="lg" block onClick={() => logout()}>
        Cerrar sesión
      </Button>
    </div>
  )
}
