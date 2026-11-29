import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, TextArea } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { formatDate } from '../../lib/dates'
import { errorMessage } from '../../lib/errors'
import type { ClientStatus } from '../../lib/types'
import { useTrainer } from '../auth/AuthProvider'
import { ClientExercisesPanel } from '../exercises/ClientExercisesPanel'
import { SessionsPanel } from '../workout/SessionsPanel'
import { MeasurementsPanel } from '../measurements/MeasurementsPanel'
import { JumpSection } from '../jump/JumpSection'
import { VelocitySection } from '../jump/VelocitySection'
import { saveClient, setClientStatus, useClientDoc, type ClientEdit } from './data'
import { StatusPill } from './StatusPill'

const TIMEZONES = ['Europe/Madrid', 'Atlantic/Canary', 'Europe/Lisbon', 'Europe/London', 'America/Mexico_City', 'America/Bogota', 'America/Argentina/Buenos_Aires']

export function ClientDetailPage() {
  const { clientId = '' } = useParams()
  const { user } = useTrainer()
  const { data: client, loading, error } = useClientDoc(clientId)
  const [form, setForm] = useState<ClientEdit | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [confirming, setConfirming] = useState<ClientStatus | null>(null)

  useEffect(() => {
    if (client && !form) setForm({ displayName: client.displayName, goals: client.goals, equipment: client.equipment, timezone: client.timezone, sex: client.sex ?? '', birthDate: client.birthDate ?? '' })
  }, [client, form])

  if (loading) {
    return (
      <div className="py-10 text-accent">
        <Spinner label="Cargando ficha…" />
      </div>
    )
  }
  if (error || !client || !form) {
    return <Notice tone="error">No encontramos esta ficha o no tienes acceso a ella.</Notice>
  }

  const dirty =
    form.displayName !== client.displayName ||
    form.goals !== client.goals ||
    form.equipment !== client.equipment ||
    form.timezone !== client.timezone ||
    form.sex !== (client.sex ?? '') ||
    form.birthDate !== (client.birthDate ?? '')

  async function onSave(e: FormEvent) {
    e.preventDefault()
    if (!form || !form.displayName.trim()) return
    setSaving(true)
    setMessage(null)
    try {
      await saveClient(clientId, form)
      setMessage({ tone: 'success', text: 'Cambios guardados.' })
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus(status: ClientStatus) {
    setMessage(null)
    try {
      await setClientStatus(clientId, status)
      setConfirming(null)
      const text: Record<ClientStatus, string> = {
        active: 'Acceso reactivado.',
        disabled: 'Acceso desactivado. Sus datos siguen guardados.',
        archived: 'Ficha archivada. Su historial se conserva.',
      }
      setMessage({ tone: 'success', text: text[status] })
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    }
  }

  const tzOptions = TIMEZONES.includes(form.timezone) ? TIMEZONES : [form.timezone, ...TIMEZONES]

  return (
    <div className="flex flex-col gap-6">
      <Link to="/entrenador/clientes" className="inline-flex items-center gap-1 self-start text-sm text-muted hover:text-fg">
        <Icon name="back" size={18} />
        Clientes
      </Link>

      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">{client.displayName}</h1>
        <StatusPill status={client.status} />
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <form onSubmit={onSave} className="flex flex-col gap-4">
            <h2 className="text-lg font-bold">Ficha</h2>
            <Field label="Nombre" value={form.displayName} maxLength={80} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
            <TextArea
              label="Objetivos deportivos"
              value={form.goals}
              maxLength={2000}
              placeholder="Ej.: ganar fuerza en básicos, preparar una carrera de 10 km…"
              onChange={(e) => setForm({ ...form, goals: e.target.value })}
            />
            <TextArea
              label="Material disponible"
              value={form.equipment}
              maxLength={1000}
              placeholder="Ej.: gimnasio completo, o en casa con mancuernas de 10 kg"
              onChange={(e) => setForm({ ...form, equipment: e.target.value })}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="sexo" className="text-sm font-medium text-muted">
                  Sexo
                </label>
                <select
                  id="sexo"
                  value={form.sex}
                  onChange={(e) => setForm({ ...form, sex: e.target.value as ClientEdit['sex'] })}
                  className="h-12 rounded-xl border border-line bg-surface px-3 text-base focus:border-accent focus:outline-none"
                >
                  <option value="">Sin indicar</option>
                  <option value="female">Mujer</option>
                  <option value="male">Hombre</option>
                </select>
              </div>
              <Field
                label="Fecha de nacimiento"
                type="date"
                value={form.birthDate}
                min="1900-01-01"
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
              />
            </div>
            <p className="-mt-2 text-xs text-faint">Solo se usan para calcular el % de grasa en las mediciones.</p>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tz" className="text-sm font-medium text-muted">
                Zona horaria
              </label>
              <select
                id="tz"
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className="h-12 rounded-xl border border-line bg-surface px-3 text-base focus:border-accent focus:outline-none"
              >
                {tzOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            {message && <Notice tone={message.tone}>{message.text}</Notice>}
            <div>
              <Button type="submit" loading={saving} disabled={!dirty || !form.displayName.trim()}>
                Guardar cambios
              </Button>
            </div>
          </form>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Datos de acceso</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-faint">Email</dt>
              <dd className="break-all">{client.email}</dd>
              <dt className="text-faint">Inicio</dt>
              <dd>{formatDate(client.startDate)}</dd>
            </dl>
          </Card>

          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Acceso</h2>
            {confirming ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-muted">
                  {confirming === 'disabled'
                    ? 'El cliente no podrá entrar en la app hasta que lo reactives. No se borra nada.'
                    : 'La ficha pasará a Archivados y el cliente no podrá entrar. Su historial se conserva.'}
                </p>
                <div className="flex gap-2">
                  <Button variant="danger" onClick={() => changeStatus(confirming)}>
                    {confirming === 'disabled' ? 'Sí, desactivar' : 'Sí, archivar'}
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirming(null)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : client.status === 'active' ? (
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setConfirming('disabled')}>
                  Desactivar acceso
                </Button>
                <Button variant="ghost" onClick={() => setConfirming('archived')}>
                  Archivar ficha
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => changeStatus('active')}>Reactivar acceso</Button>
                {client.status === 'disabled' && (
                  <Button variant="ghost" onClick={() => setConfirming('archived')}>
                    Archivar ficha
                  </Button>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>

      <ClientExercisesPanel clientId={client.id} trainerId={user.uid} clientName={client.displayName.split(' ')[0]} />
      <MeasurementsPanel client={client} trainerId={user.uid} />
      <JumpSection clientId={client.id} trainerId={user.uid} viewerId={user.uid} role="trainer" clientName={client.displayName.split(' ')[0]} />
      <VelocitySection clientId={client.id} trainerId={user.uid} viewerId={user.uid} role="trainer" />
      <SessionsPanel clientId={client.id} trainerId={user.uid} clientName={client.displayName.split(' ')[0]} />
    </div>
  )
}
