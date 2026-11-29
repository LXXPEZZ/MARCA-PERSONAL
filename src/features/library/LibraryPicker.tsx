import { useState } from 'react'
import { Icon } from '../../components/ui/Icon'
import { Spinner } from '../../components/ui/Spinner'
import { MUSCLE_GROUPS, REGIONS, filterLibrary, type LibraryExerciseDoc } from '../../lib/library'
import type { WithId } from '../../lib/types'
import { useLibrary } from './data'

/** Buscador compacto para elegir un ejercicio de la biblioteca. */
export function LibraryPicker({
  trainerId,
  onPick,
  onClose,
}: {
  trainerId: string
  onPick: (e: WithId<LibraryExerciseDoc>) => void
  onClose: () => void
}) {
  const library = useLibrary(trainerId)
  const [search, setSearch] = useState('')
  const results = filterLibrary(library.data, { search, region: '', muscle: '', goal: '' }).slice(0, 30)

  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-accent/40 bg-surface p-4">
      <div className="flex items-center gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Buscar en la biblioteca</span>
          <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
          <input
            autoFocus
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar en la biblioteca"
            className="h-11 w-full rounded-xl border border-line bg-card pl-10 pr-4 text-base placeholder:text-faint focus:border-accent focus:outline-none"
          />
        </label>
        <button onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg" aria-label="Cerrar biblioteca">
          <Icon name="close" size={20} />
        </button>
      </div>
      {library.loading ? (
        <div className="py-4 text-accent">
          <Spinner label="Cargando…" />
        </div>
      ) : library.data.length === 0 ? (
        <p className="py-4 text-sm text-muted">Tu biblioteca está vacía. Crea ejercicios en la sección «Ejercicios».</p>
      ) : results.length === 0 ? (
        <p className="py-4 text-sm text-muted">No hay ejercicios con ese nombre.</p>
      ) : (
        <ul className="flex max-h-80 flex-col overflow-y-auto">
          {results.map((e) => (
            <li key={e.id}>
              <button
                onClick={() => onPick(e)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-raised"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{e.name}</span>
                  <span className="block truncate text-xs text-faint">
                    {[REGIONS[e.region], ...e.muscleGroups.slice(0, 2).map((m) => MUSCLE_GROUPS[m])].join(' · ')}
                  </span>
                </span>
                {e.videoUrl && <Icon name="play" size={14} className="text-accent" />}
                <Icon name="plus" size={18} className="text-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
