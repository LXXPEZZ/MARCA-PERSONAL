import { Eyebrow } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import type { ClientDoc } from '../../lib/types'
import { useMeasurements } from './data'
import { MeasurementCard } from './MeasurementCard'

/** Perfil del cliente: sus mediciones, solo lectura. */
export function MyMeasurements({ clientId, client }: { clientId: string; client: ClientDoc }) {
  const list = useMeasurements(clientId)
  if (list.loading) return <div className="py-4 text-accent"><Spinner label="Cargando mediciones…" /></div>
  if (list.error || list.data.length === 0) return null
  return (
    <section className="flex flex-col gap-3" aria-labelledby="mis-mediciones">
      <Eyebrow>
        <span id="mis-mediciones">Mis mediciones</span>
      </Eyebrow>
      {list.data.map((m, i) => (
        <MeasurementCard key={m.id} m={m} previous={list.data[i + 1]} sex={client.sex || null} birthDate={client.birthDate ?? ''} />
      ))}
      <p className="text-xs text-faint">
        El % de grasa es una estimación a partir de los pliegues (margen habitual de ±3-4 puntos). Lo importante es la tendencia.
      </p>
    </section>
  )
}
