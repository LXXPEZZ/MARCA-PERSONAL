/**
 * Velocidad de la barra a partir de un vídeo.
 *
 * - Escala: se marca el diámetro del disco (45 cm en discos olímpicos) → píxeles por metro.
 * - Se sigue el disco fotograma a fotograma durante la fase concéntrica (subida).
 * - Velocidad media = desplazamiento vertical / tiempo. Velocidad pico = máximo de la velocidad instantánea
 *   (posición suavizada con media móvil de 5 puntos y diferencias centrales).
 * - Perfil carga-velocidad: regresión lineal velocidad = a + b·carga. El 1RM estimado es la carga a la que la
 *   recta llega a la velocidad mínima del ejercicio (González-Badillo y Sánchez-Medina, 2010; Sánchez-Medina et al., 2017).
 *
 * Limitaciones: la cámara debe estar quieta, perpendicular al plano de la barra y a la altura del disco.
 * Las velocidades mínimas publicadas son velocidad media propulsiva; aquí se mide velocidad media, que en cargas
 * altas es casi igual. Todo es una estimación.
 */

export interface Point {
  x: number
  y: number
}

export interface TrackPoint {
  /** Tiempo real (s), ya corregido si el vídeo es a cámara lenta. */
  t: number
  /** Posición vertical en píxeles (hacia abajo es positivo, como en la pantalla). */
  y: number
}

export function pxPerMeter(a: Point, b: Point, diameterM: number): number | null {
  const d = Math.hypot(a.x - b.x, a.y - b.y)
  if (!(diameterM > 0) || d < 5) return null
  return d / diameterM
}

export interface VelocityResult {
  rangeM: number
  durationS: number
  meanVelocity: number
  peakVelocity: number
  /** Velocidad instantánea por punto (m/s), para dibujar la curva. */
  series: { t: number; v: number }[]
}

export function computeVelocity(points: TrackPoint[], pxPerM: number): VelocityResult | null {
  if (points.length < 3 || !(pxPerM > 0)) return null
  const first = points[0]
  const last = points[points.length - 1]
  const durationS = last.t - first.t
  if (durationS <= 0) return null
  // Hacia arriba es positivo.
  const h = points.map((p) => (first.y - p.y) / pxPerM)
  const rangeM = h[h.length - 1]
  // La posición detectada tiene ruido de ±1 píxel; derivarla directamente lo amplifica.
  // Se suaviza la posición (media móvil de 5) y se deriva con diferencias centrales de ±2 puntos.
  const hs = h.map((_, i) => {
    const w = h.slice(Math.max(i - 2, 0), Math.min(i + 3, h.length))
    return w.reduce((a, b) => a + b, 0) / w.length
  })
  const smooth: number[] = points.map((_, i) => {
    const a = Math.max(i - 2, 0)
    const b = Math.min(i + 2, points.length - 1)
    return (hs[b] - hs[a]) / (points[b].t - points[a].t)
  })
  return {
    rangeM,
    durationS,
    meanVelocity: rangeM / durationS,
    peakVelocity: Math.max(...smooth),
    series: points.map((p, i) => ({ t: p.t - first.t, v: smooth[i] })),
  }
}

export interface Regression {
  intercept: number
  slope: number
  r2: number
}

export function linearRegression(xs: number[], ys: number[]): Regression | null {
  const n = xs.length
  if (n < 2 || n !== ys.length) return null
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let sxy = 0
  let sxx = 0
  let syy = 0
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my)
    sxx += (xs[i] - mx) ** 2
    syy += (ys[i] - my) ** 2
  }
  if (sxx === 0) return null
  const slope = sxy / sxx
  return { intercept: my - slope * mx, slope, r2: syy === 0 ? 1 : (sxy * sxy) / (sxx * syy) }
}

/** Carga a la que la recta carga-velocidad alcanza la velocidad mínima (1RM estimado). */
export function estimate1RM(reg: Regression, minVelocity: number): number | null {
  if (reg.slope >= 0) return null
  const load = (minVelocity - reg.intercept) / reg.slope
  return Number.isFinite(load) && load > 0 ? load : null
}

/** Velocidad mínima (m/s) habitual según el ejercicio. Se puede cambiar a mano. */
export function defaultMinVelocity(exercise: string): number {
  const e = exercise.toLowerCase()
  if (e.includes('banca') || e.includes('bench')) return 0.17
  if (e.includes('muerto') || e.includes('deadlift')) return 0.15
  if (e.includes('militar') || e.includes('press de hombro')) return 0.19
  if (e.includes('sentadilla') || e.includes('squat')) return 0.32
  return 0.3
}

/**
 * Busca la plantilla en una ventana alrededor de `around` (suma de diferencias absolutas en escala de grises).
 * Trabaja sobre imágenes pequeñas para que vaya rápido en el móvil.
 */
export function matchTemplate(
  frame: { data: Uint8ClampedArray | number[]; width: number; height: number },
  template: { data: number[]; size: number },
  around: Point,
  radius: number,
): Point {
  const half = Math.floor(template.size / 2)
  let best = Infinity
  let bestPos = around
  const step = 1
  for (let dy = -radius; dy <= radius; dy += step) {
    for (let dx = -radius; dx <= radius; dx += step) {
      const cx = Math.round(around.x + dx)
      const cy = Math.round(around.y + dy)
      if (cx - half < 0 || cy - half < 0 || cx + half >= frame.width || cy + half >= frame.height) continue
      let sad = 0
      for (let ty = 0; ty < template.size && sad < best; ty += 2) {
        const row = (cy - half + ty) * frame.width
        for (let tx = 0; tx < template.size; tx += 2) {
          sad += Math.abs(frame.data[row + cx - half + tx] - template.data[ty * template.size + tx])
        }
      }
      if (sad < best) {
        best = sad
        bestPos = { x: cx, y: cy }
      }
    }
  }
  // Afinado por debajo del píxel: parábola sobre el error vertical alrededor del mejor punto.
  const sadAt = (cx: number, cy: number) => {
    if (cx - half < 0 || cy - half < 0 || cx + half >= frame.width || cy + half >= frame.height) return Infinity
    let sad = 0
    for (let ty = 0; ty < template.size; ty += 2) {
      const row = (cy - half + ty) * frame.width
      for (let tx = 0; tx < template.size; tx += 2) sad += Math.abs(frame.data[row + cx - half + tx] - template.data[ty * template.size + tx])
    }
    return sad
  }
  const c0 = sadAt(bestPos.x, bestPos.y)
  const up = sadAt(bestPos.x, bestPos.y - 1)
  const down = sadAt(bestPos.x, bestPos.y + 1)
  const denom = up - 2 * c0 + down
  if (Number.isFinite(up) && Number.isFinite(down) && denom > 0) {
    const off = (up - down) / (2 * denom)
    if (Math.abs(off) <= 0.5) return { x: bestPos.x, y: bestPos.y + off }
  }
  return bestPos
}

/** Convierte RGBA a gris (un valor por píxel). */
export function toGray(rgba: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height)
  for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8
  return out
}

export function cutTemplate(gray: { data: Uint8ClampedArray; width: number }, center: Point, size: number): number[] {
  const half = Math.floor(size / 2)
  const out: number[] = []
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) out.push(gray.data[(Math.round(center.y) - half + y) * gray.width + Math.round(center.x) - half + x] ?? 0)
  }
  return out
}
