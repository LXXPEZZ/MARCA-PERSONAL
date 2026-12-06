import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { formatDate } from '../../lib/dates'
import { errorMessage } from '../../lib/errors'
import type { ClientStatus } from '../../lib/types'
import { useTrainer } from '../auth/AuthProvider'
import { ClientExercisesPanel } from '../exercises/ClientExercisesPanel'
import { ClientProgramsCard } from '../programs/ClientProgramsCard'
import { ClientNutritionCard } from '../nutrition/ClientNutritionCard'
import { SessionsPanel } from '../workout/SessionsPanel'
import { MeasurementsPanel } from '../measurements/MeasurementsPanel'
import { clientToEdit, levelLabel, saveClient, setClientStatus, useClientDoc, useClientIntake, type ClientEdit } from './data'
import { emptyIntake, intakeToFields, withIntake } from '../../lib/intake'
import { IntakeView } from '../client/IntakeView'
import { ClientPrivateNotes, LatestBody } from './ClientSideCards'
import { ageAt } from '../../lib/bodycomp'
import { todayISO } from '../../lib/measurements'
import { StatusPill } from './StatusPill'

const TIMEZONES = ['Europe/Madrid', 'Atlantic/Canary', 'Europe/Lisbon', 'Europe/London', 'America/Mexico_City', 'America/Bogota', 'America/Argentina/Buenos_Aires']

export function ClientDetailPage() {
  const { clientId = '' } = useParams()
  const { user } = useTrainer()
  const { data: client, loading, error } = useClientDoc(clientId)
  const intake = useClientIntake(clientId)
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
  const birthDate = intake.data?.birthDate || client.birthDate
  const level = intake.data?.level || client.level
  const savedAge = birthDate ? ageAt(birthDate, todayISO()) : null
  // Datos que el entrenador apuntó antes de que el cliente rellenara su ficha (se le ofrecen al cliente para revisarlos).
  const legacy = emptyIntake(client, client.displayName)
  const hasLegacy = [legacy.birthDate, legacy.sex, legacy.phone, legacy.sport, legacy.level, legacy.goals, legacy.availability, legacy.pastInjuries, legacy.equipment].some(Boolean)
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
          {[savedAge != null ? `${savedAge} años` : null, level ? levelLabel[level] : null, `Cliente desde ${formatDate(client.startDate)}`]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-bold">Ficha del cliente</h2>
              <p className="mt-1 text-xs text-faint">La rellena {client.displayName.split(' ')[0]}. Tú la consultas, pero no la cambias: tus notas van en «Observaciones del entrenador».</p>
            </div>
            {intake.loading ? (
              <Spinner label="Cargando ficha…" />
            ) : intake.data ? (
              <IntakeView data={intakeToFields(intake.data)} doc={intake.data} />
            ) : (
              <>
                <Notice tone="info">Todavía no ha completado su ficha. Se le pedirá la próxima vez que entre en la app.</Notice>
                {hasLegacy && (
                  <>
                    <p className="text-sm text-muted">Datos que apuntaste antes (se le mostrarán rellenados para que los revise):</p>
                    <IntakeView data={legacy} />
                  </>
                )}
              </>
            )}
          </Card>

          <Card>
            <form onSubmit={onSave} className="flex flex-col gap-4">
              <h2 className="text-lg font-bold">Gestión</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombre que ves en la app" value={form.displayName} maxLength={80} onChange={(e) => set('displayName', e.target.value)} />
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
              </div>
              {message && <Notice tone={message.tone}>{message.text}</Notice>}
              <div>
                <Button type="submit" loading={saving} disabled={!dirty || !form.displayName.trim()}>
                  Guardar cambios
                </Button>
              </div>
            </form>
          </Card>
        </div>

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
      <MeasurementsPanel client={withIntake(client.id, client, intake.data)} trainerId={user.uid} />
      <Link
        to={`/entrenador/clientes/${client.id}/mensajes`}
        className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-card p-5 transition-colors hover:border-accent/60"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          <Icon name="chat" size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Mensajes y check-in</span>
          <span className="block text-sm text-muted">Conversación con tu cliente y su resumen de cada semana, con tu respuesta.</span>
        </span>
        <Icon name="back" size={18} className="rotate-180 text-faint" />
      </Link>
      <Link
        to={`/entrenador/progreso?cliente=${client.id}`}
        className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-card p-5 transition-colors hover:border-accent/60"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          <Icon name="chart" size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Progreso</span>
          <span className="block text-sm text-muted">Evolución física, actividad, rendimiento, comparativas y objetivos.</span>
        </span>
        <Icon name="back" size={18} className="rotate-180 text-faint" />
      </Link>
      <Link
        to={`/entrenador/progreso?cliente=${client.id}&vista=informe&periodo=30d`}
        className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-card p-5 transition-colors hover:border-accent/60"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          <Icon name="clipboard" size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Informe</span>
          <span className="block text-sm text-muted">Resumen del mes (o del periodo que elijas) en PDF, y sus datos en Excel.</span>
        </span>
        <Icon name="back" size={18} className="rotate-180 text-faint" />
      </Link>
      <Link
        to={`/entrenador/clientes/${client.id}/calendario`}
        className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-card p-5 transition-colors hover:border-accent/60"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          <Icon name="calendar" size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Calendario</span>
          <span className="block text-sm text-muted">Entrenos hechos, semana de la rutina, su semana tipo y sus competiciones.</span>
        </span>
        <Icon name="back" size={18} className="rotate-180 text-faint" />
      </Link>
      <Link
        to={`/entrenador/rendimiento?cliente=${client.id}`}
        className="theme-performance flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-card p-5 transition-colors hover:border-accent/60"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          <Icon name="activity" size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Rendimiento</span>
          <span className="block text-sm text-muted">Fuerza, potencia, velocidad, agilidad, resistencia y movilidad, con saltos y velocidad medidos con cámara.</span>
        </span>
        <Icon name="back" size={18} className="rotate-180 text-faint" />
      </Link>
      <ClientNutritionCard clientId={client.id} trainerId={user.uid} client={client} intake={intake.data} />
      <SessionsPanel clientId={client.id} trainerId={user.uid} clientName={client.displayName.split(' ')[0]} />
    </div>
  )
}
