import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Field, TextArea } from '../../components/ui/Field'
import { parseVideoUrl } from '../../lib/exercises'
import { DIFFICULTY, GOALS, MUSCLE_GROUPS, PATTERNS, REGIONS, type Difficulty, type Goal, type LibraryExerciseInput, type MuscleGroup, type Pattern, type Region } from '../../lib/library'
import { VideoEmbed } from '../exercises/VideoEmbed'

const selectClass = 'h-12 w-full rounded-xl border border-line bg-surface px-3 text-base focus:border-accent focus:outline-none'

/** Chips para elegir varias opciones (grupos musculares, objetivos). */
export function ChipPicker<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Record<K, string>
  value: K[]
  onChange: (v: K[]) => void
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium text-muted">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(options) as K[]).map((k) => {
          const on = value.includes(k)
          return (
            <button
              key={k}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((v) => v !== k) : [...value, k])}
              className={`h-9 rounded-full border px-3.5 text-sm transition-colors ${on ? 'border-accent bg-accent-soft text-fg' : 'border-line text-muted hover:text-fg'}`}
            >
              {options[k]}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

function Select<K extends string>({ label, value, options, onChange }: { label: string; value: K; options: Record<K, string>; onChange: (v: K) => void }) {
  const id = `sel-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-muted">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as K)} className={selectClass}>
        {(Object.keys(options) as K[]).map((k) => (
          <option key={k} value={k}>
            {options[k]}
          </option>
        ))}
      </select>
    </div>
  )
}

/** Formulario de un ejercicio de la biblioteca. */
export function LibraryEditor({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: LibraryExerciseInput
  submitLabel: string
  onSubmit: (input: LibraryExerciseInput) => Promise<void>
  onCancel: () => void
}) {
  const [form, setForm] = useState(initial)
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const video = form.videoUrl.trim() ? parseVideoUrl(form.videoUrl) : null
  const nameError = touched && !form.name.trim() ? 'Escribe el nombre del ejercicio.' : undefined
  const videoError = touched && form.videoUrl.trim() && !video ? 'Pega un enlace de YouTube o Vimeo que empiece por https://' : undefined
  const set = <K extends keyof LibraryExerciseInput>(key: K, value: LibraryExerciseInput[K]) => setForm((f) => ({ ...f, [key]: value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!form.name.trim() || (form.videoUrl.trim() && !video)) return
    setBusy(true)
    try {
      await onSubmit(form)
    } catch {
      // El contenedor muestra el error; se conservan los datos.
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" value={form.name} maxLength={80} placeholder="Ej.: Hip thrust con barra" error={nameError} onChange={(e) => set('name', e.target.value)} />
        <Field label="Material" value={form.equipment} maxLength={200} placeholder="Ej.: barra, banco" onChange={(e) => set('equipment', e.target.value)} />
        <Select<Region> label="Zona" value={form.region} options={REGIONS} onChange={(v) => set('region', v)} />
        <Select<Pattern> label="Patrón de movimiento" value={form.pattern} options={PATTERNS} onChange={(v) => set('pattern', v)} />
        <Select<Difficulty> label="Dificultad" value={form.difficulty} options={DIFFICULTY} onChange={(v) => set('difficulty', v)} />
      </div>
      <ChipPicker<MuscleGroup> label="Grupos musculares" options={MUSCLE_GROUPS} value={form.muscleGroups} onChange={(v) => set('muscleGroups', v)} />
      <ChipPicker<Goal> label="Objetivo" options={GOALS} value={form.goals} onChange={(v) => set('goals', v)} />
      <Field
        label="Enlace del vídeo (opcional)"
        value={form.videoUrl}
        maxLength={300}
        inputMode="url"
        placeholder="https://youtu.be/…"
        hint="YouTube (puede ser «oculto») o Vimeo. No se sube nada: se ve desde allí."
        error={videoError}
        onChange={(e) => set('videoUrl', e.target.value)}
      />
      {video && <VideoEmbed video={video} title={form.name || 'Vídeo del ejercicio'} />}
      <TextArea label="Descripción" value={form.description} maxLength={2000} rows={2} onChange={(e) => set('description', e.target.value)} />
      <TextArea label="Indicaciones técnicas" value={form.cues} maxLength={2000} rows={3} placeholder="Una por línea: pecho arriba, rodillas hacia fuera…" onChange={(e) => set('cues', e.target.value)} />
      <TextArea label="Errores frecuentes" value={form.commonErrors} maxLength={2000} rows={3} placeholder="Una por línea" onChange={(e) => set('commonErrors', e.target.value)} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={busy}>
          {submitLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
