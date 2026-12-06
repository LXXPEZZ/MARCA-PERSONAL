// «La última vez», sugerencia de carga y agrupar el mismo ejercicio aunque cambie de bloque (sin Firestore).
import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { lastTimeFor, plannedKg, repRange, suggestLoad } from '../src/lib/lastTime'
import { baseExerciseName, exerciseHistory } from '../src/lib/progress'
import { personalRecords } from '../src/lib/achievements'

const at = (iso: string) => Timestamp.fromDate(new Date(`${iso}T18:00:00`))
const set = (kg: number, reps: number, rir: number | null = null) => ({ weightKg: kg, reps, rpe: null, rir, notes: '', done: true })
const session = (id: string, iso: string, name: string, sets: ReturnType<typeof set>[]) =>
  ({ id, status: 'completed', startedAt: at(iso), finishedAt: at(iso), exercises: [{ name, notes: '', sets, planned: { sets: '', reps: '', rest: '', notes: '' }, exerciseId: 'x', videoUrl: '' }] }) as never

describe('mismo ejercicio en distinto bloque', () => {
  it('quita la letra del bloque', () => {
    expect(baseExerciseName('A. Sentadilla trasera')).toBe('Sentadilla trasera')
    expect(baseExerciseName('B2. Press banca')).toBe('Press banca')
    expect(baseExerciseName('Sentadilla trasera')).toBe('Sentadilla trasera')
    // Un nombre que empieza por una letra suelta sin punto no se toca.
    expect(baseExerciseName('T-Bar row')).toBe('T-Bar row')
  })

  it('«A. Sentadilla», «B. Sentadilla» y «Sentadilla» suman en la misma gráfica y en los récords', () => {
    const list = [
      session('1', '2026-11-01', 'A. Sentadilla', [set(100, 5)]),
      session('2', '2026-11-08', 'B. Sentadilla', [set(105, 5)]),
      session('3', '2026-11-15', 'Sentadilla', [set(110, 5)]),
    ]
    const h = exerciseHistory(list)
    expect(h).toHaveLength(1)
    expect(h[0].name).toBe('Sentadilla')
    expect(h[0].points).toHaveLength(3)
    expect(personalRecords(list, new Date(2026, 11, 6))).toHaveLength(1)
  })
})

describe('la última vez', () => {
  const list = [
    session('1', '2026-11-01', 'A. Sentadilla', [set(95, 5, 2)]),
    session('2', '2026-11-08', 'B. Sentadilla', [set(100, 5, 2), set(100, 5, 2), set(100, 5, 3)]),
  ]

  it('busca el entreno terminado más reciente con ese ejercicio, sin contar el actual', () => {
    const last = lastTimeFor(list, 'C1. Sentadilla', 'actual')!
    expect(last.sets.map((s) => s.kg)).toEqual([100, 100, 100])
    expect(lastTimeFor(list, 'Sentadilla', '2')!.sets[0].kg).toBe(95)
    expect(lastTimeFor(list, 'Press banca')).toBeNull()
  })

  it('sube un escalón si se completó todo con el RIR planificado o más fácil', () => {
    const last = lastTimeFor(list, 'Sentadilla')
    expect(suggestLoad(last, { sets: '3', reps: '5', rest: '', notes: '', rir: '2' })).toMatchObject({ kg: 102.5, action: 'up' })
  })

  it('repite la carga si no llegó a las repeticiones o fue más al fallo de lo previsto', () => {
    const short = lastTimeFor([session('9', '2026-11-20', 'Sentadilla', [set(100, 5), set(100, 3)])], 'Sentadilla')
    expect(suggestLoad(short, { sets: '3', reps: '5', rest: '', notes: '' })).toMatchObject({ kg: 100, action: 'same' })
    const hard = lastTimeFor([session('9', '2026-11-20', 'Sentadilla', [set(100, 5, 0), set(100, 5, 0)])], 'Sentadilla')
    expect(suggestLoad(hard, { sets: '3', reps: '5', rest: '', notes: '', rir: '2' })).toMatchObject({ kg: 100, action: 'same' })
  })

  it('en un rango de repeticiones, sube solo al llegar al máximo', () => {
    const mid = lastTimeFor([session('9', '2026-11-20', 'Remo', [set(60, 9), set(60, 8)])], 'Remo')
    expect(suggestLoad(mid, { sets: '3', reps: '8-10', rest: '', notes: '' })).toMatchObject({ kg: 60, action: 'same' })
    const top = lastTimeFor([session('9', '2026-11-20', 'Remo', [set(60, 10), set(60, 10)])], 'Remo')
    expect(suggestLoad(top, { sets: '3', reps: '8-10', rest: '', notes: '' })).toMatchObject({ kg: 62.5, action: 'up' })
    // Cargas pequeñas: de 1 en 1 kg.
    const light = lastTimeFor([session('9', '2026-11-20', 'Elevaciones', [set(8, 12)])], 'Elevaciones')
    expect(suggestLoad(light, { sets: '3', reps: '12', rest: '', notes: '' })).toMatchObject({ kg: 9 })
  })

  it('lee los kilos de la carga mandada y el rango de repeticiones', () => {
    expect(plannedKg('100 kg')).toBe(100)
    expect(plannedKg('82,5kg')).toBe(82.5)
    expect(plannedKg('70 %')).toBeNull()
    expect(plannedKg(undefined)).toBeNull()
    expect(repRange('8-10')).toEqual({ min: 8, max: 10 })
    expect(repRange('AMRAP')).toBeNull()
  })
})

import { loadRatio, sessionCompliance, sessionLoad, weeklyLoad } from '../src/lib/compliance'

describe('planificado frente a hecho', () => {
  const ex = (planned: Record<string, string>, sets: { reps: number; rir?: number; done?: boolean }[]) => ({
    exerciseId: 'x',
    name: 'A. Sentadilla',
    videoUrl: '',
    notes: '',
    planned: { sets: '', reps: '', rest: '', notes: '', ...planned },
    sets: sets.map((x) => ({ weightKg: 100, reps: x.reps, rir: x.rir ?? null, rpe: null, notes: '', done: x.done ?? true })),
  })

  it('cuenta series hechas y avisa de series que faltan, repeticiones cortas y RIR lejos del plan', () => {
    const c = sessionCompliance({ exercises: [ex({ reps: '5', rir: '2' }, [{ reps: 5, rir: 0 }, { reps: 4, rir: 0 }, { reps: 5, done: false }])] })
    expect(c).toMatchObject({ setsDone: 2, setsPlanned: 3 })
    expect(c.deviations.map((d) => d.kind)).toEqual(['missedSets', 'lowReps', 'harder'])
    expect(c.deviations[0].text).toContain('Sentadilla: 2 de 3')
    const easy = sessionCompliance({ exercises: [ex({ reps: '8-10', rir: '1' }, [{ reps: 10, rir: 4 }])] })
    expect(easy.deviations.map((d) => d.kind)).toEqual(['easier'])
    expect(sessionCompliance({ exercises: [ex({ reps: '5', rir: '2' }, [{ reps: 5, rir: 2 }])] }).deviations).toEqual([])
  })
})

describe('carga semanal', () => {
  const NOW = new Date(2026, 11, 6, 20) // domingo
  const s = (iso: string, rpe: number | null, minutes = 60) => {
    const start = new Date(`${iso}T18:00:00`)
    return { status: 'completed' as const, sessionRpe: rpe, startedAt: Timestamp.fromDate(start), finishedAt: Timestamp.fromDate(new Date(start.getTime() + minutes * 60000)) }
  }

  it('carga = esfuerzo × minutos, con un tope de 4 horas', () => {
    expect(sessionLoad(s('2026-12-01', 7, 60))).toBe(420)
    expect(sessionLoad(s('2026-12-01', 5, 600))).toBe(1200)
    expect(sessionLoad(s('2026-12-01', null))).toBeNull()
  })

  it('suma por semana de lunes a domingo y compara con la media de las 3 anteriores', () => {
    const list = [s('2026-11-10', 5), s('2026-11-17', 5), s('2026-11-24', 5), s('2026-12-01', 8), s('2026-12-03', 8), s('2026-12-05', null)]
    const w = weeklyLoad(list, 4, NOW)
    expect(w.map((x) => x.week)).toEqual(['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'])
    expect(w[w.length - 1]).toMatchObject({ load: 960, sessions: 3, missing: 1 })
    expect(loadRatio(weeklyLoad(list, 4, NOW))).toBeCloseTo(960 / 300, 5)
  })
})

import { computeDashboard } from '../src/lib/dashboard'

describe('panel del entrenador', () => {
  it('avisa si el último entreno se alejó mucho del plan', () => {
    const now = new Date(2026, 11, 3, 13)
    const ts = (d: Date) => Timestamp.fromDate(d)
    const clients = [{ id: 'ana', displayName: 'Ana', status: 'active', trainerId: 't', startDate: ts(new Date(2026, 9, 1)) }] as never
    const set = (done: boolean, rir: number | null = null) => ({ weightKg: 100, reps: 5, rir, rpe: null, notes: '', done })
    const exercise = (sets: ReturnType<typeof set>[]) => ({ exerciseId: 'x', name: 'Sentadilla', videoUrl: '', notes: '', planned: { sets: '4', reps: '5', rest: '', notes: '', rir: '3' }, sets })
    const sessions = [
      { id: 's', clientId: 'ana', trainerId: 't', status: 'completed', startedAt: ts(new Date(2026, 11, 2, 18)), notes: '', exercises: [exercise([set(true), set(false), set(false), set(false)])] },
    ] as never
    const d = computeDashboard(clients, sessions, [{ clientId: 'ana', status: 'active' }], now)
    expect(d.attention.map((a) => a.text)).toContain('Último entreno: 1 de 4 series del plan')
    const hard = [{ id: 's', clientId: 'ana', trainerId: 't', status: 'completed', startedAt: ts(new Date(2026, 11, 2, 18)), notes: '', exercises: [exercise([set(true, 0), set(true, 1)])] }] as never
    expect(computeDashboard(clients, hard, [{ clientId: 'ana', status: 'active' }], now).attention.map((a) => a.text)).toContain('Último entreno: más al fallo de lo previsto en 1 ejercicio')
  })

  it('avisa de una subida brusca de carga', () => {
    const now = new Date(2026, 11, 3, 13)
    const ts = (d: Date) => Timestamp.fromDate(d)
    const clients = [{ id: 'ana', displayName: 'Ana', status: 'active', trainerId: 't', startDate: ts(new Date(2026, 9, 1)) }] as never
    // 60 min a RPE 5 = 300 cada semana anterior; esta semana 2 × 60 min a RPE 8 = 960 (3,2 veces más).
    const s = (d: Date, rpe: number) => ({ id: String(d.getTime()), clientId: 'ana', trainerId: 't', status: 'completed', sessionRpe: rpe, startedAt: ts(d), finishedAt: ts(new Date(d.getTime() + 3600000)), notes: '', exercises: [] })
    const list = [s(new Date(2026, 10, 10, 18), 5), s(new Date(2026, 10, 17, 18), 5), s(new Date(2026, 10, 24, 18), 5), s(new Date(2026, 11, 1, 18), 8), s(new Date(2026, 11, 2, 18), 8)] as never
    const texts = computeDashboard(clients, list, [{ clientId: 'ana', status: 'active' }], now).attention.map((a) => a.text)
    expect(texts).toContain('Carga de la semana 220 % por encima de lo habitual')
  })

  it('avisa cuando la rutina activa ya terminó', () => {
    const now = new Date(2026, 11, 3, 13)
    const clients = [{ id: 'ana', displayName: 'Ana', status: 'active', trainerId: 't', startDate: Timestamp.fromDate(new Date(2026, 9, 1)) }] as never
    const week = { name: 'S1', days: [] }
    const prog = (startDate: string) => [{ clientId: 'ana', status: 'active', name: 'Fuerza', startDate, weeks: [week, week] }] as never
    // 2 semanas desde el 16/11 acaban el 30/11: el 03/12 hace 3 días.
    expect(computeDashboard(clients, [], prog('2026-11-16'), now).attention.map((a) => a.text)).toContain('La rutina «Fuerza» terminó hace 3 días: prepara la siguiente')
    expect(computeDashboard(clients, [], prog('2026-11-25'), now).attention.some((a) => a.reason === 'programEnded')).toBe(false)
  })
})

import { newRecords } from '../src/lib/lastTime'
import { nextDay } from '../src/lib/nextDay'

describe('récords al terminar', () => {
  it('avisa solo si supera el mejor 1RM estimado anterior (la primera vez no cuenta)', () => {
    const before = [session('1', '2026-11-01', 'A. Sentadilla', [set(100, 5)]), session('2', '2026-11-08', 'Sentadilla', [set(102.5, 5)])]
    const today = (kg: number, reps = 5) => [{ exerciseId: 'x', name: 'B. Sentadilla', videoUrl: '', notes: '', planned: { sets: '', reps: '', rest: '', notes: '' }, sets: [set(kg, reps)] }]
    const r = newRecords(today(105), before, 'hoy')
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ name: 'Sentadilla', best: '105 kg × 5' })
    expect(newRecords(today(102.5), before, 'hoy')).toEqual([])
    expect(newRecords([{ ...today(50)[0], name: 'Press banca' }], before, 'hoy')).toEqual([])
    // Más de 12 repeticiones no cuentan para el 1RM estimado.
    expect(newRecords(today(100, 15), before, 'hoy')).toEqual([])
  })
})

describe('hoy toca', () => {
  const day = (name: string) => ({ id: name, name, notes: '', blocks: [{ id: 'b', type: 'single', rounds: '', rest: '', notes: '', exercises: [{ id: 'e', name: 'Sentadilla' }] }] }) as never
  const program = { name: 'Fuerza', startDate: '2026-11-30', weeks: [{ id: 'w', name: 'Semana 1', notes: '', days: [day('Día A'), day('Día B')] }] } as never
  const NOW = new Date(2026, 11, 3, 12) // jueves
  const done = (title: string, iso: string) => ({ status: 'completed', title, startedAt: Timestamp.fromDate(new Date(`${iso}T18:00:00`)) }) as never

  it('toca el primer día sin hacer de esta semana; los de la semana pasada no cuentan', () => {
    expect(nextDay(program, [], NOW)).toMatchObject({ day: { name: 'Día A' }, done: 0, total: 2 })
    expect(nextDay(program, [done('Fuerza · Día A', '2026-12-01')], NOW)).toMatchObject({ day: { name: 'Día B' }, done: 1 })
    expect(nextDay(program, [done('Fuerza · Día A', '2026-11-26')], NOW)).toMatchObject({ day: { name: 'Día A' } })
    expect(nextDay(program, [done('Fuerza · Día A', '2026-12-01'), done('Fuerza · Día B', '2026-12-02')], NOW)).toBe('week-done')
  })
})

import { dayToSessionExercises, emptyExercise } from '../src/lib/programs'
import { emptySet, plannedSetCount } from '../src/lib/sessions'

describe('ejercicios por tiempo o distancia', () => {
  it('apunta segundos o metros en lugar de repeticiones y propone lo planificado', () => {
    const day = {
      id: 'd',
      name: 'Día',
      notes: '',
      blocks: [
        { id: 'b1', type: 'single', rounds: '', rest: '', notes: '', exercises: [emptyExercise({ name: 'Plancha', sets: '3', duration: '45 s' })] },
        { id: 'b2', type: 'single', rounds: '', rest: '', notes: '', exercises: [emptyExercise({ name: 'Sprint', sets: '6', distance: '30 m' })] },
        { id: 'b3', type: 'single', rounds: '', rest: '', notes: '', exercises: [emptyExercise({ name: 'Remo', sets: '3', reps: '10', duration: '1 min' })] },
        { id: 'b4', type: 'single', rounds: '', rest: '', notes: '', exercises: [emptyExercise({ name: 'Bici', sets: '1', duration: '1:30' })] },
      ],
    } as never
    const [plank, sprint, row, bike] = dayToSessionExercises(day, plannedSetCount, emptySet)
    expect(plank.planned).toMatchObject({ reps: '45', unit: 's' })
    expect(sprint.planned).toMatchObject({ reps: '30', unit: 'm' })
    expect(row.planned.unit).toBeUndefined()
    expect(bike.planned).toMatchObject({ reps: '90', unit: 's' })
  })
})

describe('récord en directo', async () => {
  const { isRecordSet } = await import('../src/lib/lastTime')
  it('solo cuenta si supera la marca anterior', () => {
    expect(isRecordSet({ done: true, weightKg: 100, reps: 5 }, 110)).toBe(true)
    expect(isRecordSet({ done: true, weightKg: 100, reps: 5 }, 120)).toBe(false)
    expect(isRecordSet({ done: false, weightKg: 100, reps: 5 }, 100)).toBe(false)
    expect(isRecordSet({ done: true, weightKg: 100, reps: 5 }, undefined)).toBe(false)
  })
})
