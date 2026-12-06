import type { Sex } from './bodycomp'
import { TEST_BY_KEY, isImprovement } from './performance'
import { BODY_METRICS, PERIODS, WELLNESS_KEYS, bodySeries, exerciseHistory, perfSeries, periodStart, sessionMinutes, sessionVolume, type BodyMetricDef, type PeriodKey } from './progress'
import type { BodyMeasurementDoc, PerformanceTestDoc, SessionDoc, WithId } from './types'

/**
 * INFORMES: resumen de un periodo para imprimir o guardar en PDF, y exportación a CSV (Excel).
 * Todo se calcula en el navegador con los datos que ya se leen en Mi Progreso: sin colecciones nuevas ni servidor.
 */

const DAY = 86400000
const pad = (n: number) => String(n).padStart(2, '0')
export const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const ms = (s: Pick<SessionDoc, 'startedAt'>) => s.startedAt?.toMillis?.() ?? 0

export interface ReportInput {
  sessions: WithId<SessionDoc>[]
  measurements: WithId<BodyMeasurementDoc>[]
  tests: WithId<PerformanceTestDoc>[]
  sex: Sex | null
  birthDate: string
}

export interface Change {
  start: number
  end: number
  startDate: string
  endDate: string
  diff: number
  pct: number | null
}

export interface BodyRow extends Change {
  metric: BodyMetricDef
}

export interface PerfRow extends Change {
  name: string
  unit: string
  decimals: number
  /** true si mejora, false si empeora, null si no cambia. */
  improved: boolean | null
}

export interface ExerciseRow extends Change {
  name: string
  days: number
}

export interface Report {
  /** AAAA-MM-DD; null = desde el primer registro. */
  from: string | null
  to: string
  periodLabel: string
  training: {
    sessions: number
    /** null si el periodo es «todo». */
    prevSessions: number | null
    minutes: number
    sets: number
    volume: number
    prevVolume: number | null
    /** Semanas del periodo y cuántas tuvieron al menos un entreno. */
    weeks: number
    activeWeeks: number
  }
  body: BodyRow[]
  performance: PerfRow[]
  exercises: ExerciseRow[]
  wellness: { label: string; goodIsHigh: boolean; value: number | null; count: number }[]
}

function change(start: { value: number; date: string }, end: { value: number; date: string }): Change {
  const diff = end.value - start.value
  return { start: start.value, end: end.value, startDate: start.date, endDate: end.date, diff, pct: start.value ? (diff / Math.abs(start.value)) * 100 : null }
}

/**
 * Punto de partida y final de una serie en el periodo: empieza en el último valor anterior al periodo
 * (o el primero dentro, si no lo hay) y acaba en el último del periodo. null si no hay nada en el periodo.
 */
export function startEnd<T extends { date: string; value: number }>(points: T[], from: string | null, to: string): { start: T; end: T } | null {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date)).filter((p) => p.date <= to)
  const inside = sorted.filter((p) => !from || p.date >= from)
  if (!inside.length) return null
  const before = from ? sorted.filter((p) => p.date < from) : []
  return { start: before[before.length - 1] ?? inside[0], end: inside[inside.length - 1] }
}

export function buildReport(input: ReportInput, period: PeriodKey, now = new Date()): Report {
  const fromDate = periodStart(period, now)
  const from = fromDate ? isoOf(fromDate) : null
  const to = isoOf(now)
  const days = PERIODS.find((p) => p.key === period)?.days ?? null
  const periodLabel = PERIODS.find((p) => p.key === period)?.label ?? ''

  // Entrenamiento
  const done = input.sessions.filter((s) => s.status === 'completed' && ms(s) > 0)
  const start = fromDate?.getTime() ?? Math.min(...done.map(ms), now.getTime())
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()
  const inside = done.filter((s) => ms(s) >= start && ms(s) < end)
  const prev = fromDate && days ? done.filter((s) => ms(s) >= start - days * DAY && ms(s) < start) : null
  const sets = inside.reduce((n, s) => n + s.exercises.reduce((m, e) => m + e.sets.filter((x) => x.done).length, 0), 0)
  const weekOf = (t: number) => {
    const d = new Date(t)
    return isoOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)))
  }
  const weeks = Math.max(1, Math.ceil((end - start) / (7 * DAY)))
  const activeWeeks = new Set(inside.map((s) => weekOf(ms(s)))).size

  // Composición corporal: solo las medidas que cambian en el periodo
  const body: BodyRow[] = []
  for (const metric of BODY_METRICS) {
    const se = startEnd(bodySeries(input.measurements, metric.key, input.sex, input.birthDate), from, to)
    if (se) body.push({ metric, ...change(se.start, se.end) })
  }

  // Rendimiento: cada prueba (y variante) con algún resultado en el periodo
  const hasLabel = (t: string) => !!TEST_BY_KEY.get(t)?.label
  const performance: PerfRow[] = []
  for (const s of perfSeries(input.tests, hasLabel)) {
    const test = TEST_BY_KEY.get(s.test)
    if (!test) continue
    const se = startEnd(s.results, from, to)
    if (!se) continue
    const c = change(se.start, se.end)
    performance.push({
      name: `${test.name}${s.label ? ` · ${s.label}` : ''}`,
      unit: test.unit,
      decimals: test.decimals,
      improved: c.diff === 0 || se.start === se.end ? null : isImprovement(test, c.start, c.end),
      ...c,
    })
  }

  // Ejercicios más trabajados en el periodo: mejor 1RM estimado al principio y al final
  const exercises: ExerciseRow[] = exerciseHistory(inside)
    .map((h) => {
      const pts = h.points.filter((p) => p.e1rm > 0)
      if (!pts.length) return null
      const first = pts[0]
      const last = pts[pts.length - 1]
      return { name: h.name, days: h.points.length, ...change({ value: first.e1rm, date: first.date }, { value: last.e1rm, date: last.date }) }
    })
    .filter((x): x is ExerciseRow => x != null)
    .slice(0, 8)

  // Bienestar: media de cada sensación en el periodo
  const wellness = WELLNESS_KEYS.map((w) => {
    const vals = inside.map((s) => s.wellness?.[w.key]).filter((v): v is number => typeof v === 'number')
    return { label: w.label, goodIsHigh: w.goodIsHigh, value: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null, count: vals.length }
  })

  return {
    from,
    to,
    periodLabel,
    training: {
      sessions: inside.length,
      prevSessions: prev ? prev.length : null,
      minutes: Math.round(inside.reduce((n, s) => n + sessionMinutes(s), 0)),
      sets,
      volume: inside.reduce((v, s) => v + sessionVolume(s), 0),
      prevVolume: prev ? prev.reduce((v, s) => v + sessionVolume(s), 0) : null,
      weeks,
      activeWeeks,
    },
    body,
    performance,
    exercises,
    wellness,
  }
}

// ---------- CSV ----------

type Cell = string | number | null | undefined

/** Número con coma decimal, como lo espera Excel en español. */
const cellNum = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100).replace('.', ','))

/** CSV con «;» de separador (Excel en español lo abre bien) y comillas cuando hace falta. */
export function toCSV(rows: Cell[][]): string {
  return rows
    .map((r) =>
      r
        .map((c) => {
          if (c == null) return ''
          if (typeof c === 'number') return Number.isFinite(c) ? cellNum(c) : ''
          // Evita que Excel interprete el texto como fórmula.
          const s = /^[=+\-@\t\r]/.test(c) ? `'${c}` : c
          return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
        })
        .join(';'),
    )
    .join('\r\n')
}

const inRange = (date: string, from: string | null, to: string) => (!from || date >= from) && date <= to
const timeOf = (t: number) => {
  const d = new Date(t)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Una fila por serie hecha (o por ejercicio sin series). */
export function sessionsCSV(sessions: WithId<SessionDoc>[], from: string | null, to: string): string {
  const rows: Cell[][] = [['Fecha', 'Hora', 'Entrenamiento', 'Ejercicio', 'Serie', 'Kg', 'Repeticiones', 'RPE', 'RIR', 'Notas']]
  const list = sessions.filter((s) => s.status === 'completed' && ms(s) > 0 && inRange(isoOf(new Date(ms(s))), from, to)).sort((a, b) => ms(a) - ms(b))
  for (const s of list) {
    const date = isoOf(new Date(ms(s)))
    for (const e of s.exercises) {
      const done = e.sets.filter((x) => x.done)
      if (!done.length) rows.push([date, timeOf(ms(s)), s.title ?? '', e.name, null, null, null, null, null, e.notes])
      done.forEach((x, i) => rows.push([date, timeOf(ms(s)), s.title ?? '', e.name, i + 1, x.weightKg, x.reps, x.rpe, x.rir ?? null, x.notes]))
    }
  }
  return toCSV(rows)
}

export function measurementsCSV(input: ReportInput, from: string | null, to: string): string {
  const dates = [...new Set(input.measurements.map((m) => m.date))].filter((d) => inRange(d, from, to)).sort()
  const series = BODY_METRICS.map((m) => ({ m, byDate: new Map(bodySeries(input.measurements, m.key, input.sex, input.birthDate).map((p) => [p.date, p.value])) })).filter((s) =>
    dates.some((d) => s.byDate.has(d)),
  )
  const rows: Cell[][] = [['Fecha', ...series.map((s) => `${s.m.label} (${s.m.unit})`)]]
  for (const d of dates) rows.push([d, ...series.map((s) => s.byDate.get(d) ?? null)])
  return toCSV(rows)
}

export function testsCSV(tests: WithId<PerformanceTestDoc>[], from: string | null, to: string): string {
  const rows: Cell[][] = [['Fecha', 'Prueba', 'Variante', 'Resultado', 'Unidad', 'Notas']]
  for (const t of [...tests].filter((t) => inRange(t.date, from, to)).sort((a, b) => a.date.localeCompare(b.date))) {
    const test = TEST_BY_KEY.get(t.test)
    rows.push([t.date, test?.name ?? t.test, t.label, t.value, test?.unit ?? '', t.notes])
  }
  return toCSV(rows)
}

/** Descarga un CSV con BOM para que Excel reconozca los acentos. */
export function downloadCSV(csv: string, filename: string) {
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Nombre de archivo seguro: «informe-marcos-2026-12-06». */
export function fileSlug(...parts: string[]): string {
  return parts
    .join('-')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}
