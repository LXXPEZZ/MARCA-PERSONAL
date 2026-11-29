/**
 * Altura de salto a partir del tiempo de vuelo.
 *
 * Si el despegue y el aterrizaje se hacen con el cuerpo en la misma posición (piernas estiradas y tobillos
 * en extensión), el centro de masas sube y baja lo mismo y el tiempo de subida es la mitad del vuelo:
 *   h = g · t² / 8
 * Es el método de las plataformas de contacto y de apps validadas con vídeo a cámara lenta
 * (Balsalobre-Fernández C, et al. J Sports Sci. 2015;33(15):1574-1579, «My Jump»).
 *
 * Error por fotogramas: si el vuelo se mide con un error de Δt, el error en altura es Δh ≈ g · t · Δt / 4.
 * Con ±1 fotograma, Δt = 1 / fps de grabación.
 */
export const G = 9.81

export type JumpType = 'cmj' | 'sj' | 'abalakov' | 'drop'

export const JUMP_TYPES: { value: JumpType; label: string; hint: string }[] = [
  { value: 'cmj', label: 'CMJ', hint: 'Contramovimiento, manos en la cadera' },
  { value: 'sj', label: 'SJ', hint: 'Desde sentadilla parada, sin contramovimiento' },
  { value: 'abalakov', label: 'Abalakov', hint: 'Contramovimiento con brazos libres' },
  { value: 'drop', label: 'Drop jump', hint: 'Caída desde un cajón y rebote' },
]

export function jumpTypeLabel(t: JumpType) {
  return JUMP_TYPES.find((x) => x.value === t)?.label ?? t
}

/** Altura en cm a partir del tiempo de vuelo en ms. */
export function jumpHeightCm(flightMs: number): number {
  const t = flightMs / 1000
  return ((G * t * t) / 8) * 100
}

/** Error aproximado (cm) si cada marca puede ir desviada 1 fotograma en total. */
export function jumpErrorCm(flightMs: number, captureFps: number): number {
  const t = flightMs / 1000
  return ((G * t * (1 / captureFps)) / 4) * 100
}

/**
 * Tiempo de vuelo real a partir de los tiempos marcados en el vídeo.
 * Si el vídeo es a cámara lenta (grabado a 240 fps y reproducido a 30), el tiempo del vídeo va estirado
 * y hay que dividir por el factor de cámara lenta.
 */
export function realFlightMs(takeoffSec: number, landingSec: number, playbackFps: number, captureFps: number): number {
  const videoSec = landingSec - takeoffSec
  return (videoSec * 1000 * playbackFps) / captureFps
}

/** Redondea a 2 decimales para guardar (y coincidir con lo que comprueban las reglas). */
export function round2(n: number) {
  return Math.round(n * 100) / 100
}

/** Estima los fps a partir de los tiempos de fotogramas consecutivos (mediana de las diferencias). */
export function estimateFps(frameTimes: number[]): number | null {
  const diffs: number[] = []
  for (let i = 1; i < frameTimes.length; i++) {
    const d = frameTimes[i] - frameTimes[i - 1]
    if (d > 0.0005 && d < 0.2) diffs.push(d)
  }
  if (diffs.length < 5) return null
  diffs.sort((a, b) => a - b)
  const median = diffs[Math.floor(diffs.length / 2)]
  const fps = 1 / median
  // Ajusta a los valores habituales si está cerca.
  for (const common of [24, 25, 30, 50, 60, 120, 240]) if (Math.abs(fps - common) / common < 0.06) return common
  return Math.round(fps)
}
