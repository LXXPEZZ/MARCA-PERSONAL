import { NUTRITION_LIMITS } from './nutrition/profile'
import type { Competition } from './nutrition/types'
import { toISO } from './calendar'

/**
 * Importar partidos al calendario sin servidor: todo ocurre en el navegador.
 * - Archivo de calendario (.ics), el formato estándar que exportan Google Calendar, Outlook y muchas apps de clubes.
 * - Lista pegada (p. ej. copiada de la web de la federación): una línea por partido con fecha, hora opcional y nombre.
 */

export interface ImportResult {
  /** Partidos nuevos que se pueden añadir (futuros, sin repetir días ya ocupados). */
  added: Competition[]
  /** Fechas encontradas que ya tenían competición apuntada. */
  duplicates: number
  /** Partidos con fecha anterior a hoy. */
  past: number
  /** No caben por el tope de competiciones guardadas. */
  overLimit: number
}

const pad = (n: number) => String(n).padStart(2, '0')

const validDate = (y: number, m: number, d: number) => {
  const dt = new Date(y, m - 1, d)
  return y >= 2000 && y <= 2100 && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

const cleanName = (s: string) =>
  s
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—·|,;:]+|[\s\-–—·|,;:]+$/g, '')
    .slice(0, 80)

/** Lee los eventos de un archivo .ics (VEVENT con DTSTART y SUMMARY). */
export function parseICS(text: string, kind: Competition['kind'] = 'match'): Competition[] {
  // Las líneas largas se parten y continúan con un espacio o tabulador al principio.
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  const out: Competition[] = []
  let ev: { start?: string; summary?: string; cancelled?: boolean } | null = null
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') ev = {}
    else if (line === 'END:VEVENT') {
      const parsed = ev?.start && !ev.cancelled ? icsDate(ev.start) : null
      if (parsed) out.push({ date: parsed.date, name: cleanName(unescapeICS(ev?.summary ?? '')) || 'Partido', kind, ...(parsed.time ? { time: parsed.time } : {}) })
      ev = null
    } else if (ev) {
      const idx = line.indexOf(':')
      if (idx < 0) continue
      const key = line.slice(0, idx).split(';')[0].toUpperCase()
      const value = line.slice(idx + 1).trim()
      if (key === 'DTSTART') ev.start = value
      else if (key === 'SUMMARY') ev.summary = value
      else if (key === 'STATUS' && value.toUpperCase() === 'CANCELLED') ev.cancelled = true
    }
  }
  return out
}

function unescapeICS(s: string) {
  return s.replace(/\\[nN]/g, ' ').replace(/\\([,;\\])/g, '$1')
}

/** 20261205 → todo el día; 20261205T170000 → hora local; 20261205T160000Z → UTC pasada a la hora de este dispositivo. */
function icsDate(v: string): { date: string; time: string } | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{0,2}(Z)?)?$/.exec(v)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (!validDate(y, mo, d)) return null
  if (m[4] == null) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: '' }
  if (m[6]) {
    const local = new Date(Date.UTC(y, mo - 1, d, Number(m[4]), Number(m[5])))
    return { date: toISO(local), time: `${pad(local.getHours())}:${pad(local.getMinutes())}` }
  }
  return { date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}:${m[5]}` }
}

/**
 * Lista pegada: cada línea con una fecha (06/12/2026, 6-12-26 o 2026-12-06), una hora opcional (17:00 o 17h30)
 * y el resto como nombre. Las líneas sin fecha se ignoran.
 */
export function parsePasted(text: string, kind: Competition['kind'] = 'match'): Competition[] {
  const out: Competition[] = []
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim()
    if (!line) continue
    let date = ''
    const iso = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(line)
    const es = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/.exec(line)
    const hit = iso ?? es
    if (!hit) continue
    const [y, m, d] = iso
      ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
      : [es![3].length === 2 ? 2000 + Number(es![3]) : Number(es![3]), Number(es![2]), Number(es![1])]
    if (!validDate(y, m, d)) continue
    date = `${y}-${pad(m)}-${pad(d)}`
    line = line.replace(hit[0], ' ')
    let time = ''
    const t = /(?<!\d)([01]?\d|2[0-3])\s*(?::|h|\.)\s*([0-5]\d)(?!\d)/i.exec(line)
    if (t) {
      time = `${pad(Number(t[1]))}:${t[2]}`
      line = line.replace(t[0], ' ')
    }
    out.push({ date, name: cleanName(line) || 'Partido', kind, ...(time ? { time } : {}) })
  }
  return out
}

/**
 * Junta los partidos importados con los ya apuntados: solo futuros (desde hoy), uno por día (no pisa lo que ya había)
 * y sin pasar del tope de competiciones.
 */
export function mergeImport(existing: Competition[], incoming: Competition[], today: string): ImportResult {
  const taken = new Set(existing.map((c) => c.date))
  const kept = existing.filter((c) => c.date >= today).length
  const room = Math.max(0, NUTRITION_LIMITS.competitions - kept)
  const added: Competition[] = []
  let duplicates = 0
  let past = 0
  let overLimit = 0
  for (const c of [...incoming].sort((a, b) => a.date.localeCompare(b.date))) {
    if (c.date < today) past++
    else if (taken.has(c.date)) duplicates++
    else if (added.length >= room) overLimit++
    else {
      taken.add(c.date)
      added.push(c)
    }
  }
  return { added, duplicates, past, overLimit }
}
