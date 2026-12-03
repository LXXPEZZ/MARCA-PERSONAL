import { collection, getDocs, query, where } from 'firebase/firestore'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/errors'
import { parseVideoUrl } from '../../lib/exercises'
import { db } from '../../lib/firebase'
import {
  DIFFICULTY,
  EMPTY_LIBRARY_EXERCISE,
  GOALS,
  MUSCLE_GROUPS,
  PATTERNS,
  REGIONS,
  addLibraryExercise,
  filterLibrary,
  importToLibrary,
  missingFromLibrary,
  removeLibraryExercise,
  updateLibraryExercise,
  type Goal,
  type LibraryExerciseDoc,
  type LibraryFilter,
  type MuscleGroup,
  type Region,
} from '../../lib/library'
import type { ClientExerciseDoc, WithId } from '../../lib/types'
import { useCoach } from '../auth/AuthProvider'
import { VideoEmbed } from '../exercises/VideoEmbed'
import { useLibrary } from './data'
import { LibraryEditor } from './LibraryEditor'

const selectClass = 'h-11 w-full rounded-xl border border-line bg-surface px-3 text-base focus:border-accent focus:outline-none'

export function LibraryPage() {
  const { user, mode } = useCoach()
  const library = useLibrary(user.uid)
  const [filter, setFilter] = useState<LibraryFilter>({ search: '', region: '', muscle: '', goal: '' })
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const visible = filterLibrary(library.data, filter)

  async function run(action: () => Promise<unknown>) {
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(errorMessage(err))
      throw err
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Ejercicios</h1>
          <p className="mt-1 text-muted">
            {mode === 'independent'
              ? 'Tu biblioteca. Al crear tus rutinas eliges de aquí para no escribirlos otra vez.'
              : 'Tu biblioteca. Desde la ficha de cada cliente eliges de aquí para no escribirlos otra vez.'}
          </p>
        </div>
        {!creating && (
          <Button onClick={() => { setCreating(true); setEditing(null) }}>
            <Icon name="plus" size={18} />
            Nuevo ejercicio
          </Button>
        )}
      </header>

      {error && <Notice tone="error">{error}</Notice>}

      {creating && (
        <Card>
          <h2 className="mb-4 text-lg font-bold">Nuevo ejercicio</h2>
          <LibraryEditor
            initial={EMPTY_LIBRARY_EXERCISE}
            submitLabel="Guardar en la biblioteca"
            onSubmit={async (input) => {
              await run(() => addLibraryExercise(db, user.uid, input))
              setCreating(false)
            }}
            onCancel={() => setCreating(false)}
          />
        </Card>
      )}

      {mode === 'trainer' && !library.loading && <ImportExisting trainerId={user.uid} library={library.data} />}

      <div className="flex flex-col gap-3">
        <label className="relative">
          <span className="sr-only">Buscar ejercicio</span>
          <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={filter.search}
            onChange={(e) => setFilter({ ...filter, search: e.target.value })}
            placeholder="Buscar por nombre o material"
            className="h-11 w-full rounded-xl border border-line bg-surface pl-10 pr-4 text-base placeholder:text-faint focus:border-accent focus:outline-none"
          />
        </label>
        <div role="group" aria-label="Filtrar por zona" className="flex gap-2 overflow-x-auto pb-1">
          {([['', 'Todo'], ...Object.entries(REGIONS)] as [Region | '', string][]).map(([k, label]) => (
            <button
              key={k || 'all'}
              aria-pressed={filter.region === k}
              onClick={() => setFilter({ ...filter, region: k })}
              className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium transition-colors ${filter.region === k ? 'bg-fg text-bg' : 'bg-raised text-muted hover:text-fg'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className="sr-only">Grupo muscular</span>
            <select value={filter.muscle} onChange={(e) => setFilter({ ...filter, muscle: e.target.value as MuscleGroup | '' })} className={selectClass}>
              <option value="">Todos los grupos musculares</option>
              {Object.entries(MUSCLE_GROUPS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Objetivo</span>
            <select value={filter.goal} onChange={(e) => setFilter({ ...filter, goal: e.target.value as Goal | '' })} className={selectClass}>
              <option value="">Todos los objetivos</option>
              {Object.entries(GOALS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {library.loading ? (
        <div className="py-10 text-accent">
          <Spinner label="Cargando biblioteca…" />
        </div>
      ) : library.error ? (
        <Notice tone="error">No se ha podido cargar la biblioteca. Revisa tu conexión.</Notice>
      ) : library.data.length === 0 ? (
        <EmptyState title="Tu biblioteca está vacía" action={!creating && <Button onClick={() => setCreating(true)}>Crear el primer ejercicio</Button>}>
          Guarda aquí tus ejercicios con su vídeo, grupo muscular e indicaciones, y úsalos con todos tus clientes.
        </EmptyState>
      ) : visible.length === 0 ? (
        <p className="py-6 text-sm text-faint">Ningún ejercicio coincide con los filtros.</p>
      ) : (
        <>
          <p className="text-sm text-faint">
            {visible.length} de {library.data.length} ejercicios
          </p>
          <ul className="grid gap-3 lg:grid-cols-2">
            {visible.map((e) =>
              editing === e.id ? (
                <li key={e.id} className="lg:col-span-2">
                  <Card>
                    <LibraryEditor
                      initial={e}
                      submitLabel="Guardar cambios"
                      onSubmit={async (input) => {
                        await run(() => updateLibraryExercise(db, e.id, input))
                        setEditing(null)
                      }}
                      onCancel={() => setEditing(null)}
                    />
                  </Card>
                </li>
              ) : (
                <LibraryItem
                  key={e.id}
                  exercise={e}
                  open={open === e.id}
                  onToggle={() => setOpen(open === e.id ? null : e.id)}
                  onEdit={() => { setEditing(e.id); setCreating(false) }}
                  onRemove={() => run(() => removeLibraryExercise(db, e.id))}
                />
              ),
            )}
          </ul>
        </>
      )}
    </div>
  )
}

function Tag({ children }: { children: string }) {
  return <span className="rounded-full bg-raised px-2.5 py-1 text-xs text-muted">{children}</span>
}

function LibraryItem({
  exercise: e,
  open,
  onToggle,
  onEdit,
  onRemove,
}: {
  exercise: WithId<LibraryExerciseDoc>
  open: boolean
  onToggle: () => void
  onEdit: () => void
  onRemove: () => Promise<unknown>
}) {
  const [confirming, setConfirming] = useState(false)
  const video = e.videoUrl ? parseVideoUrl(e.videoUrl) : null
  return (
    <li className={open ? 'lg:col-span-2' : ''}>
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <button onClick={onToggle} className="flex min-w-0 flex-1 flex-col gap-2 text-left" aria-expanded={open}>
            <span className="flex items-center gap-2 font-semibold">
              {e.name}
              {video && <Icon name="play" size={14} className="text-accent" />}
            </span>
            <span className="flex flex-wrap gap-1.5">
              <Tag>{REGIONS[e.region]}</Tag>
              {e.muscleGroups.slice(0, 3).map((m) => (
                <Tag key={m}>{MUSCLE_GROUPS[m]}</Tag>
              ))}
              {e.goals.slice(0, 2).map((g) => (
                <Tag key={g}>{GOALS[g]}</Tag>
              ))}
            </span>
          </button>
          <button onClick={onEdit} className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg" aria-label={`Editar ${e.name}`}>
            <Icon name="edit" size={18} />
          </button>
          <button onClick={() => setConfirming(true)} className="rounded-lg p-2 text-muted hover:bg-raised hover:text-danger" aria-label={`Borrar ${e.name}`}>
            <Icon name="trash" size={18} />
          </button>
        </div>
        {confirming && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-danger/40 p-3">
            <p className="flex-1 text-sm">¿Borrar «{e.name}» de la biblioteca? Los clientes que ya lo tienen lo conservan.</p>
            <Button variant="danger" onClick={() => onRemove().catch(() => {}).finally(() => setConfirming(false))}>
              Sí, borrar
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
          </div>
        )}
        {open && (
          <div className="grid gap-4 border-t border-line pt-4 md:grid-cols-2">
            {video && (
              <div className="md:col-span-2">
                <VideoEmbed video={video} title={e.name} />
              </div>
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-faint">Patrón</dt>
              <dd>{PATTERNS[e.pattern]}</dd>
              <dt className="text-faint">Material</dt>
              <dd>{e.equipment || '—'}</dd>
              <dt className="text-faint">Dificultad</dt>
              <dd>{DIFFICULTY[e.difficulty]}</dd>
            </dl>
            {e.description && <p className="text-sm text-muted">{e.description}</p>}
            {e.cues && <TextBlock title="Indicaciones técnicas" text={e.cues} />}
            {e.commonErrors && <TextBlock title="Errores frecuentes" text={e.commonErrors} />}
          </div>
        )}
      </Card>
    </li>
  )
}

function TextBlock({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">{title}</h3>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted">
        {text.split('\n').filter((l) => l.trim()).map((l, i) => (
          <li key={i}>{l.trim()}</li>
        ))}
      </ul>
    </div>
  )
}

/** Ofrece pasar a la biblioteca los ejercicios que ya tenía en las fichas de sus clientes. */
function ImportExisting({ trainerId, library }: { trainerId: string; library: { name: string }[] }) {
  const [state, setState] = useState<'idle' | 'checking' | 'ready' | 'importing' | 'done' | 'none'>('idle')
  const [missing, setMissing] = useState<WithId<ClientExerciseDoc>[]>([])
  const [error, setError] = useState<string | null>(null)
  const flagKey = `alm-import-checked-${trainerId}`
  const [hidden] = useState(() => {
    try {
      return localStorage.getItem(flagKey) === '1'
    } catch {
      return false
    }
  })
  function remember() {
    try {
      localStorage.setItem(flagKey, '1')
    } catch {
      /* sin almacenamiento: se volverá a ofrecer */
    }
  }

  async function check() {
    setState('checking')
    setError(null)
    try {
      const snap = await getDocs(query(collection(db, 'clientExercises'), where('trainerId', '==', trainerId)))
      const list = missingFromLibrary(snap.docs.map((d) => ({ id: d.id, ...(d.data() as ClientExerciseDoc) })), library)
      setMissing(list)
      setState(list.length ? 'ready' : 'none')
      if (!list.length) remember()
    } catch (err) {
      setError(errorMessage(err))
      setState('idle')
    }
  }

  async function doImport() {
    setState('importing')
    try {
      await importToLibrary(db, trainerId, missing)
      remember()
      setState('done')
    } catch (err) {
      setError(errorMessage(err))
      setState('ready')
    }
  }

  // Es una ayuda de una sola vez: tras usarla no vuelve a aparecer en este dispositivo.
  if (hidden && state === 'idle') return null
  if (state === 'done' || state === 'none') {
    return (
      <Notice tone="success">
        {state === 'done' ? `Añadidos ${missing.length} ejercicios a la biblioteca. Complétalos cuando puedas.` : 'Todos los ejercicios de tus clientes ya están en la biblioteca.'}
      </Notice>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
      <p className="flex-1 text-muted">
        {state === 'ready'
          ? `Hay ${missing.length} ejercicios en las fichas de tus clientes que no están en la biblioteca.`
          : '¿Ya tienes ejercicios puestos a tus clientes? Pásalos a la biblioteca sin escribirlos de nuevo.'}
      </p>
      {error && <span className="text-danger">{error}</span>}
      {state === 'ready' || state === 'importing' ? (
        <Button variant="secondary" loading={state === 'importing'} onClick={doImport}>
          Añadir {missing.length} a la biblioteca
        </Button>
      ) : (
        <Button variant="secondary" loading={state === 'checking'} onClick={check}>
          Buscar ejercicios
        </Button>
      )}
    </div>
  )
}
