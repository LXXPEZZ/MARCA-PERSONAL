import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { Field, TextArea } from '../../components/ui/Field'
import { Notice } from '../../components/ui/Notice'
import { Select } from '../../components/ui/Select'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { ACTIVITY_OPTIONS, INTAKE_TEXT_MAX, LEVEL_OPTIONS, SEX_OPTIONS, intakeMissing, saveIntake, type IntakeFields } from '../../lib/intake'
import { todayISO } from '../../lib/measurements'
import type { ClientIntakeDoc, ClientLevel } from '../../lib/types'

export function IntakeGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 border-t border-line pt-5">
      <legend className="mb-1 pr-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">{title}</legend>
      {children}
    </fieldset>
  )
}

function num(v: string, decimals = 1): number | null {
  if (!v.trim()) return null
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) ? Math.round(n * 10 ** decimals) / 10 ** decimals : null
}

/**
 * Ficha del cliente: la rellena él mismo al entrar por primera vez y la puede editar desde su perfil.
 * Su entrenador la ve pero no la cambia.
 */
export function IntakeForm({
  uid,
  trainerId,
  initial,
  existing,
  submitLabel,
  onSaved,
}: {
  uid: string
  trainerId: string
  initial: IntakeFields
  existing: ClientIntakeDoc | null
  submitLabel: string
  onSaved?: () => void
}) {
  const [f, setF] = useState<IntakeFields>(initial)
  const [height, setHeight] = useState(initial.heightCm?.toString() ?? '')
  const [weight, setWeight] = useState(initial.weightKg?.toString() ?? '')
  const [sleep, setSleep] = useState(initial.sleepHours?.toString() ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const set = <K extends keyof IntakeFields>(k: K, v: IntakeFields[K]) => setF((x) => ({ ...x, [k]: v }))
  const text = (k: keyof IntakeFields) => ({
    value: f[k] as string,
    maxLength: INTAKE_TEXT_MAX[k],
    onChange: (e: { target: { value: string } }) => set(k, e.target.value as never),
  })

  const heightCm = num(height)
  const weightKg = num(weight)
  const sleepHours = num(sleep)
  const rangeErrors = {
    height: height && (heightCm == null || heightCm < 100 || heightCm > 250) ? 'Entre 100 y 250 cm.' : undefined,
    weight: weight && (weightKg == null || weightKg < 20 || weightKg > 300) ? 'Entre 20 y 300 kg.' : undefined,
    sleep: sleep && (sleepHours == null || sleepHours < 0 || sleepHours > 16) ? 'Entre 0 y 16 horas.' : undefined,
  }
  const missing = intakeMissing(f)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (missing.length || Object.values(rangeErrors).some(Boolean)) {
      setMessage({ tone: 'error', text: missing.length ? `Falta: ${missing.join(', ')}.` : 'Revisa los campos marcados.' })
      return
    }
    setBusy(true)
    setMessage(null)
    try {
      await saveIntake(db, uid, trainerId, { ...f, heightCm, weightKg, sleepHours }, existing?.completedAt ?? null)
      setMessage({ tone: 'success', text: 'Ficha guardada. Tu entrenador ya puede verla.' })
      onSaved?.()
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      <IntakeGroup title="Datos personales">
        <Field label="Nombre y apellidos *" autoComplete="name" {...text('fullName')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha de nacimiento *" type="date" min="1900-01-01" max={todayISO()} value={f.birthDate} onChange={(e) => set('birthDate', e.target.value)} />
          <Select
            label="Sexo"
            value={f.sex}
            onChange={(v) => set('sex', v as IntakeFields['sex'])}
            options={SEX_OPTIONS}
            hint="Solo para calcular el % de grasa y comparar con valores de referencia."
          />
          <Field label="Altura (cm)" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} error={rangeErrors.height} placeholder="175" />
          <Field label="Peso (kg)" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} error={rangeErrors.weight} placeholder="72,5" />
        </div>
        <Field
          label="Teléfono"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          {...text('phone')}
          onChange={(e) => set('phone', e.target.value.replace(/[^0-9+() .-]/g, ''))}
        />
      </IntakeGroup>

      <IntakeGroup title="Información deportiva">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Deporte que practicas" placeholder="Fútbol, running, gimnasio…" {...text('sport')} />
          <Select label="Nivel deportivo" value={f.level} onChange={(v) => set('level', v as ClientLevel)} options={LEVEL_OPTIONS} />
        </div>
        <TextArea label="Experiencia entrenando" placeholder="Cuánto tiempo llevas entrenando y cómo" {...text('experience')} />
        <TextArea label="Objetivos principales *" placeholder="Ganar fuerza, perder grasa, mejorar en tu deporte…" {...text('goals')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Frecuencia de entrenamiento" placeholder="3 días por semana" {...text('frequency')} />
          <Field label="Disponibilidad semanal" placeholder="L, X y V por la tarde" {...text('availability')} />
        </div>
      </IntakeGroup>

      <IntakeGroup title="Salud y entrenamiento">
        <TextArea label="Lesiones anteriores" {...text('pastInjuries')} />
        <TextArea label="Lesiones actuales" {...text('currentInjuries')} />
        <TextArea label="Limitaciones físicas" {...text('limitations')} />
        <TextArea label="Molestias o dolores" {...text('pain')} />
        <TextArea label="Ejercicios que no puedes hacer" {...text('avoidExercises')} />
        <TextArea label="Observaciones adicionales" {...text('otherNotes')} />
      </IntakeGroup>

      <IntakeGroup title="Hábitos y preferencias">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Horas de sueño aproximadas" inputMode="decimal" value={sleep} onChange={(e) => setSleep(e.target.value)} error={rangeErrors.sleep} placeholder="7,5" />
          <Select
            label="Actividad física diaria"
            value={f.dailyActivity}
            onChange={(v) => set('dailyActivity', v as IntakeFields['dailyActivity'])}
            options={ACTIVITY_OPTIONS}
          />
        </div>
        <TextArea label="Preferencias de entrenamiento" placeholder="Lo que más te gusta, horarios, si prefieres casa o gimnasio…" {...text('preferences')} />
        <TextArea label="Material disponible" placeholder="Gimnasio completo, mancuernas en casa…" {...text('equipment')} />
      </IntakeGroup>

      <p className="text-xs text-faint">* Obligatorio. Lo demás puedes completarlo más adelante desde tu perfil.</p>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <Button type="submit" size="lg" block loading={busy}>
        {submitLabel}
      </Button>
    </form>
  )
}
