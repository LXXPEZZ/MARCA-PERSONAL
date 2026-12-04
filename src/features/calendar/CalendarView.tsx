import { useMemo, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { EMPTY_TEMPLATE, dayInfo, fromISO, monthGrid, saveCalendar, toISO, upcoming, type CalendarSources, type DayInfo } from '../../lib/calendar'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { COMPETITION_KIND_OPTIONS, DAY_TYPE_OPTIONS, TIME_OPTIONS, WEEKDAYS, label } from '../../lib/nutrition/options'
import type { Competition, DayType, WeekDay } from '../../lib/nutrition/types'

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
                    aria-label={`${longFmt.format(d)}: ${label(DAY_TYPE_OPTIONS, i.type).toLowerCase()}${i.competition ? `, competición ${i.competition.name}` : ''}${done ? `, ${done} entreno${done > 1 ? 's' : ''} hecho${done > 1 ? 's' : ''}` : ''}`}
                    onClick={() => setSelected(iso)}
                    className={`relative flex aspect-square min-h-11 flex-col items-center justify-between rounded-lg border p-1 text-sm transition-colors sm:aspect-auto sm:h-20 ${
                      selected === iso ? 'border-accent bg-accent-soft' : 'border-transparent hover:bg-raised'
                    } ${outside ? 'opacity-40' : ''}`}
                  >
                    <span className={`grid h-6 w-6 place-items-center rounded-full text-xs tabular-nums ${iso === today ? 'bg-accent-strong font-bold text-on-accent' : ''}`}>{d.getDate()}</span>
                    <span className="flex h-3 items-center gap-0.5" aria-hidden="true">
                      {i.competition && <Icon name="target" size={12} className="text-warning" />}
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
                    <span className="block text-xs text-faint first-letter:uppercase">{longFmt.format(fromISO(c.date))}</span>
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
          {info.time && !info.competition ? ` · entreno por la ${label(TIME_OPTIONS, info.time).toLowerCase()}` : ''}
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
              <span className="block text-xs text-muted">{label(COMPETITION_KIND_OPTIONS, info.competition.kind)}</span>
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
        <p className="text-sm text-muted">Qué días entrenas y cómo de fuerte. Nutrición ajusta tus calorías e hidratos a cada día.</p>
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
