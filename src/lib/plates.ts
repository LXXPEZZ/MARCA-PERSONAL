/** Discos y calentamiento para ejercicios con barra (kg). */

export const BAR_KG = 20
/** Discos habituales en un gimnasio, de mayor a menor. */
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]

/** Discos por lado para llegar a `total` con una barra de `bar` kg. `rest` es lo que no se puede cargar exacto. */
export function platesPerSide(total: number, bar = BAR_KG, plates = PLATES): { plates: number[]; rest: number } {
  let side = Math.round(((total - bar) / 2) * 100) / 100
  if (side <= 0) return { plates: [], rest: Math.max(0, Math.round((total - bar) * 100) / 100) }
  const out: number[] = []
  for (const p of plates) {
    while (side + 1e-9 >= p) {
      out.push(p)
      side = Math.round((side - p) * 100) / 100
    }
  }
  return { plates: out, rest: side * 2 }
}

/** «25 + 10 + 2,5» */
export function platesText(list: number[]): string {
  return list.length ? list.map((p) => String(p).replace('.', ',')).join(' + ') : 'solo la barra'
}

const round = (kg: number, step = 2.5) => Math.round(kg / step) * step

/**
 * Series de aproximación antes de la carga de trabajo: barra × 10, luego 40 %, 60 % y 80 % con menos repeticiones.
 * Se saltan las que quedan por debajo de la barra o repiten peso.
 */
export function warmupSets(work: number, bar = BAR_KG): { kg: number; reps: number }[] {
  if (!(work > bar)) return []
  const steps: [number, number][] = [
    [0.4, 5],
    [0.6, 3],
    [0.8, 2],
  ]
  const out = [{ kg: bar, reps: 10 }]
  for (const [pct, reps] of steps) {
    const kg = round(work * pct)
    if (kg > out[out.length - 1].kg && kg < work) out.push({ kg, reps })
  }
  return out
}
