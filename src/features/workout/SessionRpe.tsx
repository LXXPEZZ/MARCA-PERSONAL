/** Escala de esfuerzo de la sesión (CR-10 de Foster): con los minutos da la carga del entreno. */
export const SESSION_RPE_LABELS: Record<number, string> = {
  1: 'Muy, muy fácil',
  2: 'Fácil',
  3: 'Moderado',
  4: 'Algo duro',
  5: 'Duro',
  6: 'Duro',
  7: 'Muy duro',
  8: 'Muy duro',
  9: 'Muy, muy duro',
  10: 'Máximo',
}

export function SessionRpePicker({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">¿Cuánto te ha costado el entreno en conjunto? <span className="text-faint">(opcional)</span></legend>
      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            aria-label={`${n}: ${SESSION_RPE_LABELS[n]}`}
            onClick={() => onChange(value === n ? null : n)}
            className={`h-10 rounded-lg border text-sm font-semibold tabular-nums ${value === n ? 'border-accent bg-accent-soft text-fg' : 'border-line text-muted hover:text-fg'}`}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="text-xs text-faint">{value ? `${value} · ${SESSION_RPE_LABELS[value]}` : '1 = muy fácil · 10 = máximo esfuerzo. Sirve para controlar la carga semanal.'}</p>
    </fieldset>
  )
}
