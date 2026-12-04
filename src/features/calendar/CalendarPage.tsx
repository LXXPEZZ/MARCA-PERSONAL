import { Link, useParams } from 'react-router-dom'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import type { CalendarSources } from '../../lib/calendar'
import type { ActivityCalendarDoc } from '../../lib/nutrition/types'
import { useAthlete, useTrainer } from '../auth/AuthProvider'
import { useClientDoc } from '../clients/data'
import { useDocLive } from '../nutrition/data'
import { useClientPrograms, useMyPrograms } from '../programs/data'
import { useSessions } from '../workout/data'
import { CalendarView } from './CalendarView'

function Header({ subtitle }: { subtitle: string }) {
  return (
    <header>
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">Calendario</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Tu temporada</h1>
      <p className="mt-2 text-muted">{subtitle}</p>
    </header>
  )
}

/** Calendario propio (cliente o independiente): se puede editar. */
export function CalendarPage() {
  const a = useAthlete()
  return a.mode === 'client' ? <ClientOwnCalendar uid={a.user.uid} /> : <IndependentCalendar uid={a.user.uid} />
}

/** El cliente solo puede leer sus rutinas activas. */
function ClientOwnCalendar({ uid }: { uid: string }) {
  return <OwnCalendar uid={uid} sessions={useSessions(uid)} programs={useMyPrograms(uid)} />
}

/** La persona independiente es su propio entrenador. */
function IndependentCalendar({ uid }: { uid: string }) {
  return <OwnCalendar uid={uid} sessions={useSessions(uid, uid)} programs={useClientPrograms(uid, uid)} />
}

type Load<T> = { data: T; loading: boolean; error: boolean }

function OwnCalendar({ uid, sessions, programs }: { uid: string; sessions: Load<CalendarSources['sessions']>; programs: Load<CalendarSources['programs']> }) {
  const calendar = useDocLive<ActivityCalendarDoc>('activityCalendars', uid)
  const loading = calendar.loading || sessions.loading || programs.loading
  return (
    <div className="flex flex-col gap-6">
      <Header subtitle="Tus entrenos, tu semana tipo, la semana de tu rutina y tus competiciones, en un mismo sitio." />
      {loading ? (
        <div className="grid place-items-center py-16">
          <Spinner />
        </div>
      ) : calendar.error || sessions.error ? (
        <Notice tone="error">No se ha podido cargar tu calendario. Comprueba tu conexión y vuelve a intentarlo.</Notice>
      ) : (
        <CalendarView uid={uid} editable sources={sourcesFrom(calendar.data, sessions.data, programs.data)} />
      )}
    </div>
  )
}

/** Calendario de un cliente, visto por su entrenador (solo lectura). */
export function ClientCalendarPage() {
  const { user } = useTrainer()
  const { clientId = '' } = useParams()
  const client = useClientDoc(clientId)
  const calendar = useDocLive<ActivityCalendarDoc>('activityCalendars', clientId)
  const sessions = useSessions(clientId, user.uid)
  const programs = useClientPrograms(user.uid, clientId)
  const name = client.data?.displayName.split(' ')[0] ?? 'Tu cliente'
  const loading = client.loading || calendar.loading || sessions.loading || programs.loading

  return (
    <div className="flex flex-col gap-6">
      <Link to={`/entrenador/clientes/${clientId}`} className="self-start text-sm font-medium text-accent hover:underline">
        ← Volver a la ficha
      </Link>
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">Calendario</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{client.data?.displayName ?? 'Cliente'}</h1>
        <p className="mt-2 text-muted">Sus entrenos, la semana de su rutina, su semana tipo y sus competiciones. Solo lectura: lo cambia {name}.</p>
      </header>
      {loading ? (
        <div className="grid place-items-center py-16">
          <Spinner />
        </div>
      ) : calendar.error || sessions.error || !client.data ? (
        <Notice tone="error">No se ha podido cargar el calendario. Si el cliente está desactivado, no se puede ver.</Notice>
      ) : (
        <CalendarView uid={clientId} editable={false} who={name} sources={sourcesFrom(calendar.data, sessions.data, programs.data)} />
      )}
    </div>
  )
}

function sourcesFrom(calendar: ActivityCalendarDoc | null, sessions: CalendarSources['sessions'], programs: CalendarSources['programs']): CalendarSources {
  return {
    week: calendar?.week?.length === 7 ? calendar.week : null,
    competitions: calendar?.competitions ?? [],
    sessions,
    programs,
  }
}
