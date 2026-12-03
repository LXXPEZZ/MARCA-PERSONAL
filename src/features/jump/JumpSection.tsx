import { collection, onSnapshot, query, where, type QueryConstraint } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { db } from '../../lib/firebase'
import { jumpErrorCm, jumpTypeLabel } from '../../lib/jump'
import { addJumpTest, removeJumpTest } from '../../lib/jumpTests'
import type { JumpTestDoc, WithId } from '../../lib/types'
import { formatISODate } from '../measurements/MeasurementCard'
import { JumpAnalyzer } from './JumpAnalyzer'

const nf1 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

function useJumpTests(clientId: string, trainerId?: string) {
  const [state, setState] = useState<{ data: WithId<JumpTestDoc>[]; loading: boolean; error: boolean }>({ data: [], loading: true, error: false })
  useEffect(() => {
    const filters: QueryConstraint[] = [where('clientId', '==', clientId)]
    if (trainerId) filters.push(where('trainerId', '==', trainerId))
    return onSnapshot(
      query(collection(db, 'jumpTests'), ...filters),
      (snap) => {
        const data = snap.docs
          .map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as JumpTestDoc) }))
          .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
        setState({ data, loading: false, error: false })
      },
      () => setState((s) => ({ ...s, loading: false, error: true })),
    )
  }, [clientId, trainerId])
  return state
}

/**
 * Pruebas de salto de un cliente. La usan el entrenador (en la ficha) y el cliente (en su perfil).
 * Los dos pueden medir un salto nuevo; solo el entrenador puede borrar.
 */
export function JumpSection({
  clientId,
  trainerId,
  viewerId,
  role,
  clientName,
}: {
  clientId: string
  trainerId: string
  viewerId: string
  /** self: entrena por su cuenta (ve, mide y borra lo suyo). */
  role: 'trainer' | 'client' | 'self'
  clientName: string
}) {
  const list = useJumpTests(clientId, role !== 'client' ? trainerId : undefined)
  const [measuring, setMeasuring] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const best = list.data.reduce<WithId<JumpTestDoc> | null>((b, j) => (j.type === 'cmj' && (!b || j.heightCm > b.heightCm) ? j : b), null)

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{role === 'trainer' ? 'Saltos' : 'Mis saltos'}</h2>
          <p className="mt-1 text-sm text-muted">
            Altura por tiempo de vuelo medido con la cámara del móvil.
            {role === 'trainer' ? ` ${clientName} también puede medir sus saltos.` : role === 'self' ? ' Solo los ves tú.' : ' Tu entrenador ve los resultados.'}
          </p>
        </div>
        {!measuring && (
          <Button onClick={() => setMeasuring(true)}>
            <Icon name="plus" size={18} />
            Medir salto
          </Button>
        )}
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {measuring && (
        <div className="rounded-[var(--radius-card)] border border-accent/40 bg-surface p-4">
          <JumpAnalyzer
            onCancel={() => setMeasuring(false)}
            onSave={async (r) => {
              await addJumpTest(db, { ...r, trainerId, clientId, createdBy: viewerId })
              setMeasuring(false)
            }}
          />
        </div>
      )}

      {best && (
        <p className="text-sm">
          Mejor CMJ: <span className="font-bold tabular-nums">{nf1.format(best.heightCm)} cm</span>{' '}
          <span className="text-faint">({formatISODate(best.date)})</span>
        </p>
      )}

      {list.loading ? (
        <div className="py-4 text-accent">
          <Spinner label="Cargando saltos…" />
        </div>
      ) : list.error ? (
        <Notice tone="error">No se han podido cargar los saltos.</Notice>
      ) : list.data.length === 0 ? (
        !measuring && <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">Todavía no hay saltos medidos.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.data.map((j) => (
            <li key={j.id} className="flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-3">
              <span className="w-20 shrink-0 text-xl font-bold tabular-nums">
                {nf1.format(j.heightCm)}
                <span className="ml-0.5 text-sm font-medium text-muted">cm</span>
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="font-medium">{jumpTypeLabel(j.type)}</span>
                <span className="text-muted"> · {formatISODate(j.date)}</span>
                <span className="block text-xs text-faint">
                  vuelo {Math.round(j.flightTimeMs)} ms · ±{nf1.format(jumpErrorCm(j.flightTimeMs, j.captureFps))} cm a {j.captureFps} fps
                  {j.createdBy === clientId && role === 'trainer' && ' · medido por el cliente'}
                  {j.notes && ` · ${j.notes}`}
                </span>
              </span>
              {role !== 'client' &&
                (removing === j.id ? (
                  <span className="flex gap-1">
                    <Button
                      variant="danger"
                      onClick={() =>
                        removeJumpTest(db, j.id)
                          .catch(() => setError('No se ha podido borrar.'))
                          .finally(() => setRemoving(null))
                      }
                    >
                      Borrar
                    </Button>
                    <Button variant="ghost" onClick={() => setRemoving(null)}>
                      No
                    </Button>
                  </span>
                ) : (
                  <button className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg" onClick={() => setRemoving(j.id)} aria-label="Borrar salto">
                    <Icon name="trash" size={18} />
                  </button>
                ))}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
