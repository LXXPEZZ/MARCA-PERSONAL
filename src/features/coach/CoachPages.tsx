import { useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { previousWeek, unreadCount, weekStart } from '../../lib/coach'
import type { ClientDoc, WithId } from '../../lib/types'
import { useClient, useTrainer } from '../auth/AuthProvider'
import { useClientDoc } from '../clients/data'
import { Segmented } from '../progress/ui'
import { ChatPanel } from './ChatPanel'
import { CheckinPanel } from './CheckinPanel'
import { useCheckins, useMessages, useMyReads, useReadAt, useTrainerCheckins, useTrainerMessages } from './data'

type View = 'mensajes' | 'checkin'

function useView(): [View, (v: View) => void] {
  const [params, setParams] = useSearchParams()
  const view: View = params.get('vista') === 'checkin' ? 'checkin' : 'mensajes'
  return [view, (v) => setParams(v === 'mensajes' ? {} : { vista: v }, { replace: true })]
}

const badge = (label: string, n: number) => (n > 0 ? `${label} (${n})` : label)

/** Pantalla del cliente: mensajes con su entrenador y check-in semanal. */
export function CoachPage() {
  const { user, client } = useClient()
  const trainerId = client?.trainerId ?? ''
  const [view, setView] = useView()
  const active = client?.status === 'active'
  const messages = useMessages(user.uid, trainerId)
  const readAt = useReadAt(user.uid, user.uid)
  const unread = unreadCount(messages.data, user.uid, readAt?.readAt)
  const checkins = useCheckins(user.uid, trainerId)
  const pending = !checkins.loading && !checkins.data.some((c) => c.week === weekStart())

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">Tu entrenador</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Mensajes y check-in</h1>
        <p className="mt-2 text-muted">Escribe a tu entrenador y cuéntale cada semana cómo te ha ido.</p>
      </header>
      {!trainerId ? (
        <Notice tone="error">No se ha encontrado a tu entrenador. Vuelve a intentarlo más tarde.</Notice>
      ) : (
        <>
          <Segmented
            label="Sección"
            value={view}
            onChange={setView}
            options={[
              { key: 'mensajes', label: badge('Mensajes', view === 'mensajes' ? 0 : unread) },
              { key: 'checkin', label: pending && active ? 'Check-in · pendiente' : 'Check-in' },
            ]}
          />
          {view === 'mensajes' ? (
            <ChatPanel clientId={user.uid} trainerId={trainerId} me={user.uid} otherName="tu entrenador" canWrite={active} closedNote="Tu acceso está en pausa: puedes leer los mensajes, pero no enviar nuevos." />
          ) : (
            <CheckinPanel clientId={user.uid} trainerId={trainerId} role="client" otherName="tu entrenador" canWrite={active} />
          )}
          <p className="text-xs text-faint">Los mensajes y check-ins solo los veis tú y tu entrenador. No sustituyen a una consulta médica: si tienes dolor o una lesión, consulta a un profesional sanitario.</p>
        </>
      )}
    </div>
  )
}

/** Pantalla del entrenador para un cliente: mensajes y sus check-ins con respuesta. */
export function ClientCoachPage() {
  const { user } = useTrainer()
  const { clientId = '' } = useParams()
  const client = useClientDoc(clientId)
  const [view, setView] = useView()
  const name = client.data?.displayName.split(' ')[0] ?? 'tu cliente'
  const active = client.data?.status === 'active'
  const checkins = useCheckins(clientId, user.uid)
  const unanswered = checkins.data.filter((c) => !c.repliedAt).length

  return (
    <div className="flex flex-col gap-6">
      <Link to={`/entrenador/clientes/${clientId}`} className="self-start text-sm font-medium text-accent hover:underline">
        ← Volver a la ficha
      </Link>
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">Mensajes y check-in</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{client.data?.displayName ?? 'Cliente'}</h1>
      </header>
      {client.loading ? (
        <div className="grid place-items-center py-16">
          <Spinner />
        </div>
      ) : !client.data ? (
        <Notice tone="error">No se ha encontrado a este cliente.</Notice>
      ) : (
        <>
          <Segmented
            label="Sección"
            value={view}
            onChange={setView}
            options={[
              { key: 'mensajes', label: 'Mensajes' },
              { key: 'checkin', label: unanswered ? `Check-ins (${unanswered} sin responder)` : 'Check-ins' },
            ]}
          />
          {view === 'mensajes' ? (
            <ChatPanel clientId={clientId} trainerId={user.uid} me={user.uid} otherName={name} canWrite={active} closedNote={`${name} tiene el acceso en pausa: puedes leer la conversación, pero no enviar mensajes nuevos.`} />
          ) : (
            <CheckinPanel clientId={clientId} trainerId={user.uid} role="trainer" otherName={name} canWrite={active} />
          )}
        </>
      )}
    </div>
  )
}

/** Tarjeta de «Hoy» del cliente: mensajes sin leer y si falta el check-in de la semana. */
export function CoachCard({ uid, trainerId, active }: { uid: string; trainerId: string; active: boolean }) {
  const messages = useMessages(uid, trainerId)
  const readAt = useReadAt(uid, uid)
  const checkins = useCheckins(uid, trainerId)
  if (!trainerId || messages.loading || checkins.loading || readAt === undefined) return null
  const unread = unreadCount(messages.data, uid, readAt?.readAt)
  const week = weekStart()
  const done = checkins.data.some((c) => c.week === week)
  const recent = [week, previousWeek(week)]
  const newReply = checkins.data.find((c) => c.reply && recent.includes(c.week))
  const lines = [
    unread > 0 ? `${unread} ${unread === 1 ? 'mensaje nuevo' : 'mensajes nuevos'}` : '',
    newReply ? 'Tu entrenador ha respondido a tu check-in' : '',
    active && !done ? 'Falta tu check-in de esta semana' : '',
  ].filter(Boolean)
  const hot = lines.length > 0
  return (
    <Link
      to={`/cliente/entrenador${active && !done && unread === 0 ? '?vista=checkin' : ''}`}
      className={`flex items-center gap-4 rounded-[var(--radius-card)] border p-5 transition-colors hover:border-accent/60 ${hot ? 'border-accent/50 bg-gradient-to-br from-accent/15 via-card to-card' : 'border-line bg-card'}`}
    >
      <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
        <Icon name="chat" size={22} />
        {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">Tu entrenador</span>
        <span className="block text-sm text-muted">{hot ? lines.join(' · ') : 'Mensajes y check-in semanal. Todo al día.'}</span>
      </span>
      <Icon name="back" size={18} className="rotate-180 text-faint" />
    </Link>
  )
}

/** Panel del entrenador: quién le ha escrito y qué check-ins faltan por responder. */
export function InboxCard({ trainerId, clients }: { trainerId: string; clients: WithId<ClientDoc>[] }) {
  const messages = useTrainerMessages(trainerId)
  const reads = useMyReads(trainerId)
  const checkins = useTrainerCheckins(trainerId)
  const rows = useMemo(() => {
    const readMap = new Map(reads.data.map((r) => [r.clientId, r.readAt]))
    const since = previousWeek(weekStart())
    return clients
      .filter((c) => c.status === 'active')
      .map((c) => {
        const unread = unreadCount(
          messages.data.filter((m) => m.clientId === c.id),
          trainerId,
          readMap.get(c.id),
        )
        const pending = checkins.data.filter((k) => k.clientId === c.id && !k.repliedAt && k.week >= since).length
        return { c, unread, pending }
      })
      .filter((r) => r.unread || r.pending)
      .sort((a, b) => b.unread + b.pending - (a.unread + a.pending))
  }, [clients, messages.data, reads.data, checkins.data, trainerId])

  const loading = messages.loading || reads.loading || checkins.loading
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Icon name="chat" size={18} className="text-accent" /> Mensajes y check-ins
      </h2>
      {loading ? (
        <p className="text-sm text-faint">Cargando…</p>
      ) : messages.error || checkins.error ? (
        <p className="text-sm text-faint">No se han podido cargar los mensajes.</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">Todo respondido. Los mensajes y check-ins de tus clientes aparecerán aquí.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {rows.slice(0, 8).map(({ c, unread, pending }) => (
            <li key={c.id}>
              <Link to={`/entrenador/clientes/${c.id}/mensajes${unread ? '' : '?vista=checkin'}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-accent">
                <span className="min-w-0 truncate font-medium">{c.displayName}</span>
                <span className="flex shrink-0 gap-2 text-xs">
                  {unread > 0 && <span className="rounded-full bg-accent px-2 py-0.5 font-semibold text-white">{unread} {unread === 1 ? 'mensaje' : 'mensajes'}</span>}
                  {pending > 0 && <span className="rounded-full bg-accent-soft px-2 py-0.5 font-semibold text-accent">Check-in sin responder</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
