// Calendario: rejilla del mes, tipo de cada día, entrenos hechos y semana de la rutina (sin Firestore).
import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { dayInfo, monthGrid, programWeeksOn, toISO, upcoming, EMPTY_TEMPLATE } from '../src/lib/calendar'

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
