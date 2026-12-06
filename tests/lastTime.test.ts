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
