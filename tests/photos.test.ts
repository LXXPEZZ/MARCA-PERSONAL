// Fotos de progreso: tamaño final, agrupación y comparación (sin Firestore).
import { describe, expect, it } from 'vitest'
import { fitSize, groupByDate, matchPose } from '../src/lib/photos'

describe('fotos de progreso', () => {
  it('reduce manteniendo la proporción y no agranda las pequeñas', () => {
    expect(fitSize(3024, 4032, 1080)).toEqual({ width: 810, height: 1080 })
    expect(fitSize(4000, 3000, 1080)).toEqual({ width: 1080, height: 810 })
    expect(fitSize(600, 800, 1080)).toEqual({ width: 600, height: 800 })
  })

  it('agrupa por fecha (la más reciente primero) y ordena las posturas', () => {
    const list = [
      { id: '1', date: '2026-11-01', pose: 'back' as const },
      { id: '2', date: '2026-12-01', pose: 'side' as const },
      { id: '3', date: '2026-11-01', pose: 'front' as const },
    ]
    const g = groupByDate(list)
    expect(g.map((x) => x.date)).toEqual(['2026-12-01', '2026-11-01'])
    expect(g[1].photos.map((p) => p.id)).toEqual(['3', '1'])
    expect(matchPose(g[1].photos, 'back')?.id).toBe('1')
    expect(matchPose(g[0].photos, 'front')?.id).toBe('2') // si no hay esa postura, la primera
  })
})
