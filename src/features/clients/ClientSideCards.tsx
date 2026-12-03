import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { TextArea } from '../../components/ui/Field'
import { Notice } from '../../components/ui/Notice'
import { errorMessage } from '../../lib/errors'
import { useMeasurements } from '../measurements/data'
import { formatISODate } from '../measurements/MeasurementCard'
import { saveClientPrivate, useClientPrivate } from './data'

/** Peso y altura de la última medición que los tenga. Se registran en «Mediciones». */
export function LatestBody({ clientId, trainerId }: { clientId: string; trainerId: string }) {
  const { data } = useMeasurements(clientId, trainerId)
  const weight = data.find((m) => m.weightKg != null)
  const height = data.find((m) => m.heightCm != null)
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">Peso y altura</h2>
      {weight || height ? (
        <dl className="grid grid-cols-2 gap-3">
          <div>
            <dt className="text-xs text-faint">Peso</dt>
            <dd className="tabular font-display text-2xl font-bold">{weight ? `${weight.weightKg} kg` : '—'}</dd>
            {weight && <dd className="text-xs text-faint">{formatISODate(weight.date)}</dd>}
          </div>
          <div>
            <dt className="text-xs text-faint">Altura</dt>
            <dd className="tabular font-display text-2xl font-bold">{height ? `${height.heightCm} cm` : '—'}</dd>
            {height && <dd className="text-xs text-faint">{formatISODate(height.date)}</dd>}
          </div>
        </dl>
      ) : (
        <p className="text-sm text-muted">Se rellenan con la última medición. Añade una en «Mediciones».</p>
      )}
    </Card>
  )
}

/** Observaciones que solo ve el entrenador (colección aparte, el cliente no tiene permiso de lectura). */
export function ClientPrivateNotes({ clientId, trainerId }: { clientId: string; trainerId: string }) {
  const { data, loading } = useClientPrivate(clientId)
  const [notes, setNotes] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    if (!loading && notes === null) setNotes(data?.notes ?? '')
  }, [loading, data, notes])

  const saved = data?.notes ?? ''
  async function onSave() {
    if (notes === null) return
    setSaving(true)
    setMessage(null)
    try {
      await saveClientPrivate(clientId, trainerId, notes)
      setMessage({ tone: 'success', text: 'Observaciones guardadas.' })
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-bold">Observaciones del entrenador</h2>
        <p className="text-xs text-faint">Solo las ves tú. Van aparte de la ficha que rellena el cliente.</p>
      </div>
      <TextArea
        label="Observaciones del entrenador"
        value={notes ?? ''}
        maxLength={5000}
        disabled={notes === null}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Cómo responde al entrenamiento, qué le motiva, qué vigilar…"
      />
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <div>
        <Button variant="secondary" onClick={onSave} loading={saving} disabled={notes === null || notes.trim() === saved}>
          Guardar observaciones
        </Button>
      </div>
    </Card>
  )
}
