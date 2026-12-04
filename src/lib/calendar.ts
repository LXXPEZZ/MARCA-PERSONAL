import { doc, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore'
import type { ProgramDoc } from './programs'
import { NUTRITION_LIMITS } from './nutrition/profile'
import type { Competition, DayType, WeekDay } from './nutrition/types'
import type { SessionDoc, WithId } from './types'

/**
 * Calendario de ALM Performance. Junta en cada día lo que ya existe, sin duplicar datos:
 * - la semana tipo y las competiciones (activityCalendars/{uid}, la misma que usa Nutrición),
 * - los entrenamientos terminados (sessions),
 * - la semana de la rutina activa que toca (programs, por su fecha de inicio).
 */

export const toISO = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export const fromISO = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
/** 0 = lunes … 6 = domingo. */
export const weekday = (d: Date) => (d.getDay() + 6) % 7

/** Semanas (de lunes a domingo) que cubren el mes; incluye días del mes anterior y siguiente para completar. */
export function monthGrid(year: number, month: number): Date[][] {
  const first = new Date(year, month, 1)
  const start = new Date(year, month, 1 - weekday(first))
  const weeks: Date[][] = []
  for (let w = 0; w < 6; w++) {
    const days = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + i))
    if (w > 0 && days[0].getMonth() !== month) break
    weeks.push(days)
  }
  return weeks
}

export interface DayInfo {
  date: string
  type: DayType
  /** Hora habitual del entreno según la semana tipo. */
  time: WeekDay['time']
  /** Entreno con el equipo según la semana tipo (no cuenta si ese día hay competición). */
  team: boolean
  competition: Competition | null
  /** Entrenamientos terminados ese día. */
  sessions: WithId<SessionDoc>[]
  /** «Fuerza base · Semana 2», si una rutina activa con fecha cubre ese día. */
  programWeeks: string[]
}

export interface CalendarSources {
  week: WeekDay[] | null
  competitions: Competition[]
  sessions: WithId<SessionDoc>[]
  programs: WithId<ProgramDoc>[]
}

/** Semana de cada rutina activa que cae en esa fecha. */
export function programWeeksOn(programs: ProgramDoc[], iso: string): string[] {
  const day = fromISO(iso).getTime()
  return programs.flatMap((p) => {
    if (p.status !== 'active' || !p.startDate) return []
    const idx = Math.floor((day - fromISO(p.startDate).getTime()) / (7 * 86400000) + 1e-9)
    const w = p.weeks[idx]
    return idx >= 0 && w ? [`${p.name} · ${w.name || `Semana ${idx + 1}`}`] : []
  })
}

export function dayInfo(iso: string, src: CalendarSources): DayInfo {
  const wd = weekday(fromISO(iso))
  const competition = src.competitions.find((c) => c.date === iso) ?? null
  const template = src.week?.[wd]
  return {
    date: iso,
    type: competition ? 'competition' : (template?.type ?? 'rest'),
    time: template?.time ?? '',
    team: !competition && !!template?.team && template.type !== 'rest',
    competition,
    sessions: src.sessions.filter((s) => s.status === 'completed' && s.startedAt && toISO(s.startedAt.toDate()) === iso),
    programWeeks: programWeeksOn(src.programs, iso),
  }
}

/** Próximas competiciones (desde hoy), de la más cercana a la más lejana. */
export function upcoming(competitions: Competition[], today: string, max = 5): Competition[] {
  return competitions.filter((c) => c.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, max)
}

/** Solo se guarda `team` cuando es un día de entreno marcado con el equipo. */
const cleanDay = (d: WeekDay): WeekDay => ({ type: d.type, time: d.time, ...(d.team && d.type !== 'rest' ? { team: true } : {}) })

export const EMPTY_TEMPLATE: WeekDay[] = Array.from({ length: 7 }, () => ({ type: 'rest' as DayType, time: '' as WeekDay['time'] }))

/**
 * Guarda la semana tipo y las competiciones (las mismas que ve Nutrición). Las competiciones pasadas de hace más de un año
 * se quitan para no llegar al tope.
 */
export function saveCalendar(db: Firestore, uid: string, week: WeekDay[], competitions: Competition[]) {
  const yearAgo = toISO(new Date(new Date().getFullYear() - 1, new Date().getMonth(), new Date().getDate()))
  const list = competitions
    .filter((c) => c.date >= yearAgo)
    .map((c) => ({ date: c.date, name: c.name.trim().slice(0, 80), kind: c.kind, ...(c.time && /^\d{2}:\d{2}$/.test(c.time) ? { time: c.time } : {}) }))
    .sort((a, b) => a.date.localeCompare(b.date))
  return setDoc(doc(db, 'activityCalendars', uid), {
    week: week.length === 7 ? week.map(cleanDay) : EMPTY_TEMPLATE,
    competitions: list.slice(-NUTRITION_LIMITS.competitions),
    updatedAt: serverTimestamp(),
  })
}
