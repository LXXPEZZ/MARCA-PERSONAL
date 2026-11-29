import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { daysUntil, formatDate } from '../../lib/dates'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { inviteLink, revokeInvite } from '../../lib/invites'
import type { ClientLevel, ClientStatus } from '../../lib/types'
import { useTrainer } from '../auth/AuthProvider'
import { initials } from '../../lib/text'
import { levelLabel, usePendingInvites, useTrainerClients } from './data'
import { InviteForm } from './InviteForm'
import { ShareInvite } from './ShareInvite'
import { StatusPill } from './StatusPill'

const filters: { value: ClientStatus; label: string }[] = [
  { value: 'active', label: 'Activos' },
  { value: 'disabled', label: 'Desactivados' },
  { value: 'archived', label: 'Archivados' },
]

export function ClientsPage() {
  const { user } = useTrainer()
  const [params, setParams] = useSearchParams()
  const inviting = params.get('invitar') === '1'
  const [filter, setFilter] = useState<ClientStatus>('active')
  const clients = useTrainerClients(user.uid)
  const invites = usePendingInvites(user.uid)
  const [revokeError, setRevokeError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [level, setLevel] = useState<ClientLevel | 'all'>('all')
  const needle = normalizeText(search)
  const visible = clients.data.filter(
    (c) =>
      c.status === filter &&
      (level === 'all' || (c.level ?? '') === level) &&
      (!needle || normalizeText(`${c.displayName} ${c.email}`).includes(needle)),
  )
  const counts = Object.fromEntries(filters.map((f) => [f.value, clients.data.filter((c) => c.status === f.value).length]))

  function setInviting(open: boolean) {
    setParams(open ? { invitar: '1' } : {}, { replace: true })
  }

  async function onRevoke(code: string) {
    setRevokeError(null)
    try {
      await revokeInvite(db, code)
    } catch (err) {
      setRevokeError(errorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Clientes</h1>
          <p className="mt-1 text-muted">Invita, consulta y gestiona el acceso de tus clientes.</p>
        </div>
        {!inviting && (
          <Button onClick={() => setInviting(true)}>
            <Icon name="plus" size={18} />
            Invitar cliente
          </Button>
        )}
      </header>

      {inviting && <InviteForm trainerId={user.uid} onClose={() => setInviting(false)} />}

      {invites.data.length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="pendientes">
          <h2 id="pendientes" className="text-sm font-semibold uppercase tracking-[0.12em] text-faint">
            Invitaciones pendientes · {invites.data.length}
          </h2>
          {revokeError && <Notice tone="error">{revokeError}</Notice>}
          <div className="grid gap-3 md:grid-cols-2">
            {invites.data.map((inv) => {
              const days = daysUntil(inv.expiresAt)
              return (
                <Card key={inv.id} className="flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{inv.displayName}</p>
                      <p className="truncate text-sm text-muted">{inv.email}</p>
                    </div>
                    <span className={`shrink-0 text-xs ${days <= 1 ? 'text-warning' : 'text-faint'}`}>
                      {days <= 0 ? 'Caducada' : days === 1 ? 'Caduca mañana' : `Caduca en ${days} días`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <ShareInvite link={inviteLink(inv.id)} name={inv.displayName} compact />
                    <button onClick={() => onRevoke(inv.id)} className="h-10 rounded-xl px-3 text-sm text-muted hover:bg-raised hover:text-danger">
                      Anular
                    </button>
                  </div>
                </Card>
              )
            })}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-4" aria-label="Lista de clientes">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Buscar cliente</span>
            <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre o email"
              className="h-11 w-full rounded-xl border border-line bg-surface pl-10 pr-4 text-base placeholder:text-faint focus:border-accent focus:outline-none"
            />
          </label>
          <label className="sm:w-48">
            <span className="sr-only">Filtrar por nivel</span>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as ClientLevel | 'all')}
              className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-base focus:border-accent focus:outline-none"
            >
              <option value="all">Todos los niveles</option>
              {(Object.keys(levelLabel) as ClientLevel[]).filter(Boolean).map((k) => (
                <option key={k} value={k}>
                  {levelLabel[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div role="tablist" className="flex gap-2 overflow-x-auto">
          {filters.map((f) => (
            <button
              key={f.value}
              role="tab"
              aria-selected={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium transition-colors ${filter === f.value ? 'bg-fg text-bg' : 'bg-raised text-muted hover:text-fg'}`}
            >
              {f.label} <span className="tabular opacity-70">{counts[f.value] ?? 0}</span>
            </button>
          ))}
        </div>

        {clients.loading ? (
          <div className="py-10 text-accent">
            <Spinner label="Cargando clientes…" />
          </div>
        ) : clients.error ? (
          <Notice tone="error">No se han podido cargar los clientes. Comprueba tu conexión y recarga la página.</Notice>
        ) : visible.length === 0 ? (
          needle || level !== 'all' ? (
            <p className="py-6 text-sm text-faint">Ningún cliente coincide con la búsqueda.</p>
          ) : filter === 'active' ? (
            <EmptyState
              title="Todavía no tienes clientes activos"
              action={!inviting && <Button onClick={() => setInviting(true)}>Invitar a tu primer cliente</Button>}
            >
              Cuando un cliente acepte su invitación aparecerá aquí.
            </EmptyState>
          ) : (
            <p className="py-6 text-sm text-faint">No hay clientes en esta lista.</p>
          )
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-card">
            {visible.map((c) => (
              <li key={c.id}>
                <Link to={`/entrenador/clientes/${c.id}`} className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-raised">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent">
                    {initials(c.displayName)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{c.displayName}</span>
                    <span className="block truncate text-sm text-faint">
                      {[c.level ? levelLabel[c.level] : null, `Desde ${formatDate(c.startDate)}`].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <StatusPill status={c.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/** Minúsculas y sin tildes, para que «garcia» encuentre «García». */
function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}
