import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Field, TextArea } from '../../components/ui/Field'
import { Notice } from '../../components/ui/Notice'
import { Select } from '../../components/ui/Select'
import { errorMessage } from '../../lib/errors'
import { todayISO } from '../../lib/measurements'
import {
  CATEGORIES,
  TEST_BY_KEY,
  asymmetry,
  formatValue,
  resultFrom,
  testsOf,
  type InputField,
  type PerfInput,
  type PerfTest,
} from '../../lib/performance'
import type { PerformanceTestDoc } from '../../lib/types'

function parse(v: string): number | null {
  if (!v.trim()) return null
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

function fieldError(f: InputField, raw: string): string | undefined {
  if (!raw.trim()) return f.required === false ? undefined : 'Obligatorio.'
  const n = parse(raw)
  if (n == null || n < f.min || n > f.max) return `Entre ${f.min} y ${f.max} ${f.unit}.`
  if (f.integer && !Number.isInteger(n)) return 'Número entero.'
  return undefined
}

/** Campos que pide cada prueba: el resultado directo, los dos lados, o los datos con los que se calcula. */
function fieldsOf(test: PerfTest): InputField[] {
  if (test.inputs) return test.inputs
  if (test.sides)
    return [
      { key: 'left', label: 'Izquierda', unit: test.unit, min: test.min, max: test.max },
      { key: 'right', label: 'Derecha', unit: test.unit, min: test.min, max: test.max },
    ]
  return [{ key: 'value', label: 'Resultado', unit: test.unit, min: test.min, max: test.max, integer: test.decimals === 0 }]
}

/** Registrar (o corregir) un resultado de rendimiento. Sirve para cualquier prueba del catálogo. */
export function PerformanceForm({
  initialTest,
  existing,
  onSubmit,
  onCancel,
}: {
  initialTest: string
  existing?: PerformanceTestDoc
  onSubmit: (input: PerfInput) => Promise<unknown>
  onCancel: () => void
}) {
  const [testKey, setTestKey] = useState(existing?.test ?? initialTest)
  const test = TEST_BY_KEY.get(testKey) ?? TEST_BY_KEY.get(initialTest)!
  const [date, setDate] = useState(existing?.date ?? todayISO())
  const [raw, setRaw] = useState<Record<string, string>>(() => {
    if (!existing) return {}
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(existing.extra ?? {})) out[k] = String(v).replace('.', ',')
    if (!test.inputs && !test.sides) out.value = String(existing.value).replace('.', ',')
    return out
  })
  const [label, setLabel] = useState(existing?.label ?? '')
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [touched, setTouched] = useState(false)

  const fields = fieldsOf(test)
  const optional = test.optional ?? []
  const errors = Object.fromEntries([...fields, ...optional].map((f) => [f.key, fieldError(f, raw[f.key] ?? '')]))
  const extra: Record<string, number> = {}
  for (const f of [...fields, ...optional]) {
    if (f.key === 'value') continue
    const n = parse(raw[f.key] ?? '')
    if (n != null && !errors[f.key]) extra[f.key] = n
  }
  const value = resultFrom(test, { value: parse(raw.value ?? ''), extra })
  const labelMissing = test.label?.required && !label.trim()
  const outOfRange = value != null && (value < test.min || value > test.max)
  const valid = Object.values(errors).every((e) => !e) && value != null && !outOfRange && !labelMissing && !!date
  const asym = asymmetry(test, extra)
  const derived = value != null && test.derived ? test.derived(value, extra, test) : []

  async function submit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!valid || value == null) return
    setBusy(true)
    setError(null)
    try {
      await onSubmit({ test, date, value, extra, label, notes })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  const set = (k: string, v: string) => setRaw((r) => ({ ...r, [k]: v }))

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {existing ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-muted">Prueba</span>
            <span className="flex h-12 items-center font-medium">{test.name}</span>
          </div>
        ) : (
          <Select
            label="Prueba"
            value={testKey}
            onChange={(v) => {
              setTestKey(v)
              setRaw({})
              setTouched(false)
            }}
            options={CATEGORIES.flatMap((c) => testsOf(c.key).map((t) => [t.key, `${c.name} · ${t.name}`] as [string, string]))}
          />
        )}
        <Field label="Fecha" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
      </div>
      <p className="-mt-1 text-sm text-faint">{test.how}</p>

      {test.label && (
        <Field
          label={`${test.label.name}${test.label.required ? '' : ' (opcional)'}`}
          value={label}
          maxLength={80}
          placeholder={test.label.placeholder}
          onChange={(e) => setLabel(e.target.value)}
          error={touched && labelMissing ? 'Obligatorio.' : undefined}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {[...fields, ...optional].map((f) => (
          <Field
            key={f.key}
            label={`${f.label} (${f.unit})`}
            inputMode="decimal"
            value={raw[f.key] ?? ''}
            placeholder={f.placeholder}
            onChange={(e) => set(f.key, e.target.value)}
            error={touched || raw[f.key] ? errors[f.key] : undefined}
          />
        ))}
      </div>

      {value != null && (test.inputs || test.sides || derived.length > 0) && (
        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
          {(test.inputs || test.sides) && (
            <span>
              <span className="text-faint">{test.sides ? 'Media' : test.name}: </span>
              <span className="font-semibold tabular-nums">
                {formatValue(value, test.decimals)} {test.unit}
              </span>
            </span>
          )}
          {asym != null && (
            <span>
              <span className="text-faint">Asimetría: </span>
              <span className={`font-semibold tabular-nums ${asym >= 10 ? 'text-warning' : ''}`}>{formatValue(asym, 1)} %</span>
            </span>
          )}
          {derived.map((d) => (
            <span key={d.label}>
              <span className="text-faint">{d.label}: </span>
              <span className="font-semibold tabular-nums">
                {formatValue(d.value, d.decimals)} {d.unit}
              </span>
            </span>
          ))}
        </div>
      )}
      {outOfRange && <Notice tone="error">El resultado calculado no es razonable. Revisa los datos.</Notice>}

      <TextArea label="Observaciones (opcional)" value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} placeholder="Condiciones, superficie, sensaciones…" />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy} disabled={touched && !valid}>
          {existing ? 'Guardar cambios' : 'Guardar resultado'}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
