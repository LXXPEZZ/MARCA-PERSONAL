import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, TextArea } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { errorMessage } from '../../lib/errors'
import { MUSCLE_GROUPS, createExercise, parseVideoUrl, setExerciseArchived, updateExercise, type ExerciseInput } from '../../lib/exercises'
import { db } from '../../lib/firebase'
import type { ExerciseDoc, WithId } from '../../lib/types'
import { VideoEmbed } from './VideoEmbed'

const empty: ExerciseInput = { name: '', muscleGroup: 'fullbody', equipment: '', instructions: '', videoUrl: '' }

export function ExerciseForm({
  trainerId,
  exercise,
  onClose,
}: {
  trainerId: string
  exercise: WithId<ExerciseDoc> | null
  onClose: () => void
}) {
  const [form, setForm] = useState<ExerciseInput>(
    exercise
      ? {
          name: exercise.name,
          muscleGroup: exercise.muscleGroup,
          equipment: exercise.equipment,
          instructions: exercise.instructions,
          videoUrl: exercise.videoUrl,
        }
      : empty,
  )
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const video = form.videoUrl.trim() ? parseVideoUrl(form.videoUrl) : null
  const nameError = touched && !form.name.trim() ? 'Escribe el nombre del ejercicio.' : undefined
  const videoError =
    touched && form.videoUrl.trim() && !video ? 'Pega un enlace de YouTube o Vimeo que empiece por https://' : undefined

  function set<K extends keyof ExerciseInput>(key: K, value: ExerciseInput[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!form.name.trim() || (form.videoUrl.trim() && !video)) return
    setBusy(true)
    setError(null)
    try {
      if (exercise) await updateExercise(db, exercise, form)
      else await createExercise(db, trainerId, form)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  async function onToggleArchive() {
    if (!exercise) return
    setBusy(true)
    setError(null)
    try {
      await setExerciseArchived(db, exercise.id, !exercise.archived)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{exercise ? 'Editar ejercicio' : 'Nuevo ejercicio'}</h2>
          <p className="mt-1 text-sm text-muted">
            Los cambios no afectan a entrenamientos ya asignados: cada cliente conserva la versión que recibió.
          </p>
        </div>
        <button onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg" aria-label="Cerrar">
          <Icon name="close" size={20} />
        </button>
      </div>

      <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2" noValidate>
        <Field
          label="Nombre"
          value={form.name}
          maxLength={80}
          onChange={(e) => set('name', e.target.value)}
          error={nameError}
          autoFocus
          className="md:col-span-2"
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="grupo" className="text-sm font-medium text-muted">
            Grupo principal
          </label>
          <select
            id="grupo"
            value={form.muscleGroup}
            onChange={(e) => set('muscleGroup', e.target.value as ExerciseInput['muscleGroup'])}
            className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-base text-fg focus:border-accent focus:outline-none"
          >
            {MUSCLE_GROUPS.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
        </div>
        <Field
          label="Material"
          value={form.equipment}
          maxLength={80}
          placeholder="Ej.: mancuernas, polea, peso corporal"
          onChange={(e) => set('equipment', e.target.value)}
        />
        <TextArea
          label="Instrucciones y puntos clave"
          value={form.instructions}
          maxLength={2000}
          rows={4}
          onChange={(e) => set('instructions', e.target.value)}
          className="md:col-span-2"
        />
        <Field
          label="Vídeo (opcional)"
          value={form.videoUrl}
          maxLength={300}
          inputMode="url"
          placeholder="https://youtu.be/…"
          hint="Sube el vídeo a YouTube como «oculto» (no listado) o a Vimeo y pega aquí el enlace."
          error={videoError}
          onChange={(e) => set('videoUrl', e.target.value)}
          className="md:col-span-2"
        />
        {video && (
          <div className="md:col-span-2">
            <VideoEmbed video={video} title={form.name || 'Vídeo del ejercicio'} />
          </div>
        )}

        {error && (
          <div className="md:col-span-2">
            <Notice tone="error">{error}</Notice>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <Button type="submit" loading={busy}>
            {exercise ? 'Guardar cambios' : 'Crear ejercicio'}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          {exercise && (
            <Button type="button" variant="secondary" onClick={onToggleArchive} disabled={busy} className="ml-auto">
              {exercise.archived ? 'Recuperar de archivados' : 'Archivar'}
            </Button>
          )}
        </div>
      </form>
    </Card>
  )
}
