import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc, type Firestore } from 'firebase/firestore'
import type { PerformanceTestDoc, WithId } from './types'

/**
 * Catálogo de pruebas de rendimiento.
 * Para añadir una prueba nueva basta con añadir una entrada a TESTS: la pantalla, las gráficas,
 * las comparativas y el guardado funcionan solos. Las reglas de Firestore solo comprueban la forma general.
 */

export const CATEGORIES = [
  { key: 'strength', name: 'Fuerza', text: 'Tests de fuerza máxima y resistencia muscular.' },
  { key: 'power', name: 'Potencia', text: 'Saltos y lanzamientos.' },
  { key: 'speed', name: 'Velocidad', text: 'Sprints en línea recta.' },
  { key: 'agility', name: 'Agilidad', text: 'Cambios de dirección.' },
  { key: 'endurance', name: 'Resistencia', text: 'Capacidad aeróbica y condición física.' },
  { key: 'mobility', name: 'Movilidad y estabilidad', text: 'Rango de movimiento, equilibrio y control.' },
] as const

export type CategoryKey = (typeof CATEGORIES)[number]['key']

export interface InputField {
  key: string
  label: string
  unit: string
  min: number
  max: number
  /** Si es false se puede dejar vacío. */
  required?: boolean
  integer?: boolean
  placeholder?: string
}

export interface Derived {
  label: string
  value: number
  unit: string
  decimals: number
}

export interface PerfTest {
  key: string
  category: CategoryKey
  name: string
  unit: string
  decimals: number
  /** Qué es mejor: un número más alto (salto) o más bajo (sprint). */
  better: 'higher' | 'lower'
  /** Rango válido del resultado principal. */
  min: number
  max: number
  /** Cómo se hace, en una frase. */
  how: string
  /** Pide el ejercicio o variante (en fuerza: «Sentadilla trasera»). */
  label?: { name: string; placeholder: string; required: boolean }
  /** Se mide en cada pierna o brazo: el resultado es la media y se calcula la asimetría. */
  sides?: boolean
  /** El resultado se calcula a partir de estos datos (p. ej. carga y repeticiones → 1RM estimado). */
  inputs?: InputField[]
  compute?: (x: Record<string, number>) => number | null
  /** Datos opcionales que se guardan junto al resultado (p. ej. peso corporal para la potencia). */
  optional?: InputField[]
  /** Resultados calculados que se muestran con cada registro. */
  derived?: (value: number, x: Record<string, number>, test: PerfTest) => Derived[]
}

const BODYWEIGHT: InputField = { key: 'bodyweight', label: 'Peso corporal', unit: 'kg', min: 20, max: 300, required: false, placeholder: 'Opcional' }

/** 1RM estimado: Brzycki hasta 10 repeticiones y Epley por encima (más fiable con series largas). */
export function estimate1RM(load: number, reps: number): number {
  if (reps <= 1) return load
  return reps <= 10 ? (load * 36) / (37 - reps) : load * (1 + reps / 30)
}

/** Potencia pico estimada a partir de la altura de salto (Sayers et al., 1999). */
export function sayersPower(heightCm: number, massKg: number): number {
  return 60.7 * heightCm + 45.3 * massKg - 2055
}

const relative = (value: number, x: Record<string, number>): Derived[] =>
  x.bodyweight ? [{ label: 'Fuerza relativa', value: value / x.bodyweight, unit: '× peso corporal', decimals: 2 }] : []

const jumpPower = (value: number, x: Record<string, number>): Derived[] => {
  if (!x.bodyweight) return []
  const p = sayersPower(value, x.bodyweight)
  return p > 0
    ? [
        { label: 'Potencia estimada', value: p, unit: 'W', decimals: 0 },
        { label: 'Potencia relativa', value: p / x.bodyweight, unit: 'W/kg', decimals: 1 },
      ]
    : []
}

const sprintSpeed = (meters: number) => (value: number): Derived[] =>
  value > 0 ? [{ label: 'Velocidad media', value: (meters / value) * 3.6, unit: 'km/h', decimals: 1 }] : []

const vo2 = (v: number): Derived[] => (v > 0 ? [{ label: 'VO₂máx estimado', value: v, unit: 'ml/kg/min', decimals: 1 }] : [])

const sprint = (meters: number, max: number): PerfTest => ({
  key: `sprint${meters}`,
  category: 'speed',
  name: `Sprint ${meters} m`,
  unit: 's',
  decimals: 2,
  better: 'lower',
  min: 0.5,
  max,
  how: `Salida parado. Mejor de 2-3 intentos con descanso completo. Mejor con células fotoeléctricas o vídeo a cámara lenta.`,
  derived: sprintSpeed(meters),
})

export const TESTS: PerfTest[] = [
  // ---------- Fuerza ----------
  {
    key: 'rm1',
    category: 'strength',
    name: '1RM',
    unit: 'kg',
    decimals: 1,
    better: 'higher',
    min: 1,
    max: 600,
    how: 'Carga máxima con la que se completa una repetición con buena técnica.',
    label: { name: 'Ejercicio', placeholder: 'Sentadilla trasera', required: true },
    optional: [BODYWEIGHT],
    derived: relative,
  },
  {
    key: 'rmEst',
    category: 'strength',
    name: '1RM estimado',
    unit: 'kg',
    decimals: 1,
    better: 'higher',
    min: 1,
    max: 600,
    how: 'Una serie al fallo técnico con una carga submáxima (idealmente 3-10 repeticiones). Se estima el 1RM.',
    label: { name: 'Ejercicio', placeholder: 'Press banca', required: true },
    inputs: [
      { key: 'load', label: 'Carga', unit: 'kg', min: 1, max: 500 },
      { key: 'reps', label: 'Repeticiones', unit: 'reps', min: 1, max: 30, integer: true },
    ],
    compute: (x) => (x.load && x.reps ? estimate1RM(x.load, x.reps) : null),
    optional: [BODYWEIGHT],
    derived: relative,
  },
  {
    key: 'pushups',
    category: 'strength',
    name: 'Flexiones máximas',
    unit: 'reps',
    decimals: 0,
    better: 'higher',
    min: 0,
    max: 300,
    how: 'Máximo de flexiones seguidas con técnica correcta (pecho cerca del suelo, cuerpo alineado).',
  },
  {
    key: 'pullups',
    category: 'strength',
    name: 'Dominadas máximas',
    unit: 'reps',
    decimals: 0,
    better: 'higher',
    min: 0,
    max: 100,
    how: 'Máximo de dominadas desde brazos estirados hasta barbilla por encima de la barra.',
  },
  {
    key: 'grip',
    category: 'strength',
    name: 'Dinamometría de mano',
    unit: 'kg',
    decimals: 1,
    better: 'higher',
    min: 1,
    max: 150,
    how: 'Fuerza de agarre con dinamómetro. Mejor de 2 intentos por mano.',
    sides: true,
  },
  // ---------- Potencia ----------
  {
    key: 'cmj',
    category: 'power',
    name: 'CMJ',
    unit: 'cm',
    decimals: 1,
    better: 'higher',
    min: 1,
    max: 120,
    how: 'Salto con contramovimiento, manos en la cintura. Mejor de 3 intentos.',
    optional: [BODYWEIGHT],
    derived: jumpPower,
  },
  {
    key: 'sj',
    category: 'power',
    name: 'Squat Jump',
    unit: 'cm',
    decimals: 1,
    better: 'higher',
    min: 1,
    max: 120,
    how: 'Salto desde media sentadilla parada 2-3 s, sin contramovimiento, manos en la cintura.',
    optional: [BODYWEIGHT],
    derived: jumpPower,
  },
  {
    key: 'abalakov',
    category: 'power',
    name: 'Abalakov',
    unit: 'cm',
    decimals: 1,
    better: 'higher',
    min: 1,
    max: 130,
    how: 'Salto con contramovimiento y ayuda de brazos.',
    optional: [BODYWEIGHT],
    derived: jumpPower,
  },
  {
    key: 'broadJump',
    category: 'power',
    name: 'Salto horizontal',
    unit: 'cm',
    decimals: 0,
    better: 'higher',
    min: 20,
    max: 400,
    how: 'Salto de longitud a pies juntos. Se mide hasta el talón más atrasado. Mejor de 3.',
  },
  {
    key: 'hop',
    category: 'power',
    name: 'Salto a una pierna',
    unit: 'cm',
    decimals: 0,
    better: 'higher',
    min: 10,
    max: 300,
    how: 'Salto horizontal a una pierna, aterrizando con la misma. Útil para ver asimetrías.',
    sides: true,
  },
  {
    key: 'rsi',
    category: 'power',
    name: 'Drop Jump (RSI)',
    unit: 'RSI',
    decimals: 2,
    better: 'higher',
    min: 0.1,
    max: 5,
    how: 'Caída desde un cajón y rebote lo más alto y rápido posible. RSI = altura (m) / tiempo de contacto (s).',
    inputs: [
      { key: 'height', label: 'Altura del salto', unit: 'cm', min: 1, max: 120 },
      { key: 'contact', label: 'Tiempo de contacto', unit: 'ms', min: 50, max: 1000, integer: true },
      { key: 'box', label: 'Altura del cajón', unit: 'cm', min: 5, max: 100, required: false, placeholder: 'Opcional' },
    ],
    compute: (x) => (x.height && x.contact ? x.height / 100 / (x.contact / 1000) : null),
  },
  {
    key: 'medball',
    category: 'power',
    name: 'Lanzamiento de balón medicinal',
    unit: 'm',
    decimals: 2,
    better: 'higher',
    min: 0.5,
    max: 30,
    how: 'Lanzamiento desde el pecho, sentado o de pie. Indica el peso del balón.',
    label: { name: 'Balón y variante', placeholder: '3 kg, desde el pecho', required: false },
  },
  // ---------- Velocidad ----------
  sprint(5, 5),
  sprint(10, 6),
  sprint(20, 8),
  sprint(30, 10),
  // ---------- Agilidad ----------
  {
    key: 't505',
    category: 'agility',
    name: '505',
    unit: 's',
    decimals: 2,
    better: 'lower',
    min: 1,
    max: 6,
    how: 'Carrera de 10 m, cambio de dirección de 180° y 5 m de vuelta cronometrados. Con cada pierna de giro.',
    sides: true,
  },
  {
    key: 'tTest',
    category: 'agility',
    name: 'T-Test',
    unit: 's',
    decimals: 2,
    better: 'lower',
    min: 5,
    max: 25,
    how: 'Recorrido en T: 10 m adelante, 5 m a cada lado en desplazamiento lateral y 10 m atrás.',
  },
  {
    key: 'illinois',
    category: 'agility',
    name: 'Illinois',
    unit: 's',
    decimals: 2,
    better: 'lower',
    min: 10,
    max: 30,
    how: 'Recorrido de 10 × 5 m con slalom entre 4 conos.',
  },
  {
    key: 'proAgility',
    category: 'agility',
    name: '5-10-5 (Pro Agility)',
    unit: 's',
    decimals: 2,
    better: 'lower',
    min: 3,
    max: 10,
    how: '5 m a un lado, 10 m al otro y 5 m de vuelta al centro.',
  },
  // ---------- Resistencia ----------
  {
    key: 'cooper',
    category: 'endurance',
    name: 'Test de Cooper',
    unit: 'm',
    decimals: 0,
    better: 'higher',
    min: 500,
    max: 5000,
    how: 'Máxima distancia corriendo en 12 minutos.',
    derived: (v) => vo2((v - 504.9) / 44.73),
  },
  {
    key: 'navette',
    category: 'endurance',
    name: 'Course Navette',
    unit: 'palier',
    decimals: 1,
    better: 'higher',
    min: 1,
    max: 21,
    how: 'Ida y vuelta de 20 m siguiendo los pitidos; empieza a 8,5 km/h y sube 0,5 km/h cada palier (minuto).',
    derived: (v) => [
      { label: 'Velocidad final', value: 8 + 0.5 * v, unit: 'km/h', decimals: 1 },
      ...vo2(-24.4 + 6 * (8 + 0.5 * v)),
    ],
  },
  {
    key: 'yoyo1',
    category: 'endurance',
    name: 'Yo-Yo IR1',
    unit: 'm',
    decimals: 0,
    better: 'higher',
    min: 40,
    max: 4000,
    how: 'Yo-Yo intermitente de recuperación nivel 1: 2 × 20 m con 10 s de recuperación, a ritmo creciente.',
    derived: (v) => vo2(v * 0.0084 + 36.4),
  },
  {
    key: 'restingHr',
    category: 'endurance',
    name: 'Frecuencia cardiaca en reposo',
    unit: 'lpm',
    decimals: 0,
    better: 'lower',
    min: 25,
    max: 120,
    how: 'Al despertar, tumbado, antes de levantarse. Media de 3 mañanas.',
  },
  // ---------- Movilidad y estabilidad ----------
  {
    key: 'sitReach',
    category: 'mobility',
    name: 'Sit and Reach',
    unit: 'cm',
    decimals: 1,
    better: 'higher',
    min: -40,
    max: 60,
    how: 'Sentado, piernas estiradas: distancia que alcanzan los dedos respecto a los pies (negativo si no llega).',
  },
  {
    key: 'kneeToWall',
    category: 'mobility',
    name: 'Rodilla a la pared (tobillo)',
    unit: 'cm',
    decimals: 1,
    better: 'higher',
    min: 0,
    max: 25,
    how: 'Distancia máxima del pie a la pared tocando con la rodilla sin levantar el talón.',
    sides: true,
  },
  {
    key: 'yBalance',
    category: 'mobility',
    name: 'Y-Balance (compuesto)',
    unit: '%',
    decimals: 1,
    better: 'higher',
    min: 20,
    max: 200,
    how: 'Alcance en 3 direcciones sobre una pierna, normalizado por la longitud de la pierna.',
    sides: true,
  },
  {
    key: 'balance',
    category: 'mobility',
    name: 'Equilibrio a una pierna (ojos cerrados)',
    unit: 's',
    decimals: 0,
    better: 'higher',
    min: 0,
    max: 300,
    how: 'Tiempo sobre una pierna con los ojos cerrados hasta perder la posición.',
    sides: true,
  },
  {
    key: 'plank',
    category: 'mobility',
    name: 'Plancha frontal',
    unit: 's',
    decimals: 0,
    better: 'higher',
    min: 0,
    max: 1800,
    how: 'Tiempo en plancha con antebrazos y cuerpo alineado.',
  },
  {
    key: 'fms',
    category: 'mobility',
    name: 'FMS (total)',
    unit: 'puntos',
    decimals: 0,
    better: 'higher',
    min: 0,
    max: 21,
    how: 'Functional Movement Screen: 7 patrones puntuados de 0 a 3.',
  },
]

export const TEST_BY_KEY = new Map(TESTS.map((t) => [t.key, t]))

export function testsOf(category: CategoryKey): PerfTest[] {
  return TESTS.filter((t) => t.category === category)
}

export function formatValue(v: number, decimals: number): string {
  return v.toLocaleString('es-ES', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

/** Resultado principal a partir de lo que escribe la persona (directo, calculado o media de los dos lados). */
export function resultFrom(test: PerfTest, raw: { value: number | null; extra: Record<string, number> }): number | null {
  if (test.compute) return test.compute(raw.extra)
  if (test.sides) {
    const { left, right } = raw.extra
    if (left == null || right == null) return null
    return (left + right) / 2
  }
  return raw.value
}

/** Diferencia entre lados en %, sobre el mejor. */
export function asymmetry(test: PerfTest, x: Record<string, number>): number | null {
  if (!test.sides || x.left == null || x.right == null) return null
  const best = test.better === 'higher' ? Math.max(x.left, x.right) : Math.min(x.left, x.right)
  const worst = test.better === 'higher' ? Math.min(x.left, x.right) : Math.max(x.left, x.right)
  if (!best) return null
  return (Math.abs(best - worst) / Math.abs(best)) * 100
}

export function round(v: number, decimals: number): number {
  const f = 10 ** decimals
  return Math.round(v * f) / f
}

/** Si el cambio de a → b es una mejora para esta prueba. */
export function isImprovement(test: PerfTest, from: number, to: number): boolean {
  return test.better === 'higher' ? to > from : to < from
}

export interface TestStats {
  count: number
  last: WithId<PerformanceTestDoc>
  previous: WithId<PerformanceTestDoc> | null
  best: WithId<PerformanceTestDoc>
  first: WithId<PerformanceTestDoc>
}

/** Resultados ordenados del más antiguo al más reciente. */
export function chronological<T extends { date: string; createdAt?: { toMillis?: () => number } | null }>(list: T[]): T[] {
  return [...list].sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0))
}

export function statsOf(test: PerfTest, results: WithId<PerformanceTestDoc>[]): TestStats | null {
  if (!results.length) return null
  const list = chronological(results)
  const best = list.reduce((b, r) => (isImprovement(test, b.value, r.value) ? r : b))
  return { count: list.length, last: list[list.length - 1], previous: list.length > 1 ? list[list.length - 2] : null, best, first: list[0] }
}

/** Cambio de a → b en la unidad del test y en %. Positivo = mejora (aunque baje el tiempo). */
export function change(test: PerfTest, from: number, to: number): { diff: number; pct: number | null; better: boolean; same: boolean } {
  const diff = to - from
  return {
    diff,
    pct: from !== 0 ? (diff / Math.abs(from)) * 100 : null,
    better: isImprovement(test, from, to),
    same: round(diff, test.decimals) === 0,
  }
}

// ---------- Guardar ----------

export interface PerfInput {
  test: PerfTest
  date: string
  value: number
  extra: Record<string, number>
  label: string
  notes: string
}

export function addPerformanceTest(
  db: Firestore,
  who: { athleteId: string; trainerId: string; createdBy: string },
  input: PerfInput,
) {
  return addDoc(collection(db, 'performanceTests'), {
    ...who,
    test: input.test.key,
    category: input.test.category,
    date: input.date,
    value: round(input.value, Math.max(input.test.decimals, 2)),
    extra: input.extra,
    label: input.label.trim(),
    notes: input.notes.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export function updatePerformanceTest(db: Firestore, id: string, input: Omit<PerfInput, 'test'> & { test: PerfTest }) {
  return updateDoc(doc(db, 'performanceTests', id), {
    date: input.date,
    value: round(input.value, Math.max(input.test.decimals, 2)),
    extra: input.extra,
    label: input.label.trim(),
    notes: input.notes.trim(),
    updatedAt: serverTimestamp(),
  })
}

export function removePerformanceTest(db: Firestore, id: string) {
  return deleteDoc(doc(db, 'performanceTests', id))
}
