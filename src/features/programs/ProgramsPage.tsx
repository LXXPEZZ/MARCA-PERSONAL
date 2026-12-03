import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { formatDate } from '../../lib/dates'
import { PROGRAM_STATUS, countExercises, type ProgramDoc, type ProgramStatus } from '../../lib/programs'
import type { WithId } from '../../lib/types'
import { useCoach } from '../auth/AuthProvider'
import { useTrainerClients } from '../clients/data'
import { SheetsPanel } from '../sheets/SheetsPanel'
import { usePrograms } from './data'
import { ProgramEditPage } from './ProgramEditPage'

const statusTone: Record<ProgramStatus, string> = {
  draft: 'bg-raised text-muted',
  active: 'bg-success/15 text-success',
  archived: 'bg-raised text-faint',
}

export function ProgramStatusPill({ status }: { status: ProgramStatus }) {
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${statusTone[status]}`}>{PROGRAM_STATUS[status]}</span>
}

export function programStats(p: ProgramDoc): string {
  const days = p.weeks[0]?.days.length ?? 0
  const exercises = p.weeks.reduce((n, w) => n + w.days.reduce((m, d) => m + countExercises(d), 0), 0)
  return [
    `${p.weeks.length} ${p.weeks.length === 1 ? 'semana' : 'semanas'}`,
    `${days} ${days === 1 ? 'día' : 'días'}/semana`,
    `${exercises} ejercicios`,
  ].join(' · ')
}

export function ProgramRow({ program, subtitle, base = '/entrenador' }: { program: WithId<ProgramDoc>; subtitle?: string; base?: string }) {
  return (
    <Link
      to={`${base}/rutinas/${program.id}`}
      className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-card p-4 transition-colors hover:border-faint"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
        <Icon name="clipboard" size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{program.name}</span>
        <span className="block truncate text-sm text-muted">{subtitle ?? programStats(program)}</span>
      </span>
      <ProgramStatusPill status={program.status} />
    </Link>
  )
}

/** Lista de rutinas asignadas y plantillas del entrenador. */
export function ProgramsPage() {
  const { user, profile, base, mode } = useCoach()
  const self = mode === 'independent'
  const navigate = useNavigate()
  const programs = usePrograms(user.uid)
  const clients = useTrainerClients(user.uid)
  const [tab, setTab] = useState<'clients' | 'templates'>('clients')
  const nameOf = new Map(clients.data.map((c) => [c.id, c.displayName]))
  const templates = programs.data.filter((p) => !p.clientId)
  const assigned = programs.data.filter((p) => p.clientId)
  const list = tab === 'templates' ? templates : assigned

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Rutinas</h1>
          <p className="mt-1 text-muted">
            {self ? 'Semanas, días y bloques. Crea tus rutinas y entrena con ellas desde «Hoy».' : 'Semanas, días y bloques. Crea plantillas y asígnalas a tus clientes.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => navigate(`${base}/ejercicios`)}>
            <Icon name="dumbbell" size={18} /> {self ? 'Mis ejercicios' : 'Biblioteca de ejercicios'}
          </Button>
          <Button onClick={() => navigate(`${base}/rutinas/nueva`)}>
            <Icon name="plus" size={18} /> Nueva rutina
          </Button>
        </div>
      </header>

      <SheetsPanel uid={user.uid} role={mode} displayName={profile.displayName} email={profile.email || user.email || ''} />

      <div className="flex gap-2" role="tablist" aria-label="Tipo de rutina">
        {(
          [
            ['clients', `${self ? 'Mis rutinas' : 'De clientes'} (${assigned.length})`],
            ['templates', `Plantillas (${templates.length})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`h-10 rounded-full px-4 text-sm font-medium transition-colors ${tab === k ? 'bg-fg text-bg' : 'bg-raised text-muted hover:text-fg'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {programs.loading ? (
        <div className="py-6 text-accent">
          <Spinner label="Cargando rutinas…" />
        </div>
      ) : programs.error ? (
        <Notice tone="error">No se han podido cargar las rutinas. Revisa tu conexión.</Notice>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            title={tab === 'templates' ? 'Aún no tienes plantillas' : self ? 'Aún no tienes rutinas' : 'Ningún cliente tiene rutina todavía'}
            action={
              <Button onClick={() => navigate(`${base}/rutinas/nueva`)}>
                <Icon name="plus" size={18} /> Crear rutina
              </Button>
            }
          >
            {tab === 'templates'
              ? self
                ? 'Una plantilla es una rutina de reserva: no sale en «Hoy». Haz una copia para ti cuando quieras usarla.'
                : 'Una plantilla es una rutina sin cliente. La reutilizas asignando copias a quien quieras.'
              : self
                ? 'Crea tu primera rutina con sus semanas y días. Cuando esté activa, la tendrás en «Hoy».'
                : 'Crea una rutina y elige el cliente, o asigna una copia de una plantilla desde su ficha.'}
          </EmptyState>
        </Card>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {list.map((p) => (
            <li key={p.id}>
              <ProgramRow
                program={p}
                base={base}
                subtitle={
                  tab === 'clients' && !self ? `${nameOf.get(p.clientId) ?? 'Cliente'} · ${programStats(p)}` : `${programStats(p)} · ${formatDate(p.updatedAt)}`
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Cada rutina tiene su propio borrador: al cambiar de rutina se empieza de cero. */
export function ProgramEditRoute() {
  const { programId = 'nueva' } = useParams()
  return <ProgramEditPage key={programId} />
}
