import { loadRatio, sessionCompliance, weeklyLoad } from './compliance'
import { daysSinceProgramEnd, type ProgramDoc } from './programs'
import type { ClientDoc, SessionDoc, Wellness, WithId } from './types'

const DAY = 24 * 60 * 60 * 1000

/** Días que hay que pasar sin entrenar para que un cliente salga en «Necesitan atención». */
export const INACTIVE_DAYS = 7
/** Cuántos días de sesiones lee el panel (las más antiguas no hacen falta y gastarían lecturas). */
export const DASHBOARD_WINDOW_DAYS = 28

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** Lunes de la semana de esa fecha (semana española: de lunes a domingo). */
export function startOfWeek(d: Date): Date {
  const day = startOfDay(d)
  const offset = (day.getDay() + 6) % 7
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() - offset)
}

export function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY)
}

/** Sensaciones que conviene vigilar: poca energía o sueño (≤2), muchas agujetas o estrés (≥4). */
export function wellnessWarnings(w: Wellness | undefined): string[] {
  if (!w) return []
  const out: string[] = []
  if (w.energy != null && w.energy <= 2) out.push('poca energía')
  if (w.sleep != null && w.sleep <= 2) out.push('ha dormido mal')
  if (w.soreness != null && w.soreness >= 4) out.push('muchas agujetas')
  if (w.stress != null && w.stress >= 4) out.push('mucho estrés')
  return out
}

export interface Attention {
  client: WithId<ClientDoc>
  reason: 'inactive' | 'wellness' | 'noProgram' | 'plan' | 'load' | 'programEnded'
  text: string
  /** Para ordenar: lo más urgente primero. */
  weight: number
}

export interface Dashboard {
  activeClients: number
  sessionsThisWeek: number
  sessionsLastWeek: number
  activeThisWeek: number
  activePrograms: number
  /** Entrenamientos terminados por día, de hace 6 días a hoy. */
  daily: { date: Date; count: number }[]
  /** Entrenamientos terminados por semana, de hace 3 semanas a esta. */
  weekly: { start: Date; count: number }[]
  attention: Attention[]
  inProgress: { client: WithId<ClientDoc>; session: WithId<SessionDoc> }[]
  recent: { client: WithId<ClientDoc> | undefined; session: WithId<SessionDoc> }[]
}

const time = (s: SessionDoc) => s.startedAt?.toMillis?.() ?? 0

/**
 * Calcula todo el panel a partir de los clientes, las sesiones de las últimas semanas y las rutinas.
 * Función pura: no lee nada, así se puede probar y no gasta lecturas extra.
 */
export function computeDashboard(
  clients: WithId<ClientDoc>[],
  sessions: WithId<SessionDoc>[],
  programs: (Pick<ProgramDoc, 'clientId' | 'status'> & Partial<Pick<ProgramDoc, 'name' | 'startDate' | 'weeks'>>)[],
  now = new Date(),
): Dashboard {
  const active = clients.filter((c) => c.status === 'active')
  const byId = new Map(clients.map((c) => [c.id, c]))
  const completed = sessions.filter((s) => s.status === 'completed').sort((a, b) => time(b) - time(a))
  const weekStart = startOfWeek(now).getTime()
  const lastWeekStart = weekStart - 7 * DAY

  const inWeek = completed.filter((s) => time(s) >= weekStart)
  const daily = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i)
    const from = date.getTime()
    return { date, count: completed.filter((s) => time(s) >= from && time(s) < from + DAY).length }
  })
  const weekly = Array.from({ length: 4 }, (_, i) => {
    const start = new Date(weekStart - (3 - i) * 7 * DAY)
    const from = start.getTime()
    return { start, count: completed.filter((s) => time(s) >= from && time(s) < from + 7 * DAY).length }
  })

  const lastByClient = new Map<string, WithId<SessionDoc>>()
  for (const s of completed) if (!lastByClient.has(s.clientId)) lastByClient.set(s.clientId, s)
  const withActiveProgram = new Set(programs.filter((p) => p.status === 'active' && p.clientId).map((p) => p.clientId))

  const attention: Attention[] = []
  for (const c of active) {
    const last = lastByClient.get(c.id)
    const days = last ? daysBetween(last.startedAt.toDate(), now) : null
    if (days == null) {
      // Recién dados de alta (menos de una semana) no se marcan todavía.
      const since = c.startDate?.toDate?.()
      if (!since || daysBetween(since, now) >= INACTIVE_DAYS)
        attention.push({ client: c, reason: 'inactive', text: `Sin entrenar en más de ${DASHBOARD_WINDOW_DAYS / 7} semanas`, weight: 100 })
    } else if (days >= INACTIVE_DAYS) {
      attention.push({ client: c, reason: 'inactive', text: `${days} días sin entrenar`, weight: 50 + days })
    }
    const warn = last && days != null && days <= 7 ? wellnessWarnings(last.wellness) : []
    if (warn.length) attention.push({ client: c, reason: 'wellness', text: `Último entreno: ${warn.join(', ')}`, weight: 40 })
    // Último entreno muy lejos del plan: pocas series hechas o mucho más al fallo de lo previsto.
    if (last && days != null && days <= 7) {
      const p = sessionCompliance(last)
      const harder = p.deviations.filter((d) => d.kind === 'harder').length
      if (p.ratio < 0.7) attention.push({ client: c, reason: 'plan', text: `Último entreno: ${p.setsDone} de ${p.setsPlanned} series del plan`, weight: 35 })
      else if (harder) attention.push({ client: c, reason: 'plan', text: `Último entreno: más al fallo de lo previsto en ${harder} ${harder === 1 ? 'ejercicio' : 'ejercicios'}`, weight: 30 })
    }
    // Subida brusca de carga (esfuerzo × minutos): esta semana un 50 % o más por encima de la media de las 3 anteriores.
    const ratio = loadRatio(weeklyLoad(completed.filter((s) => s.clientId === c.id), 4, now))
    if (ratio != null && ratio >= 1.5)
      attention.push({ client: c, reason: 'load', text: `Carga de la semana ${Math.round((ratio - 1) * 100)} % por encima de lo habitual`, weight: 45 })
    // Rutina activa cuyo calendario ya terminó: el cliente repite la última semana sin saberlo.
    for (const p of programs) {
      if (p.status !== 'active' || p.clientId !== c.id || !p.weeks || p.startDate === undefined) continue
      const ended = daysSinceProgramEnd({ startDate: p.startDate, weeks: p.weeks }, now)
      if (ended != null)
        attention.push({ client: c, reason: 'programEnded', text: `La rutina «${p.name ?? ''}» terminó ${ended === 0 ? 'hoy' : ended === 1 ? 'ayer' : `hace ${ended} días`}: prepara la siguiente`, weight: 20 })
    }
    if (!withActiveProgram.has(c.id)) attention.push({ client: c, reason: 'noProgram', text: 'Sin rutina activa', weight: 10 })
  }
  attention.sort((a, b) => b.weight - a.weight || a.client.displayName.localeCompare(b.client.displayName, 'es'))

  const inProgress = sessions
    .filter((s) => s.status === 'in_progress' && byId.has(s.clientId) && now.getTime() - time(s) < DAY)
    .map((s) => ({ client: byId.get(s.clientId)!, session: s }))

  return {
    activeClients: active.length,
    sessionsThisWeek: inWeek.length,
    sessionsLastWeek: completed.filter((s) => time(s) >= lastWeekStart && time(s) < weekStart).length,
    activeThisWeek: new Set(inWeek.map((s) => s.clientId)).size,
    activePrograms: withActiveProgram.size,
    daily,
    weekly,
    attention,
    inProgress,
    recent: completed.slice(0, 6).map((s) => ({ client: byId.get(s.clientId), session: s })),
  }
}
