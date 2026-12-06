import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/errors'
import {
  EMPTY_EXERCISE,
  addClientExercise,
  nextOrder,
  removeClientExercise,
  swapOrder,
  updateClientExercise,
  type ExerciseInput,
} from '../../lib/exercises'
import { db } from '../../lib/firebase'
import { useClientExercises } from './data'
import { ExerciseEditor } from './ExerciseEditor'
import { ExerciseItem } from './ExerciseItem'
import { LibraryPicker } from '../library/LibraryPicker'

const iconButton = 'rounded-lg p-2 text-muted hover:bg-raised hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent'

/** En la ficha del cliente: el entrenador añade, ordena, edita y quita sus ejercicios. */
export function ClientExercisesPanel({ clientId, trainerId, clientName }: { clientId: string; trainerId: string; clientName: string }) {
  const exercises = useClientExercises(clientId, trainerId)
  const [adding, setAdding] = useState(false)
  const [picking, setPicking] = useState(false)
  const [prefill, setPrefill] = useState<{ key: string; input: ExerciseInput }>({ key: 'empty', input: EMPTY_EXERCISE })
  const [editing, setEditing] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const list = exercises.data

  async function run(action: () => Promise<unknown>) {
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(errorMessage(err))
      throw err
    }
  }

  async function onAdd(input: ExerciseInput) {
    await run(() => addClientExercise(db, trainerId, clientId, input, nextOrder(list)))
    // Si venía de la biblioteca, se cierra; si es uno escrito a mano, queda abierto para añadir otro.
    if (prefill.key !== 'empty') setAdding(false)
  }

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Ejercicios sueltos</h2>
          <p className="mt-1 text-sm text-muted">
            Extras fuera de la rutina (movilidad, prevención, trabajo en casa). {clientName} los ve en «Hoy» con su vídeo.
            Para planificar semanas y días, usa Rutinas.
          </p>
        </div>
        {!adding && !picking && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => { setPicking(true); setEditing(null) }}>
              <Icon name="search" size={18} />
              Desde la biblioteca
            </Button>
            <Button onClick={() => { setPrefill({ key: 'empty', input: EMPTY_EXERCISE }); setAdding(true); setEditing(null) }}>
              <Icon name="plus" size={18} />
              Añadir ejercicio
            </Button>
          </div>
        )}
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {picking && (
        <LibraryPicker
          trainerId={trainerId}
          onClose={() => setPicking(false)}
          onPick={(e) => {
            setPrefill({ key: e.id, input: { ...EMPTY_EXERCISE, name: e.name, videoUrl: e.videoUrl, notes: e.cues.slice(0, 1000) } })
            setPicking(false)
            setAdding(true)
          }}
        />
      )}

      {adding && (
        <div className="rounded-[var(--radius-card)] border border-accent/40 bg-surface p-4">
          <ExerciseEditor
            key={prefill.key}
            initial={prefill.input}
            submitLabel="Añadir"
            onSubmit={onAdd}
            onCancel={() => setAdding(false)}
          />
        </div>
      )}

      {exercises.loading ? (
        <div className="py-6 text-accent">
          <Spinner label="Cargando ejercicios…" />
        </div>
      ) : exercises.error ? (
        <Notice tone="error">No se han podido cargar los ejercicios. Revisa tu conexión.</Notice>
      ) : list.length === 0 ? (
        !adding && <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">Todavía no le has añadido ejercicios.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {list.map((e, i) => (
            <li key={e.id}>
              {editing === e.id ? (
                <div className="rounded-[var(--radius-card)] border border-accent/40 bg-surface p-4">
                  <ExerciseEditor
                    initial={{ name: e.name, sets: e.sets, reps: e.reps, rest: e.rest, notes: e.notes, videoUrl: e.videoUrl }}
                    submitLabel="Guardar"
                    onSubmit={async (input) => {
                      await run(() => updateClientExercise(db, e.id, input))
                      setEditing(null)
                    }}
                    onCancel={() => setEditing(null)}
                  />
                </div>
              ) : removing === e.id ? (
                <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-danger/40 bg-card p-4">
                  <p className="flex-1 text-sm">¿Quitar «{e.name}» de la lista de {clientName}?</p>
                  <Button variant="danger" onClick={() => run(() => removeClientExercise(db, e.id)).catch(() => {}).finally(() => setRemoving(null))}>
                    Sí, quitar
                  </Button>
                  <Button variant="ghost" onClick={() => setRemoving(null)}>
                    Cancelar
                  </Button>
                </div>
              ) : (
                <ExerciseItem
                  exercise={e}
                  index={i}
                  actions={
                    <div className="flex shrink-0 items-center">
                      <button className={iconButton} disabled={i === 0} onClick={() => run(() => swapOrder(db, e, list[i - 1])).catch(() => {})} aria-label={`Subir ${e.name}`}>
                        <Icon name="up" size={18} />
                      </button>
                      <button className={iconButton} disabled={i === list.length - 1} onClick={() => run(() => swapOrder(db, e, list[i + 1])).catch(() => {})} aria-label={`Bajar ${e.name}`}>
                        <Icon name="down" size={18} />
                      </button>
                      <button className={iconButton} onClick={() => { setEditing(e.id); setAdding(false) }} aria-label={`Editar ${e.name}`}>
                        <Icon name="edit" size={18} />
                      </button>
                      <button className={iconButton} onClick={() => setRemoving(e.id)} aria-label={`Quitar ${e.name}`}>
                        <Icon name="trash" size={18} />
                      </button>
                    </div>
                  }
                />
              )}
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}
