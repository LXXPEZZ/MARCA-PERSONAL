import { collection, onSnapshot, query, where, type QueryConstraint } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { db } from '../../lib/firebase'
import { addVelocityTest, removeVelocityTest } from '../../lib/jumpTests'
import type { VelocityTestDoc, WithId } from '../../lib/types'
import { defaultMinVelocity, estimate1RM, linearRegression } from '../../lib/velocity'
import { formatISODate } from '../measurements/MeasurementCard'
import { VelocityAnalyzer } from './VelocityAnalyzer'

const nf2 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const nf1 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 })

function useVelocityTests(clientId: string, trainerId?: string) {
  const [state, setState] = useState<{ data: WithId<VelocityTestDoc>[]; loading: boolean; error: boolean }>({ data: [], loading: true, error: false })
  useEffect(() => {
    const filters: QueryConstraint[] = [where('clientId', '==', clientId)]
    if (trainerId) filters.push(where('trainerId', '==', trainerId))
    return onSnapshot(
      query(collection(db, 'velocityTests'), ...filters),
      (snap) => {
        const data = snap.docs
          .map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as VelocityTestDoc) }))
          .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
        setState({ data, loading: false, error: false })
      },
      () => setState((s) => ({ ...s, loading: false, error: true })),
    )
  }, [clientId, trainerId])
  return state
}

/** Perfil carga-velocidad de un ejercicio y 1RM estimado. */
function Profile({ exercise, tests }: { exercise: string; tests: VelocityTestDoc[] }) {
  const [vmin, setVmin] = useState(String(defaultMinVelocity(exercise)).replace('.', ','))
  const loads = new Set(tests.map((t) => t.loadKg))
  if (loads.size < 2) {
    return (
      <p className="text-sm text-muted">
        <span className="font-medium text-fg">{exercise}:</span> mide al menos dos cargas distintas para ver el perfil carga-velocidad.
      </p>
    )
  }
  const reg = linearRegression(tests.map((t) => t.loadKg), tests.map((t) => t.meanVelocity))
  const v = Number(vmin.replace(',', '.'))
  const rm = reg && v > 0 ? estimate1RM(reg, v) : null
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-surface p-3 text-sm">
      <p className="font-medium">{exercise}</p>
      {reg && reg.slope < 0 ? (
        <>
          <p className="text-muted">
            Velocidad = {nf2.format(reg.intercept)} {reg.slope < 0 ? '−' : '+'} {Math.abs(reg.slope).toFixed(4).replace('.', ',')} × carga · R² {nf2.format(reg.r2)}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-muted">
              Velocidad mínima
              <input
                value={vmin}
                inputMode="decimal"
                onChange={(e) => setVmin(e.target.value)}
                className="h-9 w-16 rounded-lg border border-line bg-bg px-2 text-center text-fg"
                aria-label={`Velocidad mínima de ${exercise}`}
              />
              m/s
            </label>
            {rm && (
              <span className="text-base">
                1RM estimado: <span className="font-bold tabular-nums">{nf1.format(rm)} kg</span>
              </span>
            )}
          </div>
          <p className="text-xs text-faint">
            Estimación. Más fiable con 3-4 cargas bien separadas, la misma técnica y R² cercano a 1.
            {reg.r2 < 0.9 && ' Ahora el R² es bajo: toma el resultado con cautela.'}
          </p>
        </>
      ) : (
        <p className="text-muted">Con estas mediciones la velocidad no baja al subir la carga. Revisa los datos.</p>
      )}
    </div>
  )
}

export function VelocitySection({
  clientId,
  trainerId,
  viewerId,
  role,
}: {
  clientId: string
  trainerId: string
  viewerId: string
  /** self: entrena por su cuenta (ve, mide y borra lo suyo). */
  role: 'trainer' | 'client' | 'self'
}) {
  const list = useVelocityTests(clientId, role !== 'client' ? trainerId : undefined)
  const [measuring, setMeasuring] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const byExercise = new Map<string, WithId<VelocityTestDoc>[]>()
  for (const t of list.data) {
    const key = t.exercise.trim()
    byExercise.set(key, [...(byExercise.get(key) ?? []), t])
  }

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            {role === 'trainer' ? 'Velocidad de la carga' : 'Mi velocidad con carga'}
            <span className="rounded-full border border-warning/50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-warning">En pruebas</span>
          </h2>
          <p className="mt-1 text-sm text-muted">Velocidad de la barra medida con vídeo, perfil carga-velocidad y 1RM estimado.</p>
          <p className="mt-1 text-xs text-faint">
            Aún no se ha comprobado con vídeos reales de móvil. Úsalo para ver tendencias y no para fijar cargas: contrasta el 1RM estimado con una serie real antes de fiarte.
          </p>
        </div>
        {!measuring && (
          <Button onClick={() => setMeasuring(true)}>
            <Icon name="plus" size={18} />
            Medir velocidad
          </Button>
        )}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {measuring && (
        <div className="rounded-[var(--radius-card)] border border-accent/40 bg-surface p-4">
          <VelocityAnalyzer
            onCancel={() => setMeasuring(false)}
            onSave={async (r) => {
              await addVelocityTest(db, { ...r, trainerId, clientId, createdBy: viewerId })
              setMeasuring(false)
            }}
          />
        </div>
      )}
      {list.loading ? (
        <div className="py-4 text-accent"><Spinner label="Cargando…" /></div>
      ) : list.error ? (
        <Notice tone="error">No se han podido cargar las mediciones de velocidad.</Notice>
      ) : list.data.length === 0 ? (
        !measuring && <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">Todavía no hay mediciones de velocidad.</p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            {[...byExercise.entries()].map(([ex, tests]) => (
              <Profile key={ex} exercise={ex} tests={tests} />
            ))}
          </div>
          <ul className="flex flex-col gap-2">
            {list.data.map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-3">
                <span className="w-24 shrink-0 text-xl font-bold tabular-nums">
                  {nf2.format(t.meanVelocity)}
                  <span className="ml-0.5 text-sm font-medium text-muted">m/s</span>
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="font-medium">{t.exercise} · {nf1.format(t.loadKg)} kg</span>
                  <span className="text-muted"> · {formatISODate(t.date)}</span>
                  <span className="block text-xs text-faint">
                    pico {nf2.format(t.peakVelocity)} m/s · recorrido {Math.round(t.rangeM * 100)} cm · {t.captureFps} fps
                    {t.createdBy === clientId && role === 'trainer' && ' · medido por el cliente'}
                    {t.notes && ` · ${t.notes}`}
                  </span>
                </span>
                {role !== 'client' && (
                  <button
                    className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg"
                    aria-label="Borrar medición de velocidad"
                    onClick={() => removeVelocityTest(db, t.id).catch(() => setError('No se ha podido borrar.'))}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}
