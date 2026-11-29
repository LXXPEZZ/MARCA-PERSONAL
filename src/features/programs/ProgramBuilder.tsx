import { useId, useState, type ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { Icon, type IconName } from '../../components/ui/Icon'
import {
  BLOCK_TYPES,
  LIMITS,
  METHODS,
  cloneBlock,
  cloneDay,
  cloneWeek,
  countExercises,
  emptyBlock,
  emptyDay,
  emptyExercise,
  emptyWeek,
  exerciseLabel,
  move,
  prescription,
  type BlockType,
  type Method,
  type ProgramBlock,
  type ProgramDay,
  type ProgramExercise,
  type ProgramInput,
} from '../../lib/programs'
import { LibraryPicker } from '../library/LibraryPicker'

export type Mutate = (fn: (p: ProgramInput) => void) => void

const smallInput =
  'h-10 rounded-lg border border-line bg-surface px-3 text-sm text-fg placeholder:text-faint focus:border-accent focus:outline-none'

function IconButton({ icon, label, onClick, disabled, danger, flip }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean; danger?: boolean; flip?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`rounded-lg p-2 text-muted transition-colors hover:bg-raised disabled:opacity-30 disabled:hover:bg-transparent ${danger ? 'hover:text-danger' : 'hover:text-fg'}`}
    >
      <Icon name={icon} size={17} className={flip ? 'rotate-180' : ''} />
    </button>
  )
}

function Mini({ label, value, onChange, placeholder, className = '' }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-xs font-medium text-faint">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${smallInput} w-full`} />
    </label>
  )
}

/** Semanas como pestañas y, debajo, los días de la semana elegida. */
export function ProgramBuilder({ program, mutate, trainerId }: { program: ProgramInput; mutate: Mutate; trainerId: string }) {
  const [weekIdx, setWeekIdx] = useState(0)
  const wi = Math.min(weekIdx, program.weeks.length - 1)
  const week = program.weeks[wi]
  const canAddWeek = program.weeks.length < LIMITS.weeks

  return (
    <section className="flex flex-col gap-4" aria-label="Semanas">
      <div className="flex items-center gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Semanas">
        {program.weeks.map((w, i) => (
          <button
            key={w.id}
            role="tab"
            aria-selected={i === wi}
            onClick={() => setWeekIdx(i)}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-medium transition-colors ${i === wi ? 'bg-fg text-bg' : 'bg-raised text-muted hover:text-fg'}`}
          >
            {w.name}
          </button>
        ))}
        <button
          type="button"
          disabled={!canAddWeek}
          onClick={() => {
            mutate((p) => p.weeks.push(cloneWeek(week, `Semana ${p.weeks.length + 1}`)))
            setWeekIdx(program.weeks.length)
          }}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-dashed border-line px-4 text-sm text-muted hover:text-fg disabled:opacity-40"
        >
          <Icon name="copy" size={15} /> Duplicar semana
        </button>
        <button
          type="button"
          disabled={!canAddWeek}
          onClick={() => {
            mutate((p) => p.weeks.push(emptyWeek(p.weeks.length + 1)))
            setWeekIdx(program.weeks.length)
          }}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-dashed border-line px-4 text-sm text-muted hover:text-fg disabled:opacity-40"
        >
          <Icon name="plus" size={15} /> Semana vacía
        </button>
      </div>

      <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <Mini
            label="Nombre de la semana"
            value={week.name}
            onChange={(v) => mutate((p) => void (p.weeks[wi].name = v))}
            className="min-w-40 flex-1"
          />
          <div className="flex">
            <IconButton icon="back" label="Mover semana antes" disabled={wi === 0} onClick={() => { mutate((p) => void (p.weeks = move(p.weeks, wi, -1))); setWeekIdx(wi - 1) }} />
            <IconButton icon="back" flip label="Mover semana después" disabled={wi === program.weeks.length - 1} onClick={() => { mutate((p) => void (p.weeks = move(p.weeks, wi, 1))); setWeekIdx(wi + 1) }} />
            <IconButton
              icon="trash"
              label="Quitar semana"
              danger
              disabled={program.weeks.length === 1}
              onClick={() => {
                mutate((p) => void p.weeks.splice(wi, 1))
                setWeekIdx(Math.max(0, wi - 1))
              }}
            />
          </div>
        </div>
        <Mini
          label="Notas de la semana (descarga, test, foco…)"
          value={week.notes}
          onChange={(v) => mutate((p) => void (p.weeks[wi].notes = v))}
          placeholder="Opcional"
        />
      </div>

      <ol className="flex flex-col gap-4">
        {week.days.map((d, di) => (
          <li key={d.id}>
            <DayCard day={d} wi={wi} di={di} dayCount={week.days.length} mutate={mutate} trainerId={trainerId} />
          </li>
        ))}
      </ol>
      {week.days.length < LIMITS.days && (
        <Button variant="secondary" onClick={() => mutate((p) => void p.weeks[wi].days.push(emptyDay(p.weeks[wi].days.length + 1)))}>
          <Icon name="plus" size={18} /> Añadir día
        </Button>
      )}
    </section>
  )
}

function DayCard({ day, wi, di, dayCount, mutate, trainerId }: { day: ProgramDay; wi: number; di: number; dayCount: number; mutate: Mutate; trainerId: string }) {
  const [open, setOpen] = useState(true)
  const upd = (fn: (d: ProgramDay) => void) => mutate((p) => fn(p.weeks[wi].days[di]))
  const n = countExercises(day)

  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-card">
      <div className="flex items-center gap-2 p-3 sm:p-4">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={open ? `Plegar ${day.name}` : `Desplegar ${day.name}`}
          className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg"
        >
          <Icon name={open ? 'up' : 'down'} size={18} />
        </button>
        <input
          value={day.name}
          onChange={(e) => upd((d) => void (d.name = e.target.value))}
          aria-label="Nombre del día"
          className="h-10 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 font-display text-lg font-bold hover:border-line focus:border-accent focus:outline-none"
        />
        <span className="hidden shrink-0 text-sm text-faint sm:inline">
          {n} {n === 1 ? 'ejercicio' : 'ejercicios'}
        </span>
        <div className="flex shrink-0">
          <IconButton icon="up" label={`Subir ${day.name}`} disabled={di === 0} onClick={() => mutate((p) => void (p.weeks[wi].days = move(p.weeks[wi].days, di, -1)))} />
          <IconButton icon="down" label={`Bajar ${day.name}`} disabled={di === dayCount - 1} onClick={() => mutate((p) => void (p.weeks[wi].days = move(p.weeks[wi].days, di, 1)))} />
          <IconButton
            icon="copy"
            label={`Duplicar ${day.name}`}
            disabled={dayCount >= LIMITS.days}
            onClick={() => mutate((p) => void p.weeks[wi].days.splice(di + 1, 0, cloneDay(day, `${day.name} (copia)`)))}
          />
          <IconButton icon="trash" label={`Quitar ${day.name}`} danger onClick={() => mutate((p) => void p.weeks[wi].days.splice(di, 1))} />
        </div>
      </div>
      {open && (
        <div className="flex flex-col gap-3 border-t border-line p-3 sm:p-4">
          <Mini label="Notas del día" value={day.notes} onChange={(v) => upd((d) => void (d.notes = v))} placeholder="Calentamiento, foco de la sesión…" />
          {day.blocks.map((b, bi) => (
            <BlockCard key={b.id} block={b} bi={bi} blockCount={day.blocks.length} path={[wi, di]} mutate={mutate} trainerId={trainerId} />
          ))}
          {day.blocks.length < LIMITS.blocks && <AddBlock onAdd={(type) => upd((d) => void d.blocks.push(emptyBlock(type)))} />}
        </div>
      )}
    </div>
  )
}

function AddBlock({ onAdd }: { onAdd: (t: BlockType) => void }) {
  const [type, setType] = useState<BlockType>('single')
  const id = useId()
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line p-3">
      <label className="sr-only" htmlFor={id}>
        Tipo del nuevo bloque
      </label>
      <select id={id} value={type} onChange={(e) => setType(e.target.value as BlockType)} className={`${smallInput} min-w-0 flex-1`}>
        {(Object.keys(BLOCK_TYPES) as BlockType[]).map((k) => (
          <option key={k} value={k}>
            {BLOCK_TYPES[k]}
          </option>
        ))}
      </select>
      <Button variant="secondary" onClick={() => onAdd(type)}>
        <Icon name="plus" size={18} /> Añadir bloque
      </Button>
    </div>
  )
}

function BlockCard({
  block,
  bi,
  blockCount,
  path,
  mutate,
  trainerId,
}: {
  block: ProgramBlock
  bi: number
  blockCount: number
  path: [number, number]
  mutate: Mutate
  trainerId: string
}) {
  const [wi, di] = path
  const [picking, setPicking] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const updDay = (fn: (d: ProgramDay) => void) => mutate((p) => fn(p.weeks[wi].days[di]))
  const upd = (fn: (b: ProgramBlock) => void) => updDay((d) => fn(d.blocks[bi]))
  const grouped = block.type !== 'single' && block.type !== 'warmup' && block.type !== 'cooldown'
  const full = block.exercises.length >= LIMITS.exercises

  function add(e: ProgramExercise) {
    upd((b) => void b.exercises.push(e))
    setEditing(e.id)
  }

  return (
    <div className="rounded-xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-2 p-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent-soft font-display text-sm font-bold text-accent">
          {String.fromCharCode(65 + (bi % 26))}
        </span>
        <label className="sr-only" htmlFor={`tipo-${block.id}`}>
          Tipo de bloque
        </label>
        <select
          id={`tipo-${block.id}`}
          value={block.type}
          onChange={(e) => upd((b) => void (b.type = e.target.value as BlockType))}
          className={`${smallInput} min-w-36 flex-1 sm:flex-none`}
        >
          {(Object.keys(BLOCK_TYPES) as BlockType[]).map((k) => (
            <option key={k} value={k}>
              {BLOCK_TYPES[k]}
            </option>
          ))}
        </select>
        {grouped && (
          <>
            <input
              value={block.rounds}
              onChange={(e) => upd((b) => void (b.rounds = e.target.value))}
              placeholder={block.type === 'emom' || block.type === 'amrap' ? 'Minutos' : 'Vueltas'}
              aria-label="Vueltas o minutos del bloque"
              className={`${smallInput} w-24 min-w-0`}
            />
            <input
              value={block.rest}
              onChange={(e) => upd((b) => void (b.rest = e.target.value))}
              placeholder="Descanso"
              aria-label="Descanso entre vueltas"
              className={`${smallInput} w-28 min-w-0`}
            />
          </>
        )}
        <div className="ml-auto flex">
          <IconButton icon="up" label="Subir bloque" disabled={bi === 0} onClick={() => updDay((d) => void (d.blocks = move(d.blocks, bi, -1)))} />
          <IconButton icon="down" label="Bajar bloque" disabled={bi === blockCount - 1} onClick={() => updDay((d) => void (d.blocks = move(d.blocks, bi, 1)))} />
          <IconButton icon="copy" label="Duplicar bloque" disabled={blockCount >= LIMITS.blocks} onClick={() => updDay((d) => void d.blocks.splice(bi + 1, 0, cloneBlock(block)))} />
          <IconButton icon="trash" label="Quitar bloque" danger onClick={() => updDay((d) => void d.blocks.splice(bi, 1))} />
        </div>
      </div>

      <ul className="flex flex-col border-t border-line">
        {block.exercises.map((e, ei) => (
          <li key={e.id} className="border-b border-line/60 last:border-b-0">
            <ExerciseRow
              exercise={e}
              label={exerciseLabel(bi, ei, block)}
              open={editing === e.id}
              onToggle={() => setEditing(editing === e.id ? null : e.id)}
              onChange={(next) => upd((b) => void (b.exercises[ei] = next))}
              onMove={(dir) => upd((b) => void (b.exercises = move(b.exercises, ei, dir)))}
              onRemove={() => upd((b) => void b.exercises.splice(ei, 1))}
              first={ei === 0}
              last={ei === block.exercises.length - 1}
            />
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-2 p-3">
        {picking ? (
          <LibraryPicker
            trainerId={trainerId}
            onClose={() => setPicking(false)}
            onPick={(lib) => {
              add(emptyExercise({ libraryId: lib.id, name: lib.name, videoUrl: lib.videoUrl, cues: lib.cues }))
              setPicking(false)
            }}
          />
        ) : (
          !full && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => setPicking(true)}>
                <Icon name="dumbbell" size={16} /> Desde la biblioteca
              </Button>
              <Button variant="ghost" size="sm" onClick={() => add(emptyExercise())}>
                <Icon name="plus" size={16} /> Escribir a mano
              </Button>
            </div>
          )
        )}
        {(block.notes || grouped) && (
          <input
            value={block.notes}
            onChange={(e) => upd((b) => void (b.notes = e.target.value))}
            placeholder="Notas del bloque (opcional)"
            aria-label="Notas del bloque"
            className={`${smallInput} w-full`}
          />
        )}
      </div>
    </div>
  )
}

function ExerciseRow({
  exercise: e,
  label,
  open,
  onToggle,
  onChange,
  onMove,
  onRemove,
  first,
  last,
}: {
  exercise: ProgramExercise
  label: string
  open: boolean
  onToggle: () => void
  onChange: (e: ProgramExercise) => void
  onMove: (dir: -1 | 1) => void
  onRemove: () => void
  first: boolean
  last: boolean
}) {
  const set = (k: keyof ProgramExercise) => (v: string) => onChange({ ...e, [k]: v })
  const summary = prescription(e)
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2 px-3 py-2">
        <span className="w-7 shrink-0 font-display text-sm font-bold text-accent">{label}</span>
        <button type="button" onClick={onToggle} aria-expanded={open} className="min-w-0 flex-1 py-1 text-left">
          <span className={`block truncate font-medium ${e.name ? '' : 'text-faint'}`}>{e.name || 'Ejercicio sin nombre'}</span>
          <span className="block truncate text-xs text-muted">{summary || 'Toca para poner series, reps, carga…'}</span>
        </button>
        {e.videoUrl && <Icon name="play" size={14} className="shrink-0 text-accent" />}
        <div className="flex shrink-0">
          <IconButton icon="up" label={`Subir ${e.name || 'ejercicio'}`} disabled={first} onClick={() => onMove(-1)} />
          <IconButton icon="down" label={`Bajar ${e.name || 'ejercicio'}`} disabled={last} onClick={() => onMove(1)} />
          <IconButton icon="trash" label={`Quitar ${e.name || 'ejercicio'}`} danger onClick={onRemove} />
        </div>
      </div>
      {open && (
        <div className="grid grid-cols-2 gap-3 bg-card/60 px-3 pb-4 pt-2 sm:grid-cols-4">
          <Mini label="Ejercicio" value={e.name} onChange={set('name')} className="col-span-2 sm:col-span-4" />
          <Mini label="Series" value={e.sets} onChange={set('sets')} placeholder="4" />
          <Mini label="Repeticiones" value={e.reps} onChange={set('reps')} placeholder="8-10" />
          <Mini label="Carga" value={e.load} onChange={set('load')} placeholder="80 kg · 75 %" />
          <Mini label="Descanso" value={e.rest} onChange={set('rest')} placeholder="90 s" />
          <Mini label="RIR" value={e.rir} onChange={set('rir')} placeholder="2" />
          <Mini label="RPE" value={e.rpe} onChange={set('rpe')} placeholder="8" />
          <Mini label="Tempo" value={e.tempo} onChange={set('tempo')} placeholder="3-1-1-0" />
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-faint">Método</span>
            <select aria-label="Método" value={e.method} onChange={(ev) => onChange({ ...e, method: ev.target.value as Method })} className={`${smallInput} w-full`}>
              {(Object.keys(METHODS) as Method[]).map((k) => (
                <option key={k} value={k}>
                  {METHODS[k]}
                </option>
              ))}
            </select>
          </label>
          <Mini label="Duración" value={e.duration} onChange={set('duration')} placeholder="30 s" />
          <Mini label="Distancia" value={e.distance} onChange={set('distance')} placeholder="20 m" />
          <Mini label="Velocidad" value={e.speed} onChange={set('speed')} placeholder="0,8 m/s" />
          <Mini label="Vídeo (YouTube o Vimeo)" value={e.videoUrl} onChange={set('videoUrl')} placeholder="https://…" />
          <Mini label="Indicaciones técnicas" value={e.cues} onChange={set('cues')} className="col-span-2" />
          <Mini label="Notas para el cliente" value={e.notes} onChange={set('notes')} className="col-span-2" />
          <div className="col-span-2 flex justify-end sm:col-span-4">
            <Button size="sm" variant="secondary" onClick={onToggle}>
              <Icon name="check" size={16} /> Listo
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export function SelectField<K extends string>({
  label,
  value,
  options,
  onChange,
  id,
}: {
  label: string
  value: K
  options: Record<K, ReactNode>
  onChange: (v: K) => void
  id: string
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as K)}
        className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base focus:border-accent focus:outline-none"
      >
        {(Object.keys(options) as K[]).map((k) => (
          <option key={k} value={k}>
            {options[k]}
          </option>
        ))}
      </select>
    </div>
  )
}
