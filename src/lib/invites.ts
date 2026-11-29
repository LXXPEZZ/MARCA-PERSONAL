import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import type { InviteDoc, WithId } from './types'

/** Días que una invitación sigue siendo válida. Las reglas permiten como máximo 15. */
export const INVITE_DAYS = 7

/** Letras y números sin caracteres que se confunden (0/O, 1/I/L). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const SHORT_CODE_LENGTH = 12

/**
 * Código de vinculación de 12 caracteres (unos 59 bits, 31^12 combinaciones).
 * Se puede escribir a mano. Aunque alguien lo adivinara no le serviría: solo funciona
 * para el email invitado, caduca y es de un solo uso.
 */
export function generateShortCode(): string {
  const bytes = new Uint8Array(SHORT_CODE_LENGTH)
  let out = ''
  while (out.length < SHORT_CODE_LENGTH) {
    crypto.getRandomValues(bytes)
    for (const b of bytes) {
      // Descarta valores que sesgarían la distribución (248 = 31 × 8).
      if (b < 248 && out.length < SHORT_CODE_LENGTH) out += CODE_ALPHABET[b % CODE_ALPHABET.length]
    }
  }
  return out
}

/** «ABCD2345EFGH» → «ABCD-2345-EFGH». Los códigos antiguos y largos se dejan igual. */
export function formatCode(code: string): string {
  return code.length === SHORT_CODE_LENGTH ? code.match(/.{1,4}/g)!.join('-') : code
}

/**
 * Convierte lo que escribe o pega el usuario en el código: acepta el enlace entero,
 * el código con o sin guiones y en minúsculas, o un código antiguo largo.
 */
export function parseInviteInput(text: string): string {
  let value = text.trim()
  try {
    value = new URL(value).searchParams.get('codigo')?.trim() ?? ''
  } catch {
    // No es un enlace: es el código.
  }
  const compact = value.replace(/[\s-]/g, '').toUpperCase()
  if (compact.length === SHORT_CODE_LENGTH && [...compact].every((c) => CODE_ALPHABET.includes(c))) return compact
  return /^[A-Za-z0-9_-]{24,64}$/.test(value) ? value : ''
}

/** Código largo de 32 caracteres (192 bits). Era el formato de las primeras invitaciones. */
export function generateInviteCode(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function inviteLink(code: string, origin = window.location.origin): string {
  return `${origin}/registro?codigo=${encodeURIComponent(code)}`
}

export async function createInvite(
  db: Firestore,
  trainerId: string,
  input: { email: string; displayName: string },
): Promise<string> {
  const code = generateShortCode()
  const expires = Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000
  await setDoc(doc(db, 'invites', code), {
    trainerId,
    email: normalizeEmail(input.email),
    displayName: input.displayName.trim(),
    status: 'pending',
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(expires),
  })
  return code
}

export async function revokeInvite(db: Firestore, code: string): Promise<void> {
  await updateDoc(doc(db, 'invites', code), { status: 'revoked' })
}

export async function getInvite(db: Firestore, code: string): Promise<WithId<InviteDoc> | null> {
  const snap = await getDoc(doc(db, 'invites', code))
  return snap.exists() ? { id: snap.id, ...(snap.data() as InviteDoc) } : null
}

export async function listPendingInvites(db: Firestore, trainerId: string): Promise<WithId<InviteDoc>[]> {
  const snap = await getDocs(
    query(collection(db, 'invites'), where('trainerId', '==', trainerId), where('status', '==', 'pending')),
  )
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as InviteDoc) }))
}

export type InviteProblem = 'missing' | 'used' | 'revoked' | 'expired'

export function inviteProblem(invite: InviteDoc | null, now = Date.now()): InviteProblem | null {
  if (!invite) return 'missing'
  if (invite.status === 'used') return 'used'
  if (invite.status === 'revoked') return 'revoked'
  if (invite.expiresAt.toMillis() <= now) return 'expired'
  return null
}

/**
 * Canjea una invitación justo después de crear la cuenta del cliente.
 * Las tres escrituras van juntas: si una falla, no se guarda ninguna.
 */
export async function claimInvite(
  db: Firestore,
  params: { code: string; uid: string; email: string; invite: InviteDoc; timezone: string },
): Promise<void> {
  const { code, uid, email, invite, timezone } = params
  const batch = writeBatch(db)
  batch.update(doc(db, 'invites', code), {
    status: 'used',
    usedBy: uid,
    usedAt: serverTimestamp(),
  })
  batch.set(doc(db, 'users', uid), {
    role: 'client',
    displayName: invite.displayName,
    email,
    inviteId: code,
    createdAt: serverTimestamp(),
    privacyAcceptedAt: serverTimestamp(),
  })
  batch.set(doc(db, 'clients', uid), {
    trainerId: invite.trainerId,
    displayName: invite.displayName,
    email,
    status: 'active',
    startDate: serverTimestamp(),
    goals: '',
    equipment: '',
    timezone,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

export function currentTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid'
  } catch {
    return 'Europe/Madrid'
  }
}
