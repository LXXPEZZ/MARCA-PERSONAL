import type { ReactNode } from 'react'
import { SKINFOLD_LABELS, ageAt, computeResults, type Sex, type Skinfolds } from '../../lib/bodycomp'
import type { BodyMeasurementDoc } from '../../lib/types'

const nf = (digits: number) => new Intl.NumberFormat('es-ES', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const n1 = nf(1)
const n2 = nf(2)

export function formatISODate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(y, m - 1, d))
}

function Delta({ now, before, unit, goodWhenDown }: { now: number | null; before: number | null; unit: string; goodWhenDown?: boolean }) {
  if (now == null || before == null) return null
  const diff = now - before
  if (Math.abs(diff) < 0.05) return <span className="text-xs text-faint">=</span>
  // El color solo informa de la dirección; no juzga si es bueno o malo salvo en grasa y cintura.
  const tone = goodWhenDown === undefined ? 'text-muted' : (diff < 0) === goodWhenDown ? 'text-success' : 'text-warning'
  return (
    <span className={`text-xs ${tone}`}>
      {diff > 0 ? '+' : '−'}
      {n1.format(Math.abs(diff))} {unit}
    </span>
  )
}

function Stat({ label, value, unit, children }: { label: string; value: string | null; unit?: string; children?: ReactNode }) {
  if (value == null) return null
  return (
    <div className="flex flex-col gap-0.5 rounded-xl bg-surface px-3 py-2.5">
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="flex items-baseline gap-2">
        <span className="text-lg font-bold tabular-nums">
          {value}
          {unit && <span className="ml-0.5 text-sm font-medium text-muted">{unit}</span>}
        </span>
        {children}
      </dd>
    </div>
  )
}

/** Una medición con sus resultados calculados y la diferencia con la anterior. */
export function MeasurementCard({
  m,
  previous,
  sex,
  birthDate,
  actions,
}: {
  m: BodyMeasurementDoc
  previous?: BodyMeasurementDoc
  sex: Sex | null
  birthDate: string
  actions?: ReactNode
}) {
  const age = birthDate ? ageAt(birthDate, m.date) : null
  const r = computeResults(m, sex, age)
  const prevR = previous ? computeResults(previous, sex, birthDate ? ageAt(birthDate, previous.date) : null) : null
  const skinfoldEntries = (Object.keys(SKINFOLD_LABELS) as (keyof Skinfolds)[]).filter((k) => m.skinfolds[k] != null)
  const perimeters: [string, number | null, number | null | undefined][] = [
    ['Cintura', m.waistCm, previous?.waistCm],
    ['Cadera', m.hipCm, previous?.hipCm],
    ['Pecho', m.chestCm, previous?.chestCm],
    ['Brazo', m.armCm, previous?.armCm],
    ['Muslo', m.thighCm, previous?.thighCm],
  ]

  return (
    <article className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-card p-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{formatISODate(m.date)}</h3>
          {previous && <p className="text-xs text-faint">Comparado con {formatISODate(previous.date)}</p>}
        </div>
        {actions}
      </header>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Peso" value={m.weightKg != null ? n1.format(m.weightKg) : null} unit="kg">
          <Delta now={m.weightKg} before={previous?.weightKg ?? null} unit="kg" />
        </Stat>
        <Stat label={`Grasa (${r.method === 'JP7' ? '7 pliegues' : '3 pliegues'})`} value={r.fatPercent != null ? n1.format(r.fatPercent) : null} unit="%">
          <Delta now={r.fatPercent} before={prevR?.fatPercent ?? null} unit="pts" goodWhenDown />
        </Stat>
        <Stat label="Masa magra" value={r.leanMassKg != null ? n1.format(r.leanMassKg) : null} unit="kg">
          <Delta now={r.leanMassKg} before={prevR?.leanMassKg ?? null} unit="kg" goodWhenDown={false} />
        </Stat>
        <Stat label="Masa grasa" value={r.fatMassKg != null ? n1.format(r.fatMassKg) : null} unit="kg">
          <Delta now={r.fatMassKg} before={prevR?.fatMassKg ?? null} unit="kg" goodWhenDown />
        </Stat>
        <Stat label="Grasa (báscula)" value={m.scaleFatPercent != null ? n1.format(m.scaleFatPercent) : null} unit="%">
          <Delta now={m.scaleFatPercent ?? null} before={previous?.scaleFatPercent ?? null} unit="pts" goodWhenDown />
        </Stat>
        <Stat label="Masa muscular (báscula)" value={m.muscleMassKg != null ? n1.format(m.muscleMassKg) : null} unit="kg">
          <Delta now={m.muscleMassKg ?? null} before={previous?.muscleMassKg ?? null} unit="kg" goodWhenDown={false} />
        </Stat>
        <Stat label="IMC" value={r.bmi != null ? n1.format(r.bmi) : null} />
        <Stat label="Cintura / altura" value={r.waistHeight != null ? n2.format(r.waistHeight) : null} />
        <Stat label="Cintura / cadera" value={r.waistHip != null ? n2.format(r.waistHip) : null} />
        <Stat label="Suma de pliegues" value={r.sumSkinfolds != null ? n1.format(r.sumSkinfolds) : null} unit="mm">
          <Delta now={r.sumSkinfolds} before={prevR?.sumSkinfolds ?? null} unit="mm" goodWhenDown />
        </Stat>
      </dl>

      {(perimeters.some(([, v]) => v != null) || skinfoldEntries.length > 0) && (
        <details className="group text-sm">
          <summary className="cursor-pointer select-none text-muted hover:text-fg">Ver medidas tomadas</summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {perimeters.some(([, v]) => v != null) && (
              <dl className="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-3 gap-y-1">
                {perimeters
                  .filter(([, v]) => v != null)
                  .map(([label, v, p]) => (
                    <div key={label} className="contents">
                      <dt className="text-faint">{label}</dt>
                      <dd className="tabular-nums">{n1.format(v as number)} cm</dd>
                      <dd>
                        <Delta now={v} before={p ?? null} unit="cm" goodWhenDown={label === 'Cintura' ? true : undefined} />
                      </dd>
                    </div>
                  ))}
              </dl>
            )}
            {skinfoldEntries.length > 0 && (
              <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
                {skinfoldEntries.map((k) => (
                  <div key={k} className="contents">
                    <dt className="text-faint">{SKINFOLD_LABELS[k]}</dt>
                    <dd className="tabular-nums">{n1.format(m.skinfolds[k] as number)} mm</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </details>
      )}

      {m.notes && <p className="whitespace-pre-line text-sm text-muted">{m.notes}</p>}
      {r.warnings.map((w) => (
        <p key={w} className="text-xs text-warning">
          {w}
        </p>
      ))}
    </article>
  )
}
