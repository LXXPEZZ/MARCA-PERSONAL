import { useId } from 'react'

/** Desplegable con la misma apariencia que los campos de texto. */
export function Select({
  label,
  value,
  onChange,
  options,
  hint,
  className = '',
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: readonly (readonly [string, string])[]
  hint?: string
  className?: string
}) {
  const id = useId()
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base focus:border-accent focus:outline-none"
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      {hint && <p className="text-sm text-faint">{hint}</p>}
    </div>
  )
}
