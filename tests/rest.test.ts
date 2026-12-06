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
