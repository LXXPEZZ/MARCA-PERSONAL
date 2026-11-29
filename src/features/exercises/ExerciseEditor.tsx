import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Field, TextArea } from '../../components/ui/Field'
import { EXERCISE_SUGGESTIONS, parseVideoUrl, type ExerciseInput } from '../../lib/exercises'
import { VideoEmbed } from './VideoEmbed'

/** Formulario para añadir o editar un ejercicio de un cliente. */
export function ExerciseEditor({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: ExerciseInput
  submitLabel: string
  onSubmit: (input: ExerciseInput) => Promise<void>
  onCancel?: () => void
}) {
  const [form, setForm] = useState(initial)
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)

  const video = form.videoUrl.trim() ? parseVideoUrl(form.videoUrl) : null
  const nameError = touched && !form.name.trim() ? 'Escribe el nombre del ejercicio.' : undefined
  const videoError =
    touched && form.videoUrl.trim() && !video ? 'Pega un enlace de YouTube o Vimeo que empiece por https://' : undefined

  function set<K extends keyof ExerciseInput>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!form.name.trim() || (form.videoUrl.trim() && !video)) return
    setBusy(true)
    try {
      await onSubmit(form)
      setForm(initial)
      setTouched(false)
    } catch {
      // El panel que contiene el formulario ya muestra el error; se conservan los datos escritos.
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-3 gap-3" noValidate>
      <Field
        label="Ejercicio"
        value={form.name}
        maxLength={80}
        list="sugerencias-ejercicios"
        placeholder="Ej.: Sentadilla goblet"
        onChange={(e) => set('name', e.target.value)}
        error={nameError}
        className="col-span-3"
      />
      <datalist id="sugerencias-ejercicios">
        {EXERCISE_SUGGESTIONS.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <Field label="Series" value={form.sets} maxLength={20} placeholder="4" onChange={(e) => set('sets', e.target.value)} />
      <Field label="Repeticiones" value={form.reps} maxLength={20} placeholder="8-10" onChange={(e) => set('reps', e.target.value)} />
      <Field label="Descanso" value={form.rest} maxLength={20} placeholder="90 s" onChange={(e) => set('rest', e.target.value)} />
      <TextArea
        label="Notas (opcional)"
        value={form.notes}
        maxLength={1000}
        rows={2}
        placeholder="Técnica, peso orientativo, tempo…"
        onChange={(e) => set('notes', e.target.value)}
        className="col-span-3"
      />
      <Field
        label="Enlace del vídeo (opcional)"
        value={form.videoUrl}
        maxLength={300}
        inputMode="url"
        placeholder="https://youtu.be/…"
        hint="Pega un enlace de YouTube (puede ser «oculto») o de Vimeo y el vídeo aparecerá aquí."
        error={videoError}
        onChange={(e) => set('videoUrl', e.target.value)}
        className="col-span-3"
      />
      {video && (
        <div className="col-span-3">
          <VideoEmbed video={video} title={form.name || 'Vídeo del ejercicio'} />
        </div>
      )}
      <div className="col-span-3 flex flex-wrap gap-3">
        <Button type="submit" loading={busy}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  )
}
