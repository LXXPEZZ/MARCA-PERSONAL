import type { Sex } from '../../lib/bodycomp'
import { TEST_BY_KEY } from '../../lib/performance'
import { BODY_METRIC_BY_KEY, bodySeries, perfSeries, type BodyMetric, type PerfSeries } from '../../lib/progress'
import type { BodyMeasurementDoc, GoalDoc, PerformanceTestDoc, SessionDoc, WithId } from '../../lib/types'

export type PerfRow = WithId<PerformanceTestDoc>

export interface ProgressData {
  sessions: WithId<SessionDoc>[]
  measurements: WithId<BodyMeasurementDoc>[]
  tests: PerfRow[]
  goals: WithId<GoalDoc>[]
  sex: Sex | null
  birthDate: string
}

/** Quién mira y qué puede hacer. */
export interface ProgressContext {
  athleteId: string
  /** trainerId que llevan sus registros (el de su entrenador, o el suyo si es independiente o entrenador para sí). */
  coachId: string
  viewerId: string
  /** El entrenador que mira a un cliente pasa su uid (lo exigen las reglas). */
  queryTrainerId?: string
  /** Si esta persona registra entrenamientos en la app (el entrenador para sí mismo, no). */
  training: boolean
  /** Dónde se registran las medidas y las pruebas. */
  measureLink?: string
  perfLink: string
  /** «tu» o «su»: cómo se habla a quien mira. */
  you: boolean
}

export const hasLabel = (test: string) => !!TEST_BY_KEY.get(test)?.label

export function allPerfSeries(tests: PerfRow[]): PerfSeries<PerfRow>[] {
  return perfSeries(tests, hasLabel)
}

export function seriesName(s: Pick<PerfSeries, 'test' | 'label'>): string {
  const t = TEST_BY_KEY.get(s.test)
  return `${t?.name ?? s.test}${s.label ? ` · ${s.label}` : ''}`
}

export function bodyPoints(d: ProgressData, metric: BodyMetric) {
  return bodySeries(d.measurements, metric, d.sex, d.birthDate)
}

/** Valor actual de un objetivo: el último registro real de lo que mide, o el que se apuntó a mano. */
export function goalCurrent(g: GoalDoc, d: ProgressData, series: PerfSeries<PerfRow>[]): { value: number | null; date: string | null } {
  if (g.source === 'manual') return { value: g.currentValue, date: null }
  if (g.source === 'body') {
    if (!BODY_METRIC_BY_KEY.has(g.ref as BodyMetric)) return { value: null, date: null }
    const pts = bodyPoints(d, g.ref as BodyMetric)
    const last = pts[pts.length - 1]
    return last ? { value: last.value, date: last.date } : { value: null, date: null }
  }
  const s = series.find((x) => x.key === g.ref)
  const last = s?.results[s.results.length - 1]
  return last ? { value: last.value, date: last.date } : { value: null, date: null }
}
