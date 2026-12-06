import { collection, doc, serverTimestamp, setDoc, updateDoc, writeBatch, type Firestore, type Timestamp } from 'firebase/firestore'
import { toISO } from './calendar'

/**
 * MENSAJES Y CHECK-IN SEMANAL entre el entrenador y cada cliente. Todo en Firestore (plan gratuito), sin servidor:
 * - messages/{id}: un mensaje de la conversación de un cliente (clientId) con su entrenador (trainerId).
 * - messageReads/{lector}_{cliente}: hasta cuándo ha leído cada uno, para saber qué hay sin leer.
 * - checkins/{cliente}_{lunes}: el resumen de la semana que rellena el cliente y la respuesta del entrenador.
 * Solo para clientes con entrenador: la persona independiente no lo necesita.
 */

export const COACH_LIMITS = { message: 1000, comment: 1000, reply: 1000, history: 60 }

export interface MessageDoc {
  clientId: string
  trainerId: string
  /** Quién lo escribe: el cliente o su entrenador. */
  from: string
  text: string
  createdAt: Timestamp
}

export interface MessageReadDoc {
  readerId: string
  clientId: string
  readAt: Timestamp
}

export type ScoreKey = 'energy' | 'sleep' | 'stress' | 'soreness' | 'training' | 'nutrition'

/** Preguntas del check-in (de 1 a 5). En estrés y molestias, 1 es lo mejor. */
export const CHECKIN_SCORES: { key: ScoreKey; label: string; low: string; high: string; inverse?: boolean }[] = [
  { key: 'energy', label: 'Energía', low: 'Muy baja', high: 'Muy alta' },
  { key: 'sleep', label: 'Descanso', low: 'Muy malo', high: 'Muy bueno' },
  { key: 'stress', label: 'Estrés', low: 'Nada', high: 'Mucho', inverse: true },
  { key: 'soreness', label: 'Molestias o agujetas', low: 'Ninguna', high: 'Muchas', inverse: true },
  { key: 'training', label: 'He cumplido los entrenos', low: 'Nada', high: 'Todos' },
  { key: 'nutrition', label: 'He cumplido la alimentación', low: 'Nada', high: 'Del todo' },
]

export type Scores = Record<ScoreKey, number>

export interface CheckinDoc {
  clientId: string
  trainerId: string
  /** Lunes de la semana (AAAA-MM-DD). */
  week: string
  scores: Scores
  weightKg: number | null
  comment: string
  reply: string
  repliedAt: Timestamp | null
  createdAt: Timestamp
  updatedAt: Timestamp
}

export const EMPTY_SCORES: Scores = { energy: 3, sleep: 3, stress: 3, soreness: 3, training: 3, nutrition: 3 }

/** Lunes de la semana de `d` (hora local), en AAAA-MM-DD. */
export function weekStart(d = new Date()): string {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7))
  return toISO(m)
}

/** Lunes de la semana anterior a `week`. */
export function previousWeek(week: string): string {
  const [y, m, d] = week.split('-').map(Number)
  return toISO(new Date(y, m - 1, d - 7))
}

export const checkinId = (clientId: string, week: string) => `${clientId}_${week}`
export const readId = (readerId: string, clientId: string) => `${readerId}_${clientId}`

/** Media del check-in de 1 a 5, con estrés y molestias al revés (5 = la mejor semana). */
export function checkinScore(s: Scores): number {
  const vals = CHECKIN_SCORES.map((q) => (q.inverse ? 6 - s[q.key] : s[q.key]))
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10
}

/** Envía un mensaje y marca la conversación como leída por quien lo envía. */
export async function sendMessage(db: Firestore, who: { clientId: string; trainerId: string; from: string }, text: string) {
  const clean = text.trim().slice(0, COACH_LIMITS.message)
  if (!clean) throw new Error('Escribe algo antes de enviar.')
  const batch = writeBatch(db)
  batch.set(doc(collection(db, 'messages')), { ...who, text: clean, createdAt: serverTimestamp() })
  batch.set(doc(db, 'messageReads', readId(who.from, who.clientId)), { readerId: who.from, clientId: who.clientId, readAt: serverTimestamp() })
  await batch.commit()
}

export function markRead(db: Firestore, readerId: string, clientId: string) {
  return setDoc(doc(db, 'messageReads', readId(readerId, clientId)), { readerId, clientId, readAt: serverTimestamp() })
}

/** Mensajes sin leer: los del otro, posteriores a la última lectura. */
export function unreadCount(messages: Pick<MessageDoc, 'from' | 'createdAt'>[], me: string, readAt: Timestamp | null | undefined): number {
  const since = readAt?.toMillis() ?? 0
  return messages.filter((m) => m.from !== me && (m.createdAt?.toMillis() ?? Date.now()) > since).length
}

/** Guarda (o cambia) el check-in de la semana del cliente. */
export function saveCheckin(
  db: Firestore,
  who: { clientId: string; trainerId: string },
  week: string,
  data: { scores: Scores; weightKg: number | null; comment: string },
  existing: boolean,
) {
  const ref = doc(db, 'checkins', checkinId(who.clientId, week))
  const body = { scores: data.scores, weightKg: data.weightKg, comment: data.comment.trim().slice(0, COACH_LIMITS.comment), updatedAt: serverTimestamp() }
  if (existing) return updateDoc(ref, body)
  return setDoc(ref, { ...who, week, ...body, reply: '', repliedAt: null, createdAt: serverTimestamp() })
}

/** Respuesta del entrenador a un check-in. */
export function replyCheckin(db: Firestore, id: string, reply: string) {
  return updateDoc(doc(db, 'checkins', id), { reply: reply.trim().slice(0, COACH_LIMITS.reply), repliedAt: serverTimestamp() })
}
