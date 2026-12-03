import { useId, useState, type ReactNode } from 'react'
import { Icon } from '../../components/ui/Icon'

/** Piezas de formulario de ALM Nutrition: opciones en «chips», escala 1-5, sí/no y lista de alimentos. */

export function Question({ title, hint, error, children }: { title: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  const id = useId()
  return (
    <fieldset className="flex flex-col gap-2.5" aria-describedby={error ? `${id}-e` : undefined}>
      <legend className="text-sm font-medium text-muted">{title}</legend>
      {hint && <p className="-mt-1 text-sm text-faint">{hint}</p>}
      {children}
      {error && (
        <p id={`${id}-e`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  )
}

function chipClass(on: boolean) {
  return `inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors ${on ? 'border-accent/50 bg-accent-soft text-fg' : 'border-line text-muted hover:text-fg'}`
}

/** Varias opciones a la vez. */
export function Chips<T extends string>({ options, value, onChange }: { options: readonly (readonly [T, string])[]; value: T[]; onChange: (v: T[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([code, text]) => {
        const on = value.includes(code)
        return (
          <button
            key={code}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== code) : [...value, code])}
            className={chipClass(on)}
          >
            {on && <Icon name="check" size={14} className="text-accent" />}
            {text}
          </button>
        )
      })}
    </div>
  )
}

/** Una sola opción. */
export function Choice<T extends string>({ options, value, onChange }: { options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup">
      {options.map(([code, text]) => (
        <button key={code} type="button" role="radio" aria-checked={value === code} onClick={() => onChange(code)} className={chipClass(value === code)}>
          {text}
        </button>
      ))}
    </div>
  )
}

export function YesNo({ value, onChange }: { value: boolean | null; onChange: (v: boolean) => void }) {
  return (
    <div className="flex gap-2" role="radiogroup">
      <button type="button" role="radio" aria-checked={value === true} onClick={() => onChange(true)} className={chipClass(value === true)}>
        Sí
      </button>
      <button type="button" role="radio" aria-checked={value === false} onClick={() => onChange(false)} className={chipClass(value === false)}>
        No
      </button>
    </div>
  )
}

/** Escala del 1 al 5 con textos en los extremos. Pulsar el valor elegido lo quita. */
export function Scale5({ value, onChange, low, high }: { value: number | null; onChange: (v: number | null) => void; low: string; high: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-5 gap-2" role="radiogroup">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            onClick={() => onChange(value === n ? null : n)}
            className={`h-11 rounded-lg border text-base font-semibold tabular-nums transition-colors ${value === n ? 'border-accent bg-accent-strong text-on-accent' : 'border-line text-muted hover:text-fg'}`}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="flex justify-between text-xs text-faint">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </div>
  )
}

/** Lista de textos cortos (alimentos, suplementos): se escribe y se añade con Intro o con el botón. */
export function TagInput({
  value,
  onChange,
  placeholder,
  max,
  maxLength,
  label,
}: {
  value: string[]
  onChange: (v: string[]) => void
  placeholder: string
  max: number
  maxLength: number
  label: string
}) {
  const [text, setText] = useState('')
  const id = useId()
  const add = () => {
    const t = text.trim().slice(0, maxLength)
    if (!t) return
    if (!value.some((v) => v.toLowerCase() === t.toLowerCase()) && value.length < max) onChange([...value, t])
    setText('')
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <input
          id={id}
          value={text}
          maxLength={maxLength}
          placeholder={placeholder}
          disabled={value.length >= max}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 text-base text-fg placeholder:text-faint focus:border-accent focus:outline-none disabled:opacity-60"
        />
        <button
          type="button"
          onClick={add}
          disabled={!text.trim() || value.length >= max}
          className="h-11 shrink-0 rounded-xl border border-line px-4 text-sm font-medium text-muted hover:text-fg disabled:opacity-50"
        >
          Añadir
        </button>
      </div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={label}>
          {value.map((v) => (
            <li key={v} className="inline-flex h-8 items-center gap-1 rounded-full bg-raised pl-3 pr-1 text-sm">
              {v}
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x !== v))}
                className="grid h-6 w-6 place-items-center rounded-full text-faint hover:text-fg"
                aria-label={`Quitar ${v}`}
              >
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
