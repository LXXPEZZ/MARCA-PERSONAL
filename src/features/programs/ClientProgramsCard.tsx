import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { copyProgram } from '../../lib/programs'
import { useClientPrograms, usePrograms } from './data'
import { SelectField } from './ProgramBuilder'
import { ProgramRow } from './ProgramsPage'

/** En la ficha del cliente: sus rutinas y un atajo para crear una o asignar una plantilla. */
export function ClientProgramsCard({ trainerId, clientId, clientName }: { trainerId: string; clientId: string; clientName: string }) {
  const navigate = useNavigate()
  const programs = useClientPrograms(trainerId, clientId)
  const all = usePrograms(trainerId)
  const templates = all.data.filter((p) => !p.clientId)
  const [template, setTemplate] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function assign() {
    const tpl = templates.find((t) => t.id === template)
    if (!tpl) return
    setBusy(true)
    setError(null)
    try {
      const id = await copyProgram(db, trainerId, tpl, { clientId, status: 'draft' })
      navigate(`/entrenador/rutinas/${id}`)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Rutinas</h2>
          <p className="text-sm text-muted">{clientName} ve en su app la rutina activa, con la semana que le toca.</p>
        </div>
        <Button variant="secondary" onClick={() => navigate(`/entrenador/rutinas/nueva?cliente=${clientId}`)}>
          <Icon name="plus" size={18} /> Nueva rutina
        </Button>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {programs.data.length > 0 && (
        <ul className="flex flex-col gap-2">
          {programs.data.map((p) => (
            <li key={p.id}>
              <ProgramRow program={p} />
            </li>
          ))}
        </ul>
      )}
      {!programs.loading && programs.data.length === 0 && <p className="text-sm text-faint">Todavía no tiene ninguna rutina.</p>}
      {templates.length > 0 && (
        <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
          <div className="min-w-48 flex-1">
            <SelectField
              id={`plantilla-${clientId}`}
              label="Asignar desde una plantilla"
              value={template}
              options={{ '': 'Elige una plantilla', ...Object.fromEntries(templates.map((t) => [t.id, t.name])) }}
              onChange={setTemplate}
            />
          </div>
          <Button variant="secondary" disabled={!template} loading={busy} onClick={assign}>
            Asignar
          </Button>
        </div>
      )}
    </Card>
  )
}
