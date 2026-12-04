import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Notice } from '../../components/ui/Notice'
import { errorMessage } from '../../lib/errors'
import { countRecords, downloadJson, exportClientData, exportTrainerData } from '../../lib/exportData'
import { db } from '../../lib/firebase'

/** Botón para descargar una copia de seguridad (entrenador) o los datos propios (cliente). */
export function ExportCard({ scope, uid }: { scope: 'trainer' | 'client' | 'independent'; uid: string }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  async function onExport() {
    setBusy(true)
    setMessage(null)
    try {
      const file = scope === 'client' ? await exportClientData(db, uid) : await exportTrainerData(db, uid, scope === 'independent')
      const date = file.exportedAt.slice(0, 10)
      downloadJson(file, scope === 'trainer' ? `alm-performance-copia-${date}.json` : `alm-performance-mis-datos-${date}.json`)
      setMessage({ tone: 'success', text: `Descargado: ${countRecords(file)} registros. Guárdalo en un sitio seguro.` })
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-bold">{scope === 'trainer' ? 'Copia de seguridad' : 'Descargar mis datos'}</h2>
        <p className="mt-1 text-sm text-muted">
          {scope === 'trainer'
            ? 'Descarga en un archivo todos tus clientes, ejercicios y entrenamientos. Hazlo de vez en cuando: el plan gratuito de Firebase no hace copias automáticas.'
            : 'Descarga en un archivo todo lo que la app guarda sobre ti: tu ficha, tus ejercicios, tus entrenamientos y tu nutrición.'}
        </p>
      </div>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <div>
        <Button variant="secondary" onClick={onExport} loading={busy}>
          {scope === 'trainer' ? 'Exportar todo' : 'Descargar mis datos'}
        </Button>
      </div>
    </Card>
  )
}
