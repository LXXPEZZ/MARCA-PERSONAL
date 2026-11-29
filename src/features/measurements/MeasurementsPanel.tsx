import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import type { Sex } from '../../lib/bodycomp'
import { db } from '../../lib/firebase'
import { addMeasurement, removeMeasurement, updateMeasurement } from '../../lib/measurements'
import type { ClientDoc, WithId } from '../../lib/types'
import { useMeasurements } from './data'
import { MeasurementCard } from './MeasurementCard'
import { MeasurementForm } from './MeasurementForm'

const iconButton = 'rounded-lg p-2 text-muted hover:bg-raised hover:text-fg'

/** En la ficha del cliente: el entrenador registra y consulta sus mediciones corporales. */
export function MeasurementsPanel({ client, trainerId }: { client: WithId<ClientDoc>; trainerId: string }) {
  const list = useMeasurements(client.id, trainerId)
  const [mode, setMode] = useState<'new' | string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const sex: Sex | null = client.sex || null
  const firstName = client.displayName.split(' ')[0]
  const editing = mode && mode !== 'new' ? list.data.find((m) => m.id === mode) ?? null : null

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Mediciones corporales</h2>
          <p className="mt-1 text-sm text-muted">
            Peso, perímetros y pliegues. El % de grasa se calcula con Jackson-Pollock y Siri. {firstName} las ve en su perfil.
          </p>
        </div>
        {!mode && (
          <Button onClick={() => setMode('new')}>
            <Icon name="plus" size={18} />
            Nueva medición
          </Button>
        )}
      </div>

      {(!sex || !client.birthDate) && (
        <Notice tone="info">Para calcular el % de grasa, rellena el sexo y la fecha de nacimiento en la ficha.</Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}

      {mode && (
        <div className="rounded-[var(--radius-card)] border border-accent/40 bg-surface p-4">
          <MeasurementForm
            key={mode}
            initial={editing}
            sex={sex}
            heightHint={list.data.find((m) => m.heightCm != null)?.heightCm ?? null}
            submitLabel={editing ? 'Guardar cambios' : 'Guardar medición'}
            onCancel={() => setMode(null)}
            onSubmit={async (m) => {
              if (editing) await updateMeasurement(db, editing.id, m)
              else await addMeasurement(db, trainerId, client.id, m)
              setMode(null)
            }}
          />
        </div>
      )}

      {list.loading ? (
        <div className="py-4 text-accent">
          <Spinner label="Cargando mediciones…" />
        </div>
      ) : list.error ? (
        <Notice tone="error">No se han podido cargar las mediciones.</Notice>
      ) : list.data.length === 0 ? (
        !mode && <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">Todavía no hay mediciones.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {list.data.map((m, i) =>
            removing === m.id ? (
              <div key={m.id} className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-danger/40 bg-card p-4">
                <p className="flex-1 text-sm">¿Borrar la medición del {m.date.split('-').reverse().join('/')}?</p>
                <Button
                  variant="danger"
                  onClick={() =>
                    removeMeasurement(db, m.id)
                      .catch(() => setError('No se ha podido borrar.'))
                      .finally(() => setRemoving(null))
                  }
                >
                  Sí, borrar
                </Button>
                <Button variant="ghost" onClick={() => setRemoving(null)}>
                  Cancelar
                </Button>
              </div>
            ) : (
              <MeasurementCard
                key={m.id}
                m={m}
                previous={list.data[i + 1]}
                sex={sex}
                birthDate={client.birthDate ?? ''}
                actions={
                  <div className="flex shrink-0">
                    <button className={iconButton} onClick={() => setMode(m.id)} aria-label="Editar medición">
                      <Icon name="edit" size={18} />
                    </button>
                    <button className={iconButton} onClick={() => setRemoving(m.id)} aria-label="Borrar medición">
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                }
              />
            ),
          )}
        </div>
      )}
    </Card>
  )
}
