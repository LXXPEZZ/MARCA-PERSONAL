/**
 * Cálculos de composición corporal a partir de medidas manuales.
 *
 * Fuentes:
 * - Jackson AS, Pollock ML. Generalized equations for predicting body density of men. Br J Nutr. 1978;40:497-504.
 * - Jackson AS, Pollock ML, Ward A. Generalized equations for predicting body density of women.
 *   Med Sci Sports Exerc. 1980;12:175-181.
 * - Siri WE. Body composition from fluid spaces and density (1961): %grasa = 495 / densidad − 450.
 * - Índice cintura/altura: Ashwell M, Gibson S. BMJ Open 2016 (punto de corte práctico 0,5).
 *
 * Son estimaciones. Su error típico frente a métodos de referencia es de ±3-4 puntos de % de grasa,
 * y dependen mucho de que los pliegues se tomen siempre igual (mismo lado, misma persona, mismo plicómetro).
 */

export type Sex = 'male' | 'female'

export interface Skinfolds {
  chest: number | null
  abdomen: number | null
  thigh: number | null
  triceps: number | null
  suprailiac: number | null
  subscapular: number | null
  midaxillary: number | null
}

export const SKINFOLD_LABELS: Record<keyof Skinfolds, string> = {
  chest: 'Pectoral',
  abdomen: 'Abdominal',
  thigh: 'Muslo',
  triceps: 'Tríceps',
  suprailiac: 'Suprailíaco',
  subscapular: 'Subescapular',
  midaxillary: 'Axilar medio',
}

/** Pliegues de cada fórmula, en el orden en que suelen medirse. */
export const JP3_SITES: Record<Sex, (keyof Skinfolds)[]> = {
  male: ['chest', 'abdomen', 'thigh'],
  female: ['triceps', 'suprailiac', 'thigh'],
}
export const JP7_SITES: (keyof Skinfolds)[] = ['chest', 'midaxillary', 'triceps', 'subscapular', 'abdomen', 'suprailiac', 'thigh']

/** Edades de las muestras con las que se crearon las fórmulas. */
export const JP_AGE_RANGE: Record<Sex, [number, number]> = { male: [18, 61], female: [18, 55] }

function sumSites(s: Skinfolds, sites: (keyof Skinfolds)[]): number | null {
  let total = 0
  for (const site of sites) {
    const v = s[site]
    if (v == null || !Number.isFinite(v) || v <= 0) return null
    total += v
  }
  return total
}

/** Densidad corporal con Jackson-Pollock de 3 pliegues. */
export function densityJP3(sex: Sex, age: number, s: Skinfolds): number | null {
  const sum = sumSites(s, JP3_SITES[sex])
  if (sum == null) return null
  return sex === 'male'
    ? 1.10938 - 0.0008267 * sum + 0.0000016 * sum ** 2 - 0.0002574 * age
    : 1.0994921 - 0.0009929 * sum + 0.0000023 * sum ** 2 - 0.0001392 * age
}

/** Densidad corporal con Jackson-Pollock de 7 pliegues. */
export function densityJP7(sex: Sex, age: number, s: Skinfolds): number | null {
  const sum = sumSites(s, JP7_SITES)
  if (sum == null) return null
  return sex === 'male'
    ? 1.112 - 0.00043499 * sum + 0.00000055 * sum ** 2 - 0.00028826 * age
    : 1.097 - 0.00046971 * sum + 0.00000056 * sum ** 2 - 0.00012828 * age
}

/** % de grasa a partir de la densidad (ecuación de Siri). */
export function siri(density: number): number {
  return 495 / density - 450
}

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100
  return weightKg / (m * m)
}

/** Edad en años cumplidos en una fecha dada. Fechas en formato AAAA-MM-DD. */
export function ageAt(birthDate: string, date: string): number | null {
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate)
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!b || !d) return null
  let age = Number(d[1]) - Number(b[1])
  if (Number(d[2]) < Number(b[2]) || (d[2] === b[2] && Number(d[3]) < Number(b[3]))) age--
  return age >= 0 ? age : null
}

export interface MeasurementInput {
  weightKg: number | null
  heightCm: number | null
  waistCm: number | null
  hipCm: number | null
  skinfolds: Skinfolds
}

export interface BodyResults {
  bmi: number | null
  waistHeight: number | null
  waistHip: number | null
  /** % de grasa: 7 pliegues si están todos; si no, 3 pliegues. */
  fatPercent: number | null
  method: 'JP7' | 'JP3' | null
  fatMassKg: number | null
  leanMassKg: number | null
  sumSkinfolds: number | null
  /** Avisos que hay que enseñar junto al resultado. */
  warnings: string[]
}

export function computeResults(m: MeasurementInput, sex: Sex | null, age: number | null): BodyResults {
  const warnings: string[] = []
  const r: BodyResults = {
    bmi: m.weightKg && m.heightCm ? bmi(m.weightKg, m.heightCm) : null,
    waistHeight: m.waistCm && m.heightCm ? m.waistCm / m.heightCm : null,
    waistHip: m.waistCm && m.hipCm ? m.waistCm / m.hipCm : null,
    fatPercent: null,
    method: null,
    fatMassKg: null,
    leanMassKg: null,
    sumSkinfolds: null,
    warnings,
  }
  const values = Object.values(m.skinfolds).filter((v): v is number => v != null && v > 0)
  r.sumSkinfolds = values.length ? values.reduce((a, b) => a + b, 0) : null

  if (values.length === 0) return r
  if (!sex || age == null) {
    warnings.push('Para calcular el % de grasa, indica el sexo y la fecha de nacimiento en la ficha del cliente.')
    return r
  }
  const d7 = densityJP7(sex, age, m.skinfolds)
  const d3 = d7 == null ? densityJP3(sex, age, m.skinfolds) : null
  const density = d7 ?? d3
  if (density == null) {
    warnings.push(
      `Para el % de grasa faltan pliegues: ${JP3_SITES[sex].map((s) => SKINFOLD_LABELS[s].toLowerCase()).join(', ')} (3 pliegues) o los 7.`,
    )
    return r
  }
  r.method = d7 != null ? 'JP7' : 'JP3'
  r.fatPercent = siri(density)
  const [minAge, maxAge] = JP_AGE_RANGE[sex]
  if (age < minAge || age > maxAge) {
    warnings.push(`La fórmula se creó con personas de ${minAge} a ${maxAge} años; con ${age} años el resultado es menos fiable.`)
  }
  if (r.fatPercent < 2 || r.fatPercent > 60) {
    warnings.push('El resultado sale fuera de lo razonable. Revisa los pliegues introducidos.')
  }
  if (m.weightKg) {
    r.fatMassKg = (m.weightKg * r.fatPercent) / 100
    r.leanMassKg = m.weightKg - r.fatMassKg
  }
  return r
}
