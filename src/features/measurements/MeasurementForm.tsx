import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Field, TextArea } from '../../components/ui/Field'
import { JP3_SITES, JP7_SITES, SKINFOLD_LABELS, type Sex, type Skinfolds } from '../../lib/bodycomp'
import { EMPTY_SKINFOLDS, parseNumber, todayISO, type MeasurementFields } from '../../lib/measurements'

type Text<T> = { [K in keyof T]: string }
const PERIMETERS = [
  ['weightKg', 'Peso', 'kg'],
  ['heightCm', 'Altura', 'cm'],
  ['waistCm', 'Cintura', 'cm'],
  ['hipCm', 'Cadera', 'cm'],
  ['chestCm', 'Pecho', 'cm'],
  ['armCm', 'Brazo (relajado)', 'cm'],
  ['thighCm', 'Muslo', 'cm'],
] as const
type PerimeterKey = (typeof PERIMETERS)[number][0]

const show = (v: number | null) => (v == null ? '' : String(v).replace('.', ','))

/** Formulario de una toma de medidas. Los números admiten coma o punto. */
export function MeasurementForm({
  initial,
  sex,
  heightHint,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: MeasurementFields | null
  sex: Sex | null
  heightHint: number | null
  submitLabel: string
  onSubmit: (m: MeasurementFields) => Promise<void>
  onCancel: () => void
}) {
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [values, setValues] = useState<Text<Record<PerimeterKey, number | null>>>(() => {
    const base = Object.fromEntries(PERIMETERS.map(([k]) => [k, show(initial ? initial[k] : null)])) as Text<Record<PerimeterKey, number | null>>
    if (!initial && heightHint) base.heightCm = show(heightHint)
    return base
  })
  const [folds, setFolds] = useState<Text<Skinfolds>>(() => {
    const src = initial?.skinfolds ?? EMPTY_SKINFOLDS
    return Object.fromEntries(Object.entries(src).map(([k, v]) => [k, show(v)])) as Text<Skinfolds>
  })
  const [scale, setScale] = useState({ fat: show(initial?.scaleFatPercent ?? null), muscle: show(initial?.muscleMassKg ?? null) })
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [allSites, setAllSites] = useState(() => !sex || Object.entries(initial?.skinfolds ?? {}).some(([k, v]) => v != null && !JP3_SITES[sex].includes(k as keyof Skinfolds)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sites: (keyof Skinfolds)[] = allSites || !sex ? JP7_SITES : JP3_SITES[sex]

  async function submit(e: FormEvent) {
    e.preventDefault()
    const nums = Object.fromEntries(PERIMETERS.map(([k]) => [k, parseNumber(values[k])])) as Record<PerimeterKey, number | null>
    const skinfolds = Object.fromEntries(Object.keys(EMPTY_SKINFOLDS).map((k) => [k, parseNumber(folds[k as keyof Skinfolds])])) as unknown as Skinfolds
    const scaleFatPercent = parseNumber(scale.fat)
    const muscleMassKg = parseNumber(scale.muscle)
    const hasAny =
      Object.values(nums).some((v) => v != null) || Object.values(skinfolds).some((v) => v != null) || scaleFatPercent != null || muscleMassKg != null
    if (!date) return setError('Indica la fecha de la medición.')
    if (!hasAny) return setError('Introduce al menos una medida.')
    const bad =
      Object.entries(values).find(([, t]) => t.trim() && parseNumber(t) == null) ??
      Object.entries(folds).find(([, t]) => t.trim() && parseNumber(t) == null) ??
      Object.entries(scale).find(([, t]) => t.trim() && parseNumber(t) == null)
    if (bad) return setError('Hay algún valor que no es un número. Usa solo cifras, con coma o punto.')
    setBusy(true)
    setError(null)
    try {
      await onSubmit({ date, ...nums, skinfolds, scaleFatPercent, muscleMassKg, notes })
    } catch {
      setError('No se ha podido guardar. Revisa que las medidas sean razonables (por ejemplo, pliegues entre 1 y 80 mm).')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <Field label="Fecha" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} className="max-w-48" />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-semibold">Peso y perímetros</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {PERIMETERS.map(([k, label, unit]) => (
            <Field
              key={k}
              label={`${label} (${unit})`}
              inputMode="decimal"
              value={values[k]}
              onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-semibold">Pliegues cutáneos (mm)</legend>
        <p className="-mt-1 text-xs text-faint">
          {sex
            ? allSites
              ? 'Con los 7 pliegues se usa Jackson-Pollock de 7 pliegues.'
              : `Para Jackson-Pollock de 3 pliegues (${sex === 'male' ? 'hombre' : 'mujer'}).`
            : 'Indica el sexo en la ficha para saber qué pliegues hacen falta y calcular el % de grasa.'}{' '}
          Mide siempre en el lado derecho y haz la media de 2-3 tomas.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {sites.map((k) => (
            <Field
              key={k}
              label={SKINFOLD_LABELS[k]}
              inputMode="decimal"
              value={folds[k]}
              onChange={(e) => setFolds((f) => ({ ...f, [k]: e.target.value }))}
            />
          ))}
        </div>
        {sex && (
          <button type="button" onClick={() => setAllSites((v) => !v)} className="self-start text-sm font-medium text-accent">
            {allSites ? 'Usar solo 3 pliegues' : 'Medir los 7 pliegues'}
          </button>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-semibold">Báscula de bioimpedancia (opcional)</legend>
        <p className="-mt-1 text-xs text-faint">Solo si tienes una báscula que lo mida. Se guarda tal cual, sin cálculos.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="% de grasa (%)" inputMode="decimal" value={scale.fat} onChange={(e) => setScale((s) => ({ ...s, fat: e.target.value }))} />
          <Field label="Masa muscular (kg)" inputMode="decimal" value={scale.muscle} onChange={(e) => setScale((s) => ({ ...s, muscle: e.target.value }))} />
        </div>
      </fieldset>

      <TextArea label="Notas (opcional)" value={notes} maxLength={1000} rows={2} onChange={(e) => setNotes(e.target.value)} />

      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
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
