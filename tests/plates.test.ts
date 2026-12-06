import { describe, expect, it } from 'vitest'
import { platesPerSide, platesText, warmupSets } from '../src/lib/plates'

describe('discos y calentamiento', () => {
  it('reparte los discos por lado', () => {
    expect(platesPerSide(100)).toEqual({ plates: [25, 15], rest: 0 })
    expect(platesPerSide(102.5).plates).toEqual([25, 15, 1.25])
    expect(platesPerSide(20)).toEqual({ plates: [], rest: 0 })
    expect(platesPerSide(61).rest).toBe(1)
    expect(platesText([25, 2.5])).toBe('25 + 2,5')
  })

  it('propone series de aproximación', () => {
    expect(warmupSets(100)).toEqual([
      { kg: 20, reps: 10 },
      { kg: 40, reps: 5 },
      { kg: 60, reps: 3 },
      { kg: 80, reps: 2 },
    ])
    expect(warmupSets(40)).toEqual([
      { kg: 20, reps: 10 },
      { kg: 25, reps: 3 },
      { kg: 32.5, reps: 2 },
    ])
    expect(warmupSets(20)).toEqual([])
  })
})
