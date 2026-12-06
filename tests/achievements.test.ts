// Logros: medallas, rachas y récords calculados con los datos (sin Firestore).
import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { bestWeekStreak, computeAchievements, nextAchievement, personalRecords } from '../src/lib/achievements'

const NOW = new Date(2026, 11, 6, 12) // domingo
const at = (iso: string) => Timestamp.fromDate(new Date(`${iso}T18:00:00`))
const session = (iso: string, kg = 100, reps = 5) =>
  ({ id: iso, status: 'completed', startedAt: at(iso), finishedAt: at(iso), exercises: [{ name: 'Sentadilla', notes: '', sets: [{ weightKg: kg, reps, rpe: null, notes: '', done: true }] }] }) as never
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

describe('logros', () => {
  it('la mejor racha cuenta semanas seguidas con entreno, aunque haya huecos después', () => {
    // 5 semanas seguidas en septiembre, hueco, y 2 semanas ahora
    const list = [0, 7, 14, 21, 28].map((n) => session(addDays('2026-09-07', n))).concat([session('2026-11-24'), session('2026-12-02')])
    expect(bestWeekStreak(list, NOW)).toBe(5)
    expect(computeAchievements({ sessions: list, measurements: [], tests: [], goals: [] }, NOW).streak).toBe(2)
  })

  it('desbloquea por escalones y guarda la fecha en que se consiguió', () => {
    const list = Array.from({ length: 12 }, (_, i) => session(addDays('2026-09-01', i * 3), 100 + i, 5))
    const { list: a, records } = computeAchievements({ sessions: list, measurements: [], tests: [], goals: [] }, NOW)
    const ten = a.find((x) => x.key === 'sesiones-10')!
    expect(ten).toMatchObject({ unlocked: true, date: addDays('2026-09-01', 27) })
    expect(a.find((x) => x.key === 'sesiones-50')).toMatchObject({ unlocked: false, value: 12, target: 50 })
    // Todas las series hechas: cuentan como entrenos completos.
    expect(a.find((x) => x.key === 'completos-5')).toMatchObject({ unlocked: true, date: addDays('2026-09-01', 12) })
    // Cada día supera al anterior: 11 récords batidos (el primero no cuenta)
    expect(a.find((x) => x.key === 'records-10')).toMatchObject({ unlocked: true })
    expect(a.find((x) => x.key === 'records-25')).toMatchObject({ value: 11 })
    expect(records[0]).toMatchObject({ name: 'Sentadilla', best: '111 kg × 5', recent: false })
  })

  it('récord nuevo solo si mejora una marca anterior en los últimos 30 días', () => {
    expect(personalRecords([session('2026-11-01', 100), session('2026-12-01', 110)], NOW)[0].recent).toBe(true)
    expect(personalRecords([session('2026-11-01', 110), session('2026-12-01', 100)], NOW)[0].recent).toBe(false)
    expect(personalRecords([session('2026-12-01', 100)], NOW)).toEqual([]) // un solo día: aún no hay marca que batir
  })

  it('cuenta mejoras en pruebas, días de medidas y objetivos conseguidos', () => {
    const test = (date: string, value: number) => ({ id: date, test: 'cmj', date, value, label: '', notes: '', extra: {} }) as never
    const r = computeAchievements(
      {
        sessions: [],
        measurements: [{ id: 'a', date: '2026-11-01' }, { id: 'b', date: '2026-11-01' }, { id: 'c', date: '2026-12-01' }] as never,
        tests: [test('2026-10-01', 40), test('2026-11-01', 39), test('2026-12-01', 42)],
        goals: [{ id: 'g', status: 'completed', completedAt: Timestamp.fromDate(new Date(2026, 10, 20)) }] as never,
      },
      NOW,
    )
    const get = (k: string) => r.list.find((x) => x.key === k)!
    expect(r.list.find((x) => x.key.startsWith('pruebas') || x.key.startsWith('volumen'))).toBeUndefined()
    expect(get('mejoras-1')).toMatchObject({ unlocked: true, date: '2026-12-01' })
    expect(get('medidas-6')).toMatchObject({ value: 2 })
    expect(get('objetivos-1')).toMatchObject({ unlocked: true, date: '2026-11-20' })
    expect(nextAchievement(r.list)?.key).toBe('medidas-6')
  })
})
