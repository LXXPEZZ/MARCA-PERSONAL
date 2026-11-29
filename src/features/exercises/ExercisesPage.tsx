import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/errors'
import { MUSCLE_GROUPS, addStarterExercises, muscleGroupLabel } from '../../lib/exercises'
import { db } from '../../lib/firebase'
import type { MuscleGroup } from '../../lib/types'
import { useTrainer } from '../auth/AuthProvider'
import { useExercises } from './data'
import { ExerciseForm } from './ExerciseForm'

function normalize(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function ExercisesPage() {
  const { user } = useTrainer()
  const exercises = useExercises(user.uid)
  const [params, setParams] = useSearchParams()
  const editing = params.get('editar')
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState<MuscleGroup | 'all'>('all')
  const [showArchived, setShowArchived] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [seedMessage, setSeedMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const active = exercises.data.filter((e) => !e.archived)
  const archivedCount = exercises.data.length - active.length
  const current = editing && editing !== 'nuevo' ? exercises.data.find((e) => e.id === editing) ?? null : null

  const visible = useMemo(() => {
    const q = normalize(search.trim())
    return exercises.data.filter(
      (e) =>
        e.archived === showArchived &&
        (group === 'all' || e.muscleGroup === group) &&
        (!q || normalize(`${e.name} ${e.equipment}`).includes(q)),
    )
  }, [exercises.data, search, group, showArchived])

  function open(id: string | null) {
    setParams(id ? { editar: id } : {}, { replace: true })
    if (id) window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function onSeed() {
    setSeeding(true)
    setSeedMessage(null)
    try {
      const added = await addStarterExercises(db, user.uid, exercises.data.map((e) => e.name))
      setSeedMessage({
        tone: 'success',
        text: added ? `Se han añadido ${added} ejercicios básicos. Puedes editarlos o archivarlos.` : 'Ya tenías todos los ejercicios básicos.',
      })
    } catch (err) {
      setSeedMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setSeeding(false)
    }
  }

  const showForm = editing === 'nuevo' || current

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Ejercicios</h1>
          <p className="mt-1 text-muted">Tu biblioteca para construir rutinas. Solo tú la ves.</p>
        </div>
        {!showForm && (
          <Button onClick={() => open('nuevo')}>
            <Icon name="plus" size={18} />
            Nuevo ejercicio
          </Button>
        )}
      </header>

      {showForm && (
        <ExerciseForm key={editing} trainerId={user.uid} exercise={current} onClose={() => open(null)} />
      )}

      {seedMessage && <Notice tone={seedMessage.tone}>{seedMessage.text}</Notice>}

      {exercises.loading ? (
        <div className="grid place-items-center py-16">
          <Spinner />
        </div>
      ) : exercises.error ? (
        <Notice tone="error">No se ha podido cargar la biblioteca. Revisa tu conexión y vuelve a intentarlo.</Notice>
      ) : exercises.data.length === 0 ? (
        <EmptyState
          title="Tu biblioteca está vacía"
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={onSeed} loading={seeding}>
                Añadir ejercicios básicos
              </Button>
              <Button variant="secondary" onClick={() => open('nuevo')}>
                Crear uno desde cero
              </Button>
            </div>
          }
        >
          Empieza con una base de ejercicios habituales (sentadilla, press banca, dominadas…) y adáptala a tu forma de trabajar.
        </EmptyState>
      ) : (
        <section className="flex flex-col gap-4" aria-label="Biblioteca">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Buscar ejercicio</span>
              <Icon name="search" size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-faint" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre o material"
                className="h-12 w-full rounded-xl border border-line bg-surface pl-11 pr-4 text-base text-fg placeholder:text-faint focus:border-accent focus:outline-none"
              />
            </label>
            <div className="flex gap-1 rounded-xl border border-line bg-surface p-1 text-sm" role="tablist" aria-label="Estado">
              {[false, true].map((arch) => (
                <button
                  key={String(arch)}
                  role="tab"
                  aria-selected={showArchived === arch}
                  onClick={() => setShowArchived(arch)}
                  className={`h-10 rounded-lg px-3 font-medium ${showArchived === arch ? 'bg-raised text-fg' : 'text-muted hover:text-fg'}`}
                >
                  {arch ? `Archivados · ${archivedCount}` : `En uso · ${active.length}`}
                </button>
              ))}
            </div>
          </div>

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Grupo muscular">
            {[{ value: 'all' as const, label: 'Todos' }, ...MUSCLE_GROUPS].map((g) => (
              <button
                key={g.value}
                onClick={() => setGroup(g.value)}
                aria-pressed={group === g.value}
                className={`h-9 shrink-0 rounded-full border px-3.5 text-sm font-medium transition-colors ${group === g.value ? 'border-accent bg-accent-soft text-fg' : 'border-line text-muted hover:text-fg'}`}
              >
                {g.label}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <p className="py-10 text-center text-muted">No hay ejercicios con estos filtros.</p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {visible.map((e) => (
                <li key={e.id}>
                  <button
                    onClick={() => open(e.id)}
                    className="flex h-full w-full items-start gap-3 rounded-[var(--radius-card)] border border-line bg-card p-4 text-left transition-colors hover:border-faint"
                  >
                    <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                      <Icon name="dumbbell" size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{e.name}</span>
                      <span className="mt-0.5 block truncate text-sm text-muted">
                        {muscleGroupLabel(e.muscleGroup)}
                        {e.equipment && ` · ${e.equipment}`}
                      </span>
                    </span>
                    {e.videoUrl && (
                      <span className="flex items-center gap-1 rounded-full bg-raised px-2 py-1 text-xs text-muted" title="Tiene vídeo">
                        <Icon name="play" size={12} />
                        Vídeo
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!showArchived && (
            <div className="pt-2">
              <Button variant="ghost" onClick={onSeed} loading={seeding}>
                Añadir los ejercicios básicos que falten
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
