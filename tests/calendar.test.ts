// Calendario: rejilla del mes, tipo de cada día, entrenos hechos y semana de la rutina (sin Firestore).
import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { dayInfo, monthGrid, programWeeksOn, toISO, upcoming, EMPTY_TEMPLATE } from '../src/lib/calendar'
import { mergeImport, parseICS, parsePasted } from '../src/lib/calendarImport'

describe('calendario', () => {
  it('el mes empieza en lunes y se completa con días de los meses de al lado', () => {
    const dec = monthGrid(2026, 11) // diciembre 2026: el 1 es martes
    expect(toISO(dec[0][0])).toBe('2026-11-30')
    expect(dec.every((w) => w.length === 7)).toBe(true)
    expect(toISO(dec[dec.length - 1][6])).toBe('2027-01-03')
    expect(monthGrid(2027, 1).length).toBe(4) // febrero 2027 empieza en lunes y tiene 28 días
  })

  it('cada día junta semana tipo, competición, entrenos hechos y semana de la rutina', () => {
    const week = EMPTY_TEMPLATE.map((d, i) => (i === 0 ? { type: 'intense' as const, time: 'afternoon' as const } : d))
    const session = (iso: string, status: 'completed' | 'in_progress') =>
      ({ id: iso + status, status, title: 'Fuerza · Día A', exercises: [], startedAt: Timestamp.fromDate(new Date(`${iso}T18:30:00`)) }) as never
    const program = { name: 'Fuerza base', status: 'active', startDate: '2026-11-30', weeks: [{ name: 'Semana 1' }, { name: 'Descarga' }] } as never
    const src = {
      week,
      competitions: [{ date: '2026-12-12', name: 'Liga J14', kind: 'match' as const }],
      sessions: [session('2026-12-07', 'completed'), session('2026-12-07', 'in_progress')],
      programs: [program],
    }
    const mon = dayInfo('2026-12-07', src)
    expect(mon).toMatchObject({ type: 'intense', time: 'afternoon', competition: null, programWeeks: ['Fuerza base · Descarga'] })
    expect(mon.sessions).toHaveLength(1)
    expect(dayInfo('2026-12-12', src)).toMatchObject({ type: 'competition', competition: { name: 'Liga J14' } })
    expect(dayInfo('2026-12-15', src).programWeeks).toEqual([]) // la rutina ya terminó
    expect(programWeeksOn([program], '2026-11-29')).toEqual([]) // aún no había empezado
    expect(programWeeksOn([{ ...(program as object), status: 'archived' } as never], '2026-12-01')).toEqual([])
    expect(upcoming(src.competitions, '2026-12-13')).toEqual([])
    expect(upcoming(src.competitions, '2026-12-12')).toHaveLength(1)
  })
})

describe('importar partidos', () => {
  it('lee un .ics: todo el día, hora local, hora UTC, líneas partidas y cancelados', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'DTSTART;TZID=Europe/Madrid:20261213T170000',
      'SUMMARY:CF Rival - Mi equip\\, juvenil',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20261220',
      'SUMMARY:Torneo de',
      '  Navidad',
      'END:VEVENT',
      'BEGIN:VEVENT',
      `DTSTART:20270110T${String(12 - new Date(Date.UTC(2027, 0, 10, 12)).getTimezoneOffset() / 60).padStart(2, '0')}0000Z`,
      'SUMMARY:Partido en UTC',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART:20261227T100000',
      'STATUS:CANCELLED',
      'SUMMARY:Suspendido',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')
    expect(parseICS(ics)).toEqual([
      { date: '2026-12-13', name: 'CF Rival - Mi equip, juvenil', kind: 'match', time: '17:00' },
      { date: '2026-12-20', name: 'Torneo de Navidad', kind: 'match' },
      { date: '2027-01-10', name: 'Partido en UTC', kind: 'match', time: '12:00' },
    ])
  })

  it('lee una lista pegada con fechas y horas en varios formatos', () => {
    const list = parsePasted('Jornada 14\n13/12/2026 17:00 CF Rival - Mi equipo\n20-12-26 12h30 · Mi equipo - UE Ejemplo\n2027-01-10 Copa\n31/02/2027 fecha imposible', 'tournament')
    expect(list).toEqual([
      { date: '2026-12-13', name: 'CF Rival - Mi equipo', kind: 'tournament', time: '17:00' },
      { date: '2026-12-20', name: 'Mi equipo - UE Ejemplo', kind: 'tournament', time: '12:30' },
      { date: '2027-01-10', name: 'Copa', kind: 'tournament' },
    ])
  })

  it('al juntar no pisa días ocupados, quita los pasados y respeta el tope', () => {
    const existing = [{ date: '2026-12-13', name: 'Ya estaba', kind: 'match' as const }]
    const incoming = [
      { date: '2026-11-01', name: 'Pasado', kind: 'match' as const },
      { date: '2026-12-13', name: 'Repetido', kind: 'match' as const },
      { date: '2026-12-20', name: 'Nuevo', kind: 'match' as const },
    ]
    const r = mergeImport(existing, incoming, '2026-12-04')
    expect(r).toMatchObject({ duplicates: 1, past: 1, overLimit: 0 })
    expect(r.added.map((c) => c.name)).toEqual(['Nuevo'])
    const many = Array.from({ length: 70 }, (_, i) => ({ date: toISO(new Date(2027, 0, 1 + i)), name: `J${i}`, kind: 'match' as const }))
    const full = mergeImport(existing, many, '2026-12-04')
    expect(full.added).toHaveLength(59)
    expect(full.overLimit).toBe(11)
  })

  it('los entrenos con el equipo salen cada semana, salvo si ese día hay competición', () => {
    const week = EMPTY_TEMPLATE.map((d, i) => (i === 1 || i === 3 ? { type: 'intense' as const, time: 'evening' as const, team: true } : d))
    const src = { week, competitions: [{ date: '2026-12-10', name: 'Amistoso', kind: 'match' as const }], sessions: [], programs: [] }
    expect(dayInfo('2026-12-08', src).team).toBe(true) // martes
    expect(dayInfo('2026-12-15', src).team).toBe(true)
    expect(dayInfo('2026-12-10', src).team).toBe(false) // jueves con partido
    expect(dayInfo('2026-12-09', src).team).toBe(false)
  })
})
