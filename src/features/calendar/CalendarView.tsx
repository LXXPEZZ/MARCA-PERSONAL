import { useMemo, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { EMPTY_TEMPLATE, dayInfo, fromISO, monthGrid, saveCalendar, toISO, upcoming, type CalendarSources, type DayInfo } from '../../lib/calendar'
import { mergeImport, parseICS, parsePasted, type ImportResult } from '../../lib/calendarImport'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { COMPETITION_KIND_OPTIONS, DAY_TYPE_OPTIONS, TIME_OPTIONS, WEEKDAYS, label } from '../../lib/nutrition/options'
import { NUTRITION_LIMITS } from '../../lib/nutrition/profile'
import type { Competition, DayType, WeekDay } from '../../lib/nutrition/types'

const TIME_PHRASE: Record<Exclude<WeekDay['time'], '' | 'varies'>, string> = {
  morning: 'por la mañana',
  midday: 'a mediodía',
  afternoon: 'por la tarde',
  evening: 'por la noche',
}

const monthFmt = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' })
const longFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })

/** Color de cada tipo de día (fondo de la marca inferior de la celda y la leyenda). */
const TYPE_STYLE: Record<DayType, string> = {
  rest: 'bg-line',
  light: 'bg-accent/45',
  intense: 'bg-accent',
  competition: 'bg-warning',
}

/**
 * Calendario mensual: tipo de día (semana tipo), competiciones, entrenos hechos y semana de la rutina.
 * Con `editable` (la propia persona) se cambian la semana tipo y las competiciones; el entrenador solo lo ve.
 */
export function CalendarView({ uid, sources, editable, who }: { uid: string; sources: CalendarSources; editable: boolean; who?: string }) {
  const today = toISO(new Date())
  const [cursor, setCursor] = useState(() => {
    const d = new Date()
    return { y: d.getFullYear(), m: d.getMonth() }
  })
  const [selected, setSelected] = useState(today)
  const grid = useMemo(() => monthGrid(cursor.y, cursor.m), [cursor])
  const info = (iso: string) => dayInfo(iso, sources)
  const move = (delta: number) =>
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1)
      return { y: d.getFullYear(), m: d.getMonth() }
    })
  const next = upcoming(sources.competitions, today)

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-4 !p-3 sm:!p-5">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => move(-1)} aria-label="Mes anterior" className="grid h-10 w-10 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fg">
            <Icon name="back" size={20} />
          </button>
          <h2 className="flex-1 text-center font-display text-lg font-bold first-letter:uppercase">{monthFmt.format(new Date(cursor.y, cursor.m, 1))}</h2>
          <button type="button" onClick={() => move(1)} aria-label="Mes siguiente" className="grid h-10 w-10 rotate-180 place-items-center rounded-lg text-muted hover:bg-raised hover:text-fg">
            <Icon name="back" size={20} />
          </button>
        </div>
        {(cursor.y !== new Date().getFullYear() || cursor.m !== new Date().getMonth()) && (
          <button
            type="button"
            className="-mt-2 self-center text-sm font-medium text-accent hover:underline"
            onClick={() => {
              const d = new Date()
              setCursor({ y: d.getFullYear(), m: d.getMonth() })
              setSelected(today)
            }}
          >
            Volver a hoy
          </button>
        )}

        <div role="grid" aria-label="Calendario del mes" className="flex flex-col gap-1">
          <div role="row" className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-faint">
            {WEEKDAYS.map((d) => (
              <span key={d} role="columnheader" aria-label={d}>
                {d.slice(0, 1)}
              </span>
            ))}
          </div>
          {grid.map((week) => (
            <div key={toISO(week[0])} role="row" className="grid grid-cols-7 gap-1">
              {week.map((d) => {
                const iso = toISO(d)
                const i = info(iso)
                const outside = d.getMonth() !== cursor.m
                const done = i.sessions.length
                return (
                  <button
                    key={iso}
                    type="button"
                    role="gridcell"
                    aria-selected={selected === iso}
                    aria-label={`${longFmt.format(d)}: ${label(DAY_TYPE_OPTIONS, i.type).toLowerCase()}${i.team ? ', con el equipo' : ''}${i.competition ? `, competición ${i.competition.name}` : ''}${done ? `, ${done} entreno${done > 1 ? 's' : ''} hecho${done > 1 ? 's' : ''}` : ''}`}
                    onClick={() => setSelected(iso)}
                    className={`relative flex aspect-square min-h-11 flex-col items-center justify-between rounded-lg border p-1 text-sm transition-colors sm:aspect-auto sm:h-20 ${
                      selected === iso ? 'border-accent bg-accent-soft' : 'border-transparent hover:bg-raised'
                    } ${outside ? 'opacity-40' : ''}`}
                  >
                    <span className={`grid h-6 w-6 place-items-center rounded-full text-xs tabular-nums ${iso === today ? 'bg-accent-strong font-bold text-on-accent' : ''}`}>{d.getDate()}</span>
                    <span className="flex h-3 items-center gap-0.5" aria-hidden="true">
                      {i.competition && <Icon name="target" size={12} className="text-warning" />}
                      {i.team && <Icon name="users" size={12} className="text-accent" />}
                      {done > 0 && <Icon name="check" size={12} className="text-success" />}
                    </span>
                    <span aria-hidden="true" className={`h-1 w-full rounded-full ${TYPE_STYLE[i.type]}`} />
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        <ul className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted" aria-label="Leyenda">
          {DAY_TYPE_OPTIONS.map(([t, l]) => (
            <li key={t} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`h-1.5 w-4 rounded-full ${TYPE_STYLE[t]}`} /> {l}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <Icon name="check" size={12} className="text-success" /> Entreno hecho
          </li>
          <li className="flex items-center gap-1.5">
            <Icon name="target" size={12} className="text-warning" /> Competición apuntada
          </li>
          <li className="flex items-center gap-1.5">
            <Icon name="users" size={12} className="text-accent" /> Con el equipo
          </li>
        </ul>
      </Card>

      <DayPanel key={selected} info={info(selected)} uid={uid} sources={sources} editable={editable} who={who} />

      <Card className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-bold">Próximas competiciones</h2>
        {next.length ? (
          <ul className="flex flex-col divide-y divide-line">
            {next.map((c) => {
              const days = Math.round((fromISO(c.date).getTime() - fromISO(today).getTime()) / 86400000)
              return (
                <li key={`${c.date}-${c.name}`} className="flex items-center justify-between gap-3 py-2.5">
                  <button
                    type="button"
                    className="min-w-0 text-left hover:text-accent"
                    onClick={() => {
                      const d = fromISO(c.date)
                      setCursor({ y: d.getFullYear(), m: d.getMonth() })
                      setSelected(c.date)
                    }}
                  >
                    <span className="block font-medium">{c.name || label(COMPETITION_KIND_OPTIONS, c.kind)}</span>
                    <span className="block text-xs text-faint first-letter:uppercase">
                      {longFmt.format(fromISO(c.date))}
                      {c.time ? ` · ${c.time}` : ''}
                    </span>
                  </button>
                  <span className="shrink-0 rounded-full bg-raised px-2.5 py-1 text-xs font-semibold">{days === 0 ? 'Hoy' : days === 1 ? 'Mañana' : `En ${days} días`}</span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-sm text-faint">{editable ? 'No tienes competiciones apuntadas. Elige un día y añádela.' : `${who ?? 'No'} tiene competiciones apuntadas.`}</p>
        )}
      </Card>

      {editable && <ImportCard uid={uid} sources={sources} />}

      {editable ? (
        <TemplateEditor uid={uid} sources={sources} />
      ) : (
        <Card className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-bold">Semana tipo</h2>
          {sources.week ? (
            <ul className="grid gap-1 text-sm sm:grid-cols-7">
              {sources.week.map((d, i) => (
                <li key={WEEKDAYS[i]} className="flex items-center justify-between gap-2 rounded-lg bg-raised px-3 py-2 sm:flex-col sm:items-start">
                  <span className="font-medium">{WEEKDAYS[i]}</span>
                  <span className="text-muted">
                    {label(DAY_TYPE_OPTIONS, d.type)}
                    {d.time ? ` · ${label(TIME_OPTIONS, d.time).toLowerCase()}` : ''}
                    {d.team && d.type !== 'rest' ? ' · con el equipo' : ''}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-faint">Todavía no ha indicado su semana tipo.</p>
          )}
        </Card>
      )}
    </div>
  )
}

function DayPanel({ info, uid, sources, editable, who }: { info: DayInfo; uid: string; sources: CalendarSources; editable: boolean; who?: string }) {
  const [name, setName] = useState('')
  const [kind, setKind] = useState<Competition['kind']>('match')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const today = toISO(new Date())

  async function saveCompetitions(list: Competition[]) {
    setBusy(true)
    setFailure('')
    try {
      await saveCalendar(db, uid, sources.week ?? EMPTY_TEMPLATE, list)
      setName('')
    } catch (err) {
      setFailure(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">{info.date === today ? 'Hoy' : 'Día elegido'}</p>
        <h2 className="mt-1 font-display text-xl font-bold first-letter:uppercase">{longFmt.format(fromISO(info.date))}</h2>
        <p className="mt-0.5 text-sm text-muted">
          {info.competition ? 'Día de competición' : `Día ${label(DAY_TYPE_OPTIONS, info.type).toLowerCase()}`}
          {info.team ? ' · entreno con el equipo' : ''}
          {info.time && !info.competition && info.time !== 'varies' ? ` · ${TIME_PHRASE[info.time]}` : ''}
        </p>
      </div>

      {info.programWeeks.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl bg-raised px-4 py-3 text-sm">
          <Icon name="clipboard" size={18} className="mt-0.5 shrink-0 text-accent" />
          <span>
            <span className="block text-xs text-faint">Rutina de esa semana</span>
            {info.programWeeks.join(' · ')}
          </span>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Entrenamientos hechos</h3>
        {info.sessions.length ? (
          <ul className="flex flex-col gap-1">
            {info.sessions.map((s) => (
              <li key={s.id} className="flex items-center gap-2 text-sm">
                <Icon name="check" size={16} className="shrink-0 text-success" />
                <span className="min-w-0">
                  {s.title || 'Entrenamiento'}
                  <span className="text-faint">
                    {' '}
                    · {s.startedAt.toDate().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · {s.exercises.length} ejercicio{s.exercises.length === 1 ? '' : 's'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-faint">{info.date > today ? 'Día por llegar.' : 'Ninguno registrado.'}</p>
        )}
      </div>

      {info.competition && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3">
          <span className="flex min-w-0 items-center gap-2">
            <Icon name="target" size={18} className="shrink-0 text-warning" />
            <span className="min-w-0">
              <span className="block font-semibold">{info.competition.name || 'Competición'}</span>
              <span className="block text-xs text-muted">
                {label(COMPETITION_KIND_OPTIONS, info.competition.kind)}
                {info.competition.time ? ` · ${info.competition.time}` : ''}
              </span>
            </span>
          </span>
          {editable && (
            <Button variant="ghost" size="sm" loading={busy} onClick={() => saveCompetitions(sources.competitions.filter((c) => c.date !== info.date))}>
              Quitar
            </Button>
          )}
        </div>
      )}

      {editable && !info.competition && (
        <form
          className="flex flex-col gap-2 rounded-xl border border-line p-4"
          onSubmit={(e) => {
            e.preventDefault()
            void saveCompetitions([...sources.competitions, { date: info.date, name: name.trim(), kind }])
          }}
        >
          <p className="text-sm font-semibold">Añadir una competición este día</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs text-faint">
              Nombre
              <input
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej.: Liga, jornada 15"
                className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-fg placeholder:text-faint focus:border-accent focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-faint">
              Tipo
              <select value={kind} onChange={(e) => setKind(e.target.value as Competition['kind'])} className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-fg focus:border-accent focus:outline-none">
                {COMPETITION_KIND_OPTIONS.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" variant="secondary" loading={busy} disabled={!name.trim()}>
              <Icon name="plus" size={16} /> Añadir
            </Button>
          </div>
          <p className="text-xs text-faint">Nutrición la tendrá en cuenta: más hidratos los días antes y ese día.</p>
        </form>
      )}
      {!editable && !info.competition && info.date >= today && <p className="text-xs text-faint">{who ?? 'Tu cliente'} apunta sus competiciones desde su calendario.</p>}
      {failure && <Notice tone="error">{failure}</Notice>}
    </Card>
  )
}

function TemplateEditor({ uid, sources }: { uid: string; sources: CalendarSources }) {
  const [draft, setDraft] = useState<WeekDay[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const week = draft ?? sources.week ?? EMPTY_TEMPLATE
  const set = (i: number, patch: Partial<WeekDay>) => {
    setMessage(null)
    setDraft(week.map((d, j) => (j === i ? { ...d, ...patch } : d)))
  }

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="font-display text-lg font-bold">Tu semana tipo</h2>
        <p className="text-sm text-muted">Qué días entrenas, cómo de fuerte y cuáles con tu equipo. Se repite cada semana en el calendario y Nutrición ajusta tus calorías e hidratos a cada día.</p>
      </div>
      <ul className="flex flex-col divide-y divide-line">
        {week.map((d, i) => (
          <li key={WEEKDAYS[i]} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center">
            <span className="flex items-center justify-between gap-2 sm:w-24 sm:shrink-0">
              <span className="text-sm font-medium">{WEEKDAYS[i]}</span>
            </span>
            <div role="radiogroup" aria-label={`Tipo de día del ${WEEKDAYS[i].toLowerCase()}`} className="grid flex-1 grid-cols-4 gap-1">
              {DAY_TYPE_OPTIONS.map(([t, l]) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={d.type === t}
                  onClick={() => set(i, { type: t })}
                  aria-label={l}
                  className={`h-9 truncate rounded-lg border px-1 text-xs sm:text-sm ${d.type === t ? 'border-accent bg-accent-strong font-semibold text-on-accent' : 'border-line hover:border-faint'}`}
                >
                  {t === 'competition' ? 'Compite' : l}
                </button>
              ))}
            </div>
            {d.type !== 'rest' && (
              <button
                type="button"
                role="switch"
                aria-checked={!!d.team}
                onClick={() => set(i, { team: !d.team })}
                className={`flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs sm:text-sm ${d.team ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line text-muted hover:border-faint'}`}
              >
                <Icon name="users" size={14} /> Con el equipo
              </button>
            )}
            {d.type !== 'rest' && (
              <select
                value={d.time}
                aria-label={`Hora del entreno del ${WEEKDAYS[i].toLowerCase()}`}
                onChange={(e) => set(i, { time: e.target.value as WeekDay['time'] })}
                className="h-9 rounded-lg border border-line bg-surface px-2 text-sm focus:border-accent focus:outline-none"
              >
                {TIME_OPTIONS.map(([t, l]) => (
                  <option key={t} value={t}>
                    {l}
                  </option>
                ))}
              </select>
            )}
          </li>
        ))}
      </ul>
      {draft && (
        <div className="flex flex-wrap gap-2">
          <Button
            loading={busy}
            onClick={async () => {
              setBusy(true)
              setMessage(null)
              try {
                await saveCalendar(db, uid, draft, sources.competitions)
                setDraft(null)
                setMessage({ tone: 'success', text: 'Semana guardada.' })
              } catch (err) {
                setMessage({ tone: 'error', text: errorMessage(err) })
              } finally {
                setBusy(false)
              }
            }}
          >
            Guardar semana
          </Button>
          <Button variant="ghost" onClick={() => setDraft(null)}>
            Deshacer
          </Button>
        </div>
      )}
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </Card>
  )
}

const MAX_ICS_BYTES = 1_000_000

/** Importar partidos de un archivo .ics o de una lista pegada (p. ej. copiada de la web de la federación). */
function ImportCard({ uid, sources }: { uid: string; sources: CalendarSources }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [kind, setKind] = useState<Competition['kind']>('match')
  const [found, setFound] = useState<{ result: ImportResult; total: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'success' | 'info'; text: string } | null>(null)

  const review = (list: Competition[]) => {
    setMessage(null)
    if (!list.length) {
      setFound(null)
      setMessage({ tone: 'error', text: 'No he encontrado ningún partido con fecha. Revisa el archivo o que cada línea tenga una fecha (06/12/2026).' })
      return
    }
    setFound({ result: mergeImport(sources.competitions, list, toISO(new Date())), total: list.length })
  }

  async function readFile(file: File) {
    if (file.size > MAX_ICS_BYTES) {
      setMessage({ tone: 'error', text: 'El archivo es demasiado grande (máximo 1 MB).' })
      return
    }
    const content = await file.text()
    if (!content.includes('BEGIN:VCALENDAR')) {
      setMessage({ tone: 'error', text: 'Ese archivo no es un calendario (.ics).' })
      return
    }
    review(parseICS(content, kind))
  }

  async function add() {
    if (!found?.result.added.length) return
    setBusy(true)
    setMessage(null)
    try {
      await saveCalendar(db, uid, sources.week ?? EMPTY_TEMPLATE, [...sources.competitions, ...found.result.added])
      const n = found.result.added.length
      setMessage({ tone: 'success', text: `${n} ${n === 1 ? 'partido añadido' : 'partidos añadidos'} al calendario.` })
      setFound(null)
      setText('')
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  const r = found?.result
  const skipped = r
    ? [
        r.duplicates && `${r.duplicates} ya ${r.duplicates === 1 ? 'estaba apuntado' : 'estaban apuntados'} ese día`,
        r.past && `${r.past} ya ${r.past === 1 ? 'ha pasado' : 'han pasado'}`,
        r.overLimit && `${r.overLimit} no ${r.overLimit === 1 ? 'cabe' : 'caben'} (máximo ${NUTRITION_LIMITS.competitions} próximas)`,
      ].filter(Boolean)
    : []

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">Importar partidos</h2>
          <p className="text-sm text-muted">Añade de golpe el calendario de tu liga o de tu club, sin apuntarlos uno a uno.</p>
        </div>
        {!open && (
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            Importar
          </Button>
        )}
      </div>

      {open && (
        <>
          <label className="flex flex-col gap-1 text-xs text-faint">
            Tipo de lo que importas
            <select value={kind} onChange={(e) => setKind(e.target.value as Competition['kind'])} className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-fg focus:border-accent focus:outline-none sm:w-60">
              {COMPETITION_KIND_OPTIONS.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-2 rounded-xl border border-line p-4">
            <p className="text-sm font-semibold">Desde un archivo de calendario (.ics)</p>
            <p className="text-xs text-faint">Si tu club, tu federación o una app te deja «exportar» o «añadir al calendario», descarga el archivo .ics y elígelo aquí.</p>
            <input
              type="file"
              accept=".ics,text/calendar"
              aria-label="Archivo de calendario .ics"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) void readFile(file)
              }}
              className="text-sm text-muted file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-raised file:px-4 file:font-medium file:text-fg"
            />
          </div>

          <div className="flex flex-col gap-2 rounded-xl border border-line p-4">
            <label htmlFor="import-text" className="text-sm font-semibold">
              O pega la lista
            </label>
            <p className="text-xs text-faint">Copia los partidos de la web de la federación y pégalos. Una línea por partido, con la fecha y, si quieres, la hora.</p>
            <textarea
              id="import-text"
              value={text}
              rows={5}
              maxLength={20000}
              onChange={(e) => setText(e.target.value)}
              placeholder={'13/12/2026 17:00 CF Rival - Mi equipo\n20/12/2026 12:30 Mi equipo - UE Ejemplo'}
              className="rounded-xl border border-line bg-surface px-3 py-2 text-base text-fg placeholder:text-faint focus:border-accent focus:outline-none"
            />
            <Button variant="secondary" className="self-start" disabled={!text.trim()} onClick={() => review(parsePasted(text, kind))}>
              Revisar lista
            </Button>
          </div>

          {found && r && (
            <div className="flex flex-col gap-3 rounded-xl bg-raised p-4">
              <p className="text-sm font-semibold">
                {r.added.length ? `${r.added.length} de ${found.total} para añadir` : `Ninguno de los ${found.total} se puede añadir`}
              </p>
              {r.added.length > 0 && (
                <ul className="flex max-h-64 flex-col divide-y divide-line overflow-y-auto text-sm">
                  {r.added.map((c) => (
                    <li key={c.date} className="flex justify-between gap-3 py-2">
                      <span className="min-w-0 truncate">{c.name}</span>
                      <span className="shrink-0 text-faint">
                        {fromISO(c.date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                        {c.time ? ` · ${c.time}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {skipped.length > 0 && <p className="text-xs text-faint">No se añaden: {skipped.join(', ')}.</p>}
              <div className="flex flex-wrap gap-2">
                {r.added.length > 0 && (
                  <Button loading={busy} onClick={add}>
                    Añadir {r.added.length} al calendario
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setFound(null)}>
                  Cancelar
                </Button>
              </div>
            </div>
          )}
          {message && <Notice tone={message.tone}>{message.text}</Notice>}
          <p className="text-xs text-faint">
            La app no se conecta sola a la federación: no tiene un servicio público para ello. Si cambia un horario, quita el partido de ese día y vuelve a añadirlo.
          </p>
        </>
      )}
      {!open && message && <Notice tone={message.tone}>{message.text}</Notice>}
    </Card>
  )
}
