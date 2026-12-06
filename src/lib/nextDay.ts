import { currentWeekIndex, type ProgramDay, type ProgramDoc } from './programs'
import type { SessionDoc } from './types'

/**
 * «HOY TOCA»: el siguiente día de la rutina que aún no se ha hecho esta semana (de lunes a domingo).
 * Un día cuenta como hecho si hay un entreno de esta semana con el mismo título que pone la app al empezarlo
 * («Rutina · Semana · Día»). Si ya están todos, la semana está completa.
 */
export function sessionTitle(program: Pick<ProgramDoc, 'name' | 'weeks'>, weekIndex: number, day: Pick<ProgramDay, 'name'>): string {
  return [program.name, program.weeks.length > 1 ? program.weeks[weekIndex].name : '', day.name].filter(Boolean).join(' · ')
}

function mondayOf(d: Date): number {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x.getTime()
}

export interface NextDay {
  weekIndex: number
  day: ProgramDay
  /** Días de la semana ya hechos y total. */
  done: number
  total: number
}

export function nextDay(
  program: Pick<ProgramDoc, 'name' | 'weeks' | 'startDate'>,
  sessions: Pick<SessionDoc, 'title' | 'status' | 'startedAt'>[],
  today = new Date(),
): NextDay | 'week-done' | null {
  if (!program.weeks.length) return null
  const wi = currentWeekIndex(program, today)
  const week = program.weeks[wi]
  const days = week.days.filter((d) => d.blocks.some((b) => b.exercises.length > 0))
  if (!days.length) return null
  const from = mondayOf(today)
  const doneTitles = new Set(
    sessions.filter((s) => s.status === 'completed' && (s.startedAt?.toMillis?.() ?? 0) >= from).map((s) => s.title ?? ''),
  )
  const pending = days.filter((d) => !doneTitles.has(sessionTitle(program, wi, d)))
  if (!pending.length) return 'week-done'
  return { weekIndex: wi, day: pending[0], done: days.length - pending.length, total: days.length }
}
