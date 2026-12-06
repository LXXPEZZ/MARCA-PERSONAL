// Informes: resumen del periodo y CSV (sin Firestore).
import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { buildReport, fileSlug, measurementsCSV, sessionsCSV, startEnd, testsCSV, toCSV } from '../src/lib/report'

const NOW = new Date(2026, 11, 6, 12)
const at = (iso: string, h = 18) => Timestamp.fromDate(new Date(`${iso}T${String(h).padStart(2, '0')}:00:00`))
const session = (iso: string, sets: [number, number][], status = 'completed', wellness?: object) =>
  ({
    id: iso + status,
    status,
    title: 'Fuerza · Día A',
    startedAt: at(iso),
    finishedAt: at(iso, 19),
    wellness,
    exercises: [{ name: 'Sentadilla', notes: '', sets: sets.map(([w, r]) => ({ weightKg: w, reps: r, rpe: 8, notes: '', done: true })) }],
  }) as never
const m = (date: string, weightKg: number, waistCm: number | null = null) => ({ id: date, date, weightKg, waistCm, skinfolds: {}, notes: '' }) as never
const test = (date: string, value: number) => ({ id: date, test: 'cmj', date, value, label: '', notes: '', extra: {} }) as never

describe('informe del periodo', () => {
  it('parte del último dato anterior al periodo y acaba en el último dentro', () => {
    const pts = [
      { date: '2026-10-01', value: 80 },
      { date: '2026-11-20', value: 78 },
      { date: '2026-12-05', value: 77 },
    ]
    expect(startEnd(pts, '2026-11-06', '2026-12-06')).toMatchObject({ start: { value: 80 }, end: { value: 77 } })
    expect(startEnd(pts, null, '2026-12-06')).toMatchObject({ start: { value: 80 }, end: { value: 77 } })
    expect(startEnd(pts, '2026-12-06', '2026-12-06')).toBeNull()
  })

  it('resume entrenos, medidas y pruebas de 30 días comparando con el periodo anterior', () => {
    const r = buildReport(
      {
        sessions: [
          session('2026-11-10', [[100, 5]], 'completed', { energy: 4, sleep: 3, soreness: 2, stress: 2 }),
          session('2026-12-01', [[110, 5], [110, 5]], 'completed', { energy: 5, sleep: null, soreness: null, stress: null }),
          session('2026-12-03', [[200, 1]], 'in_progress'),
          session('2026-10-20', [[90, 5]]),
        ],
        measurements: [m('2026-10-30', 80, 85), m('2026-11-25', 78), m('2026-12-04', 77, 83)],
        tests: [test('2026-11-01', 40), test('2026-12-02', 43.5)],
        sex: null,
        birthDate: '',
      },
      '30d',
      NOW,
    )
    expect(r.from).toBe('2026-11-07')
    expect(r.training).toMatchObject({ sessions: 2, prevSessions: 1, sets: 3, minutes: 120, volume: 1600, prevVolume: 450 })
    expect(r.body.map((b) => [b.metric.key, b.start, b.end])).toEqual([
      ['weight', 80, 77],
      ['waist', 85, 83],
    ])
    expect(r.performance[0]).toMatchObject({ start: 40, end: 43.5, improved: true })
    expect(r.exercises[0]).toMatchObject({ name: 'Sentadilla', days: 2 })
    expect(r.exercises[0].end).toBeGreaterThan(r.exercises[0].start)
    expect(r.wellness.find((w) => w.label === 'Energía')).toMatchObject({ value: 4.5, count: 2 })
  })
})

describe('CSV', () => {
  it('separa con punto y coma, usa coma decimal y protege texto y fórmulas', () => {
    expect(toCSV([['a;b', 1.5, 'dice "hola"', null, '=SUMA(A1)', 12]])).toBe('"a;b";1,5;"dice ""hola""";;\'=SUMA(A1);12')
  })

  it('exporta entrenamientos, medidas y pruebas del periodo', () => {
    const sessions = [session('2026-12-01', [[110, 5], [100, 8]]), session('2026-10-01', [[90, 5]])]
    const csv = sessionsCSV(sessions, '2026-11-07', '2026-12-06').split('\r\n')
    expect(csv).toHaveLength(3)
    expect(csv[1]).toBe('2026-12-01;18:00;Fuerza · Día A;Sentadilla;1;110;5;8;;')
    const input = { sessions: [], measurements: [m('2026-11-25', 78.25), m('2026-12-04', 77, 83)], tests: [test('2026-12-02', 43.5)], sex: null, birthDate: '' }
    expect(measurementsCSV(input, null, '2026-12-06').split('\r\n')).toEqual(['Fecha;Peso (kg);Cintura (cm)', '2026-11-25;78,25;', '2026-12-04;77;83'])
    expect(testsCSV(input.tests, null, '2026-12-06').split('\r\n')[1]).toMatch(/^2026-12-02;.+;;43,5;cm;$/)
  })

  it('crea nombres de archivo sin tildes ni espacios', () => {
    expect(fileSlug('informe', 'Marcos Peña López', '2026-12-06')).toBe('informe-marcos-pena-lopez-2026-12-06')
  })
})
