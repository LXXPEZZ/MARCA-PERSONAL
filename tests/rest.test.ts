import { describe, expect, it } from 'vitest'
import { nextPending, restFor, skipsRest } from '../src/lib/rest'
import type { SessionExercise } from '../src/lib/types'

const set = (done: boolean) => ({ reps: null, weightKg: null, rpe: null, notes: "", done }) as SessionExercise['sets'][number]
const ex = (name: string, sets: boolean[], rest = ''): SessionExercise => ({
  exerciseId: name,
  name,
  videoUrl: '',
  planned: { sets: String(sets.length), reps: '8', rest, notes: '' },
  notes: '',
  sets: sets.map(set),
})

describe('descanso entre series', () => {
  it('usa el descanso de la rutina o el último usado', () => {
    expect(restFor('2 min')).toEqual({ seconds: 120, fromPlan: true })
    expect(restFor('', 75)).toEqual({ seconds: 75, fromPlan: false })
  })

  it('no descansa entre ejercicios de la misma superserie', () => {
    const list = [ex('A1. Press', [false]), ex('A2. Remo', [false]), ex('B. Sentadilla', [false])]
    expect(skipsRest(list, 0)).toBe(true)
    expect(skipsRest(list, 1)).toBe(false)
    expect(skipsRest(list, 2)).toBe(false)
  })

  it('dice qué serie toca después', () => {
    const list = [ex('Press', [true, false, false]), ex('Remo', [false, false])]
    expect(nextPending(list, 0, 1)?.label).toBe('Press · serie 3 de 3')
    const list2 = [ex('Press', [false, true]), ex('Remo', [true, false])]
    expect(nextPending(list2, 1, 1)?.label).toBe('Press · serie 1 de 2')
    expect(nextPending([ex('Press', [true, false])], 0, 1)).toBeNull()
  })
})

describe('descanso guardado', () => {
  it('se retoma solo en la misma sesión y si no acabó hace mucho', async () => {
    const store = new Map<string, string>()
    globalThis.localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    } as Storage
    const { loadActiveRest, saveActiveRest } = await import('../src/lib/rest')
    saveActiveRest({ sessionId: 's1', end: 100_000, total: 90, fromPlan: false, next: 'Press · serie 2 de 3' })
    expect(loadActiveRest('s1', 90_000)?.total).toBe(90)
    expect(loadActiveRest('s2', 90_000)).toBeNull()
    expect(loadActiveRest('s1', 130_000)).toBeNull()
    saveActiveRest(null)
    expect(loadActiveRest('s1', 90_000)).toBeNull()
  })
})
