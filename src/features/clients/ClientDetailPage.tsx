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
import { ClientProgramsCard } from '../programs/ClientProgramsCard'
import { SessionsPanel } from '../workout/SessionsPanel'
import { MeasurementsPanel } from '../measurements/MeasurementsPanel'
import { JumpSection } from '../jump/JumpSection'
import { VelocitySection } from '../jump/VelocitySection'
import { clientToEdit, levelLabel, saveClient, setClientStatus, useClientDoc, type ClientEdit } from './data'
import { ClientPrivateNotes, LatestBody } from './ClientSideCards'
import { ageAt } from '../../lib/bodycomp'
import { todayISO } from '../../lib/measurements'
import type { ClientLevel } from '../../lib/types'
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
    if (client && !form) setForm(clientToEdit(client))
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

  const original = clientToEdit(client)
  const dirty = (Object.keys(form) as (keyof ClientEdit)[]).some((k) => form[k] !== original[k])
  const age = form.birthDate ? ageAt(form.birthDate, todayISO()) : null
  const savedAge = client.birthDate ? ageAt(client.birthDate, todayISO()) : null
  const set = <K extends keyof ClientEdit>(key: K, value: ClientEdit[K]) => setForm({ ...form, [key]: value })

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
        <p className="w-full text-sm text-muted">
          {[savedAge != null ? `${savedAge} años` : null, client.level ? levelLabel[client.level] : null, `Cliente desde ${formatDate(client.startDate)}`]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <form onSubmit={onSave} className="flex flex-col gap-4">
            <h2 className="text-lg font-bold">Ficha</h2>
            <FormGroup title="Datos personales">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombre y apellidos" value={form.displayName} maxLength={80} onChange={(e) => set('displayName', e.target.value)} />
                <Field label="Teléfono (opcional)" type="tel" inputMode="tel" value={form.phone} maxLength={30} onChange={(e) => set('phone', e.target.value.replace(/[^0-9+() .-]/g, ''))} />
                <Select label="Sexo" value={form.sex} onChange={(v) => set('sex', v as ClientEdit['sex'])} options={[['', 'Sin indicar'], ['female', 'Mujer'], ['male', 'Hombre']]} />
                <Field
                  label="Fecha de nacimiento"
                  type="date"
                  value={form.birthDate}
                  min="1900-01-01"
                  max={todayISO()}
                  hint={age != null ? `${age} años` : 'La edad se calcula sola.'}
                  onChange={(e) => set('birthDate', e.target.value)}
                />
              </div>
            </FormGroup>
            <FormGroup title="Entrenamiento">
              <Select
                label="Nivel de entrenamiento"
                value={form.level}
                onChange={(v) => set('level', v as ClientLevel)}
                options={(Object.keys(levelLabel) as ClientLevel[]).map((k) => [k, levelLabel[k]])}
              />
              <TextArea label="Objetivos" value={form.goals} maxLength={2000} placeholder="Ej.: ganar fuerza en básicos, preparar una carrera de 10 km…" onChange={(e) => set('goals', e.target.value)} />
              <TextArea label="Disponibilidad" value={form.availability} maxLength={1000} placeholder="Ej.: lunes, miércoles y viernes por la tarde, 1 hora" onChange={(e) => set('availability', e.target.value)} />
              <TextArea label="Material disponible" value={form.equipment} maxLength={1000} placeholder="Ej.: gimnasio completo, o en casa con mancuernas de 10 kg" onChange={(e) => set('equipment', e.target.value)} />
              <TextArea label="Historial deportivo" value={form.sportsHistory} maxLength={2000} placeholder="Ej.: fútbol 10 años, 2 años de gimnasio" onChange={(e) => set('sportsHistory', e.target.value)} />
            </FormGroup>
            <FormGroup title="Salud">
              <TextArea
                label="Lesiones y antecedentes relevantes"
                value={form.injuries}
                maxLength={2000}
                hint="Apunta solo lo necesario para entrenar con seguridad. El cliente puede ver este campo."
                onChange={(e) => set('injuries', e.target.value)}
              />
            </FormGroup>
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

          <LatestBody clientId={client.id} trainerId={user.uid} />
          <ClientPrivateNotes clientId={client.id} trainerId={user.uid} />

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

      <ClientProgramsCard trainerId={user.uid} clientId={client.id} clientName={client.displayName.split(' ')[0]} />
      <ClientExercisesPanel clientId={client.id} trainerId={user.uid} clientName={client.displayName.split(' ')[0]} />
      <MeasurementsPanel client={client} trainerId={user.uid} />
      <JumpSection clientId={client.id} trainerId={user.uid} viewerId={user.uid} role="trainer" clientName={client.displayName.split(' ')[0]} />
      <VelocitySection clientId={client.id} trainerId={user.uid} viewerId={user.uid} role="trainer" />
      <SessionsPanel clientId={client.id} trainerId={user.uid} clientName={client.displayName.split(' ')[0]} />
    </div>
  )
}

function FormGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 border-t border-line pt-4">
      <legend className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">{title}</legend>
      {children}
    </fieldset>
  )
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  const id = label.toLowerCase().replace(/[^a-z]+/g, '-')
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 rounded-xl border border-line bg-surface px-3 text-base focus:border-accent focus:outline-none"
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  )
}
