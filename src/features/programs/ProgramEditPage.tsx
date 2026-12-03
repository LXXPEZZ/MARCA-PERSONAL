import { useEffect, useMemo, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, TextArea } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import {
  PROGRAM_STATUS,
  cleanProgram,
  copyProgram,
  deleteProgram,
  emptyProgram,
  saveProgram,
  type ProgramInput,
  type ProgramStatus,
} from '../../lib/programs'
import { useCoach } from '../auth/AuthProvider'
import { useTrainerClients } from '../clients/data'
import { useProgram, useProgramChanges } from './data'
import { ProgramBuilder, SelectField, type Mutate } from './ProgramBuilder'

const changeFmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function toInput(p: ProgramInput): ProgramInput {
  return { name: p.name, goal: p.goal, notes: p.notes, clientId: p.clientId, status: p.status, startDate: p.startDate, weeks: p.weeks }
}

/** Crear o editar una rutina. Los cambios se guardan todos juntos con «Guardar» (una sola escritura). */
export function ProgramEditPage() {
  const { programId = 'nueva' } = useParams()
  const isNew = programId === 'nueva'
  const [params] = useSearchParams()
  const { user, base: root, mode } = useCoach()
  const self = mode === 'independent'
  const navigate = useNavigate()
  const remote = useProgram(isNew ? '' : programId)
  const clients = useTrainerClients(user.uid)

  // Quien entrena por su cuenta crea las rutinas para sí mismo (salen en «Hoy»).
  const [draft, setDraft] = useState<ProgramInput | null>(isNew ? emptyProgram(params.get('cliente') ?? (self ? user.uid : '')) : null)
  const [base, setBase] = useState<ProgramInput | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  // Al abrir una rutina existente, se copia a un borrador local que se edita sin gastar escrituras.
  useEffect(() => {
    if (!isNew && remote.data && draft == null) {
      const p = toInput(remote.data)
      setDraft(p)
      setBase(p)
    }
  }, [isNew, remote.data, draft])

  const dirty = useMemo(
    () => draft != null && JSON.stringify(cleanProgram(draft)) !== JSON.stringify(base ? cleanProgram(base) : null),
    [draft, base],
  )
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !busy && currentLocation.pathname !== nextLocation.pathname)

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  if (!isNew && (remote.loading || (remote.data && !draft))) {
    return (
      <div className="py-10 text-accent">
        <Spinner label="Cargando rutina…" />
      </div>
    )
  }
  if (!draft || (!isNew && (remote.error || !remote.data))) {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="error">No se ha encontrado esta rutina. Puede que se haya borrado.</Notice>
        <Link to={`${root}/rutinas`} className="text-accent">
          Volver a rutinas
        </Link>
      </div>
    )
  }

  const mutate: Mutate = (fn) => {
    setSaved(false)
    setDraft((d) => {
      const next = structuredClone(d!)
      fn(next)
      return next
    })
  }
  const client = clients.data.find((c) => c.id === draft.clientId)
  const nameError = !draft.name.trim() ? 'Ponle un nombre a la rutina.' : undefined

  async function onSave() {
    if (!draft || nameError) {
      setError(nameError ?? null)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const id = await saveProgram(db, user.uid, isNew ? null : programId, draft, base)
      const clean = cleanProgram(draft)
      setDraft(clean)
      setBase(clean)
      setSaved(true)
      if (isNew) navigate(`${root}/rutinas/${id}`, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const clientOptions: Record<string, string> = { '': 'Ninguno (plantilla)' }
  for (const c of clients.data.filter((c) => c.status !== 'archived' || c.id === draft.clientId)) clientOptions[c.id] = c.displayName
  if (self) clientOptions[user.uid] = 'Para mí'

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex flex-col gap-2">
        <Link to={`${root}/rutinas`} className="inline-flex items-center gap-1 self-start text-sm text-muted hover:text-fg">
          <Icon name="back" size={16} /> Rutinas
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">{isNew ? 'Nueva rutina' : draft.name || 'Rutina'}</h1>
        <p className="text-muted">
          {self
            ? draft.clientId
              ? 'Tu rutina: cuando esté activa, sus días salen en «Hoy» para entrenar.'
              : 'Plantilla: no sale en «Hoy». Puedes hacer una copia para ti cuando quieras.'
            : draft.clientId
              ? client
                ? `Para ${client.displayName}`
                : 'Rutina de cliente'
              : 'Plantilla: no la ve ningún cliente hasta que la asignes.'}
        </p>
      </header>

      {blocker.state === 'blocked' && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-warning/50 bg-warning/10 p-4">
          <p className="flex-1 text-sm">Tienes cambios sin guardar. Si sales ahora, se pierden.</p>
          <Button variant="secondary" onClick={() => blocker.reset()}>
            Seguir editando
          </Button>
          <Button variant="danger" onClick={() => blocker.proceed()}>
            Salir sin guardar
          </Button>
        </div>
      )}

      <Card className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre de la rutina" value={draft.name} onChange={(e) => mutate((p) => void (p.name = e.target.value))} placeholder="Fuerza base · Bloque 1" maxLength={80} />
        <Field label="Objetivo" value={draft.goal} onChange={(e) => mutate((p) => void (p.goal = e.target.value))} placeholder="Ganar fuerza en básicos" maxLength={500} />
        <SelectField id="programa-cliente" label={self ? 'Para quién' : 'Cliente'} value={draft.clientId} options={clientOptions} onChange={(v) => mutate((p) => void (p.clientId = v))} />
        <SelectField<ProgramStatus>
          id="programa-estado"
          label="Estado"
          value={draft.status}
          options={PROGRAM_STATUS}
          onChange={(v) => mutate((p) => void (p.status = v))}
        />
        <Field
          label="Empieza el"
          type="date"
          value={draft.startDate}
          onChange={(e) => mutate((p) => void (p.startDate = e.target.value))}
          hint={self ? 'Con fecha, verás la semana que te toca.' : 'Con fecha, el cliente ve la semana que le toca.'}
        />
        <TextArea label="Notas generales" value={draft.notes} onChange={(e) => mutate((p) => void (p.notes = e.target.value))} rows={2} maxLength={2000} />
        {draft.clientId && draft.status !== 'active' && (
          <p className="text-sm text-faint sm:col-span-2">
            {self ? 'Saldrá en «Hoy» cuando el estado sea «Activa».' : 'El cliente la verá cuando el estado sea «Activa».'}
          </p>
        )}
      </Card>

      <ProgramBuilder program={draft} mutate={mutate} trainerId={user.uid} />

      {!isNew && base && <ProgramActions programId={programId} program={base} clients={clientOptions} />}
      {!isNew && <ProgramHistory trainerId={user.uid} programId={programId} />}

      <div className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 px-4 lg:bottom-6 lg:left-64">
        <div className="mx-auto flex max-w-3xl items-center gap-3 rounded-2xl border border-line bg-surface/95 p-3 shadow-2xl backdrop-blur-xl">
          <p className="flex-1 text-sm" role="status">
            {error ? <span className="text-danger">{error}</span> : dirty ? 'Cambios sin guardar' : saved ? 'Guardado' : isNew ? 'Rutina nueva' : 'Todo guardado'}
          </p>
          {dirty && !isNew && base && (
            <Button variant="ghost" onClick={() => { setDraft(base); setError(null) }} disabled={busy}>
              Descartar
            </Button>
          )}
          <Button onClick={onSave} loading={busy} disabled={!dirty && !isNew}>
            Guardar
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Duplicar, asignar a otro cliente o borrar (sobre la versión guardada). */
function ProgramActions({ programId, program, clients }: { programId: string; program: ProgramInput; clients: Record<string, string> }) {
  const { user, base: root } = useCoach()
  const navigate = useNavigate()
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const others = Object.fromEntries(Object.entries(clients).filter(([id]) => id && id !== program.clientId))

  async function run(kind: string, fn: () => Promise<void>) {
    setBusy(kind)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(null)
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-lg font-bold">Más acciones</h2>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1">
          <SelectField id="asignar-cliente" label="Asignar una copia a" value={target} options={{ '': 'Elige un cliente', ...others }} onChange={setTarget} />
        </div>
        <Button
          variant="secondary"
          disabled={!target}
          loading={busy === 'assign'}
          onClick={() =>
            run('assign', async () => {
              const id = await copyProgram(db, user.uid, program, { clientId: target, status: 'draft', name: program.name })
              navigate(`${root}/rutinas/${id}`)
            })
          }
        >
          Asignar copia
        </Button>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          loading={busy === 'dup'}
          onClick={() =>
            run('dup', async () => {
              const id = await copyProgram(db, user.uid, program, { name: `${program.name} (copia)`.slice(0, 80), status: 'draft' })
              navigate(`${root}/rutinas/${id}`)
            })
          }
        >
          <Icon name="copy" size={18} /> Duplicar
        </Button>
        {program.clientId && (
          <Button
            variant="secondary"
            loading={busy === 'tpl'}
            onClick={() =>
              run('tpl', async () => {
                const id = await copyProgram(db, user.uid, program, { clientId: '', status: 'draft', startDate: '', name: `${program.name} (plantilla)`.slice(0, 80) })
                navigate(`${root}/rutinas/${id}`)
              })
            }
          >
            Guardar como plantilla
          </Button>
        )}
        <Button variant="danger" onClick={() => setConfirming(true)}>
          <Icon name="trash" size={18} /> Borrar
        </Button>
      </div>
      {confirming && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-danger/40 p-3">
          <p className="flex-1 text-sm">¿Borrar «{program.name}»? Los entrenamientos que ya hizo el cliente se conservan.</p>
          <Button
            variant="danger"
            loading={busy === 'del'}
            onClick={() =>
              run('del', async () => {
                await deleteProgram(db, user.uid, programId)
                navigate(`${root}/rutinas`, { replace: true })
              })
            }
          >
            Sí, borrar
          </Button>
          <Button variant="ghost" onClick={() => setConfirming(false)}>
            Cancelar
          </Button>
        </div>
      )}
    </Card>
  )
}

function ProgramHistory({ trainerId, programId }: { trainerId: string; programId: string }) {
  const [open, setOpen] = useState(false)
  const changes = useProgramChanges(trainerId, programId, open)
  return (
    <Card className="flex flex-col gap-3">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-2 text-left">
        <Icon name="history" size={20} className="text-accent" />
        <span className="flex-1 text-lg font-bold">Historial de cambios</span>
        <Icon name={open ? 'up' : 'down'} size={18} className="text-muted" />
      </button>
      {open &&
        (changes.loading ? (
          <Spinner label="Cargando…" />
        ) : changes.data.length === 0 ? (
          <p className="text-sm text-muted">Sin cambios registrados.</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {changes.data.slice(0, 30).map((c) => (
              <li key={c.id} className="border-l-2 border-line pl-3">
                <p className="text-xs text-faint">{c.at ? changeFmt.format(c.at.toDate()) : ''}</p>
                <ul className="text-sm">
                  {c.summary.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        ))}
    </Card>
  )
}
