import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { BLOCK_TYPES, countExercises, currentWeekIndex, exerciseLabel, prescription, type ProgramDay, type ProgramDoc } from '../../lib/programs'
import type { WithId } from '../../lib/types'

/** Lo que ve el cliente: su rutina activa, la semana que le toca y un botón para empezar cada día. */
export function ClientProgramView({
  programs,
  onStart,
  disabled,
}: {
  programs: WithId<ProgramDoc>[]
  onStart: (program: WithId<ProgramDoc>, weekIndex: number, day: ProgramDay) => void
  disabled: boolean
}) {
  const [programId, setProgramId] = useState(programs[0].id)
  const program = programs.find((p) => p.id === programId) ?? programs[0]
  const current = currentWeekIndex(program)
  const [weekIdx, setWeekIdx] = useState<number | null>(null)
  const wi = Math.min(weekIdx ?? current, program.weeks.length - 1)
  const week = program.weeks[wi]

  return (
    <div className="flex flex-col gap-4">
      {programs.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Tus rutinas">
          {programs.map((p) => (
            <button
              key={p.id}
              aria-pressed={p.id === program.id}
              onClick={() => {
                setProgramId(p.id)
                setWeekIdx(null)
              }}
              className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium ${p.id === program.id ? 'bg-fg text-bg' : 'bg-raised text-muted'}`}
            >
              {p.name}
            </button>
          ))}
        </div>
      )}
      <div>
        <h2 className="text-xl font-bold">{program.name}</h2>
        {program.goal && <p className="text-sm text-muted">{program.goal}</p>}
      </div>
      {program.weeks.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Semanas">
          {program.weeks.map((w, i) => (
            <button
              key={w.id}
              role="tab"
              aria-selected={i === wi}
              onClick={() => setWeekIdx(i)}
              className={`relative h-9 shrink-0 rounded-full px-4 text-sm font-medium ${i === wi ? 'bg-accent-strong text-white' : 'bg-raised text-muted'}`}
            >
              {w.name}
              {i === current && program.startDate && <span className="ml-1.5 text-xs opacity-80">· ahora</span>}
            </button>
          ))}
        </div>
      )}
      {(week.notes || program.notes) && (
        <p className="whitespace-pre-line rounded-xl bg-accent-soft px-4 py-3 text-sm">{[week.notes, program.notes].filter(Boolean).join('\n')}</p>
      )}
      <ol className="flex flex-col gap-3">
        {week.days.map((d) => (
          <li key={d.id}>
            <DayPreview day={d} onStart={() => onStart(program, wi, d)} disabled={disabled} />
          </li>
        ))}
      </ol>
    </div>
  )
}

function DayPreview({ day, onStart, disabled }: { day: ProgramDay; onStart: () => void; disabled: boolean }) {
  const [open, setOpen] = useState(false)
  const n = countExercises(day)
  return (
    <Card className="flex flex-col gap-3 p-4">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{day.name}</span>
          <span className="block text-sm text-muted">
            {n} {n === 1 ? 'ejercicio' : 'ejercicios'}
            {day.notes && ` · ${day.notes}`}
          </span>
        </span>
        <Icon name={open ? 'up' : 'down'} size={18} className="text-muted" />
      </button>
      {open && (
        <ol className="flex flex-col gap-2 border-t border-line pt-3">
          {day.blocks.map((b, bi) => (
            <li key={b.id} className="flex flex-col gap-1.5">
              {b.exercises.length > 1 && (
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-faint">
                  {BLOCK_TYPES[b.type]}
                  {b.rounds && ` · ${b.rounds} ${b.type === 'emom' || b.type === 'amrap' ? 'min' : 'vueltas'}`}
                </p>
              )}
              {b.exercises.map((e, ei) => (
                <div key={e.id} className="flex gap-3 text-sm">
                  <span className="w-7 shrink-0 font-display font-bold text-accent">{exerciseLabel(bi, ei, b)}</span>
                  <span className="min-w-0">
                    <span className="block font-medium">{e.name}</span>
                    <span className="block text-muted">{prescription(e)}</span>
                  </span>
                </div>
              ))}
            </li>
          ))}
        </ol>
      )}
      <Button block onClick={onStart} disabled={disabled || n === 0}>
        <Icon name="play" size={16} /> Empezar {day.name}
      </Button>
    </Card>
  )
}
