import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card, Eyebrow } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { DASHBOARD_WINDOW_DAYS, computeDashboard, type Attention } from '../../lib/dashboard'
import { greeting, todayLabel } from '../../lib/dates'
import { sessionSummary } from '../../lib/sessions'
import { initials } from '../../lib/text'
import { useTrainer } from '../auth/AuthProvider'
import { ExportCard } from '../backup/ExportCard'
import { usePendingInvites, useTrainerClients } from '../clients/data'
import { usePrograms } from '../programs/data'
import { useRecentTrainerSessions } from '../workout/data'
import { WellnessSummary } from '../workout/Wellness'

const dayFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'short' })
const dateFmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
const whenFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

function Stat({ label, value, loading, hint }: { label: string; value: number | string; loading: boolean; hint?: string }) {
  return (
    <Card className="flex flex-col gap-1.5 p-4 sm:p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="font-display text-3xl font-extrabold tabular-nums sm:text-4xl">{loading ? '–' : value}</p>
      {hint && <p className="text-xs text-faint">{hint}</p>}
    </Card>
  )
}

/** Barras de una sola serie: el título dice qué es, así que no lleva leyenda. Valor encima de cada barra con datos. */
function BarChart({ title, data, label }: { title: string; data: { key: string; label: string; full: string; count: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.count))
  const H = 120
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="text-sm font-medium text-muted">{title}</figcaption>
      <div className="grid items-end gap-[2px]" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`, height: H + 22 }} aria-hidden="true">
        {data.map((d) => {
          const h = d.count ? Math.max(6, (d.count / max) * H) : 2
          return (
            <div key={d.key} className="group flex flex-col items-center justify-end gap-1" title={`${d.full}: ${d.count} ${label}`}>
              <span className="text-xs tabular-nums text-muted">{d.count || ''}</span>
              <div
                className={`w-full max-w-10 rounded-t-[4px] transition-colors ${d.count ? 'bg-accent group-hover:bg-accent-strong' : 'bg-line'}`}
                style={{ height: h }}
              />
            </div>
          )
        })}
      </div>
      <div className="grid gap-[2px] text-center text-[11px] text-faint" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {data.map((d) => (
          <span key={d.key} className="truncate first-letter:uppercase">
            {d.label}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.full}</th>
              <td>
                {d.count} {label}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

const reasonIcon: Record<Attention['reason'], 'history' | 'user' | 'clipboard'> = { inactive: 'history', wellness: 'user', noProgram: 'clipboard' }

function AttentionList({ items }: { items: Attention[] }) {
  if (!items.length) {
    return <p className="py-2 text-sm text-muted">Todo en orden: tus clientes activos entrenan con normalidad y tienen rutina.</p>
  }
  return (
    <ul className="flex flex-col">
      {items.slice(0, 8).map((a) => (
        <li key={`${a.client.id}-${a.reason}`}>
          <Link
            to={a.reason === 'noProgram' ? `/entrenador/rutinas/nueva?cliente=${a.client.id}` : `/entrenador/clientes/${a.client.id}`}
            className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-raised"
          >
            <span
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${a.reason === 'noProgram' ? 'bg-raised text-muted' : 'bg-warning/15 text-warning'}`}
            >
              <Icon name={reasonIcon[a.reason]} size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{a.client.displayName}</span>
              <span className="block truncate text-sm text-muted">{a.text}</span>
            </span>
            <span className="shrink-0 text-xs text-faint">{a.reason === 'noProgram' ? 'Crear rutina' : 'Ver ficha'}</span>
          </Link>
        </li>
      ))}
      {items.length > 8 && <li className="px-2 pt-2 text-xs text-faint">Y {items.length - 8} avisos más.</li>}
    </ul>
  )
}

export function TrainerHome() {
  const { user, profile } = useTrainer()
  const clients = useTrainerClients(user.uid)
  const invites = usePendingInvites(user.uid)
  const sessions = useRecentTrainerSessions(user.uid, DASHBOARD_WINDOW_DAYS)
  const programs = usePrograms(user.uid)
  const firstName = profile.displayName.split(' ')[0]
  const loading = clients.loading || sessions.loading || programs.loading
  const d = computeDashboard(clients.data, sessions.data, programs.data)
  const diff = d.sessionsThisWeek - d.sessionsLastWeek
  const hasClients = !clients.loading && clients.data.length > 0

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-sm text-faint">{todayLabel()}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {greeting()}, {firstName}
        </h1>
      </header>

      {sessions.error && <Notice tone="error">No se ha podido cargar la actividad reciente. Revisa tu conexión.</Notice>}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Resumen">
        <Stat label="Clientes activos" value={d.activeClients} loading={clients.loading} hint={invites.data.length ? `${invites.data.length} invitaciones pendientes` : undefined} />
        <Stat
          label="Entrenos esta semana"
          value={d.sessionsThisWeek}
          loading={loading}
          hint={loading ? undefined : diff === 0 ? 'Igual que la semana pasada' : `${diff > 0 ? '+' : ''}${diff} respecto a la semana pasada`}
        />
        <Stat label="Han entrenado esta semana" value={`${d.activeThisWeek}/${d.activeClients}`} loading={loading} hint="Clientes activos" />
        <Stat label="Rutinas activas" value={d.activePrograms} loading={programs.loading} />
      </section>

      {!clients.loading && clients.data.length === 0 && (
        <Card className="flex flex-col gap-4 border-accent/30 bg-accent-soft sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Eyebrow>Primer paso</Eyebrow>
            <h2 className="mt-2 text-xl font-bold">Invita a tu primer cliente</h2>
            <p className="mt-1 text-sm text-muted">Le enviarás un enlace por WhatsApp para que cree su cuenta en un minuto.</p>
          </div>
          <Link to="/entrenador/clientes?invitar=1">
            <Button>
              <Icon name="plus" size={18} />
              Invitar cliente
            </Button>
          </Link>
        </Card>
      )}

      {hasClients && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Necesitan atención</h2>
            {loading ? <p className="text-sm text-faint">Cargando…</p> : <AttentionList items={d.attention} />}
          </Card>

          <Card className="flex flex-col gap-6">
            <h2 className="text-lg font-bold">Actividad</h2>
            <BarChart
              title="Entrenamientos terminados, últimos 7 días"
              label="entrenamientos"
              data={d.daily.map((x) => ({ key: x.date.toISOString(), label: dayFmt.format(x.date).replace('.', ''), full: dateFmt.format(x.date), count: x.count }))}
            />
            <BarChart
              title="Por semana, últimas 4"
              label="entrenamientos"
              data={d.weekly.map((x, i) => ({
                key: x.start.toISOString(),
                label: i === 3 ? 'Esta' : `${dateFmt.format(x.start)}`,
                full: `Semana del ${dateFmt.format(x.start)}`,
                count: x.count,
              }))}
            />
          </Card>
        </div>
      )}

      {d.inProgress.length > 0 && (
        <Card className="flex flex-col gap-3 border-accent/40">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <span className="h-2 w-2 animate-pulse rounded-full bg-success" aria-hidden="true" /> Entrenando ahora
          </h2>
          <ul className="flex flex-col gap-2">
            {d.inProgress.map(({ client, session }) => {
              const s = sessionSummary(session)
              return (
                <li key={session.id} className="text-sm">
                  <span className="font-medium">{client.displayName}</span>
                  <span className="text-muted">
                    {' '}
                    · {session.title || 'Entrenamiento'} · {s.doneSets}/{s.totalSets} series
                  </span>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {hasClients && (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">Últimos entrenamientos</h2>
          {d.recent.length === 0 ? (
            <p className="text-sm text-muted">Todavía no hay entrenamientos en las últimas {DASHBOARD_WINDOW_DAYS / 7} semanas.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {d.recent.map(({ client, session }) => {
                const s = sessionSummary(session)
                const notes =
                  (session.notes ? 1 : 0) + session.exercises.reduce((n, e) => n + (e.notes ? 1 : 0) + e.sets.filter((x) => x.notes).length, 0)
                return (
                  <li key={session.id}>
                    <Link to={`/entrenador/clientes/${session.clientId}`} className="flex items-start gap-3 py-3 transition-colors hover:text-fg">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-raised text-xs font-bold text-muted">
                        {initials(client?.displayName ?? '?')}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <span className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-medium">{client?.displayName ?? 'Cliente'}</span>
                          <span className="text-xs text-faint first-letter:uppercase">{session.startedAt ? whenFmt.format(session.startedAt.toDate()) : ''}</span>
                        </span>
                        <span className="truncate text-sm text-muted">
                          {session.title || 'Entrenamiento'} · {s.doneSets}/{s.totalSets} series
                          {s.volume > 0 && ` · ${s.volume.toLocaleString('es-ES')} kg`}
                          {notes > 0 && ` · ${notes} ${notes === 1 ? 'observación' : 'observaciones'}`}
                        </span>
                        <WellnessSummary value={session.wellness} />
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      )}

      <ExportCard scope="trainer" uid={user.uid} />
    </div>
  )
}
