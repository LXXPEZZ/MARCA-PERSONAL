import { Timestamp, doc, getDoc, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore'
import type { ExportFile } from './exportData'

/**
 * RESTAURAR UNA COPIA: vuelve a crear lo que falta a partir de una copia descargada con «Exportar todo».
 * - Solo AÑADE: nunca cambia ni borra nada de lo que ya hay (si un registro sigue en la app, se deja como está).
 * - Solo el trabajo del entrenador (o de la persona independiente) que las reglas le dejan crear: biblioteca, rutinas,
 *   ejercicios de clientes, medidas, pruebas de rendimiento, objetivos y notas privadas.
 * - Los registros de un cliente que ya no está vinculado (o desactivado) no se pueden restaurar.
 * - Los entrenamientos hechos, la nutrición y las cuentas no se restauran: las reglas solo dejan crearlos en el momento
 *   (para que nadie pueda inventar un historial), y la nutrición es de cada persona.
 * La fecha de creación de cada registro pasa a ser la de hoy; sus fechas propias (día de la medida, de la prueba…) se mantienen.
 */

export const RESTORABLE = [
  { key: 'exerciseLibrary', label: 'Ejercicios de la biblioteca' },
  { key: 'programs', label: 'Rutinas y plantillas' },
  { key: 'clientExercises', label: 'Ejercicios de clientes' },
  { key: 'bodyMeasurements', label: 'Medidas' },
  { key: 'performanceTests', label: 'Pruebas de rendimiento' },
  { key: 'goals', label: 'Objetivos' },
  { key: 'clientPrivate', label: 'Notas privadas' },
] as const

export type RestorableKey = (typeof RESTORABLE)[number]['key']

export const NOT_RESTORED = 'Entrenamientos hechos, saltos y velocidad medidos con cámara, mensajes, check-ins, nutrición, clientes e invitaciones'

export const MAX_BACKUP_BYTES = 20 * 1024 * 1024

type Row = Record<string, unknown> & { id: string }

export interface RestorePlan {
  rows: { key: RestorableKey; label: string; add: Row[]; existing: number; orphan: number }[]
  total: number
  exportedAt: string
}

/** Comprueba que el archivo es una copia de ALM Performance de esta misma cuenta. Devuelve el motivo si no vale. */
export function checkBackup(raw: unknown, uid: string, scope: 'trainer' | 'independent'): { file: ExportFile } | { error: string } {
  const f = raw as Partial<ExportFile> | null
  if (!f || typeof f !== 'object' || f.app !== 'ALM Performance' || !f.collections || typeof f.collections !== 'object') {
    return { error: 'Ese archivo no es una copia de ALM Performance.' }
  }
  if (f.formatVersion !== 1) return { error: 'Esta copia es de una versión de la app que no se puede restaurar.' }
  if (f.ownerId !== uid) return { error: 'Esta copia es de otra cuenta. Solo puedes restaurar copias hechas con tu propia cuenta.' }
  if (f.scope !== scope) return { error: 'Esta copia es de otro tipo de cuenta y no se puede restaurar aquí.' }
  return { file: f as ExportFile }
}

const isRow = (r: unknown): r is Row => !!r && typeof r === 'object' && typeof (r as Row).id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test((r as Row).id)

/**
 * Qué se añadiría: lo de la copia que ya no está en la app (por su id). `current` es una copia hecha ahora mismo y
 * `clientIds` los clientes vinculados hoy (la persona independiente es su propio cliente).
 */
export function planRestore(file: ExportFile, current: ExportFile, clientIds: Set<string>, uid: string): RestorePlan {
  const rows = RESTORABLE.map(({ key, label }) => {
    const have = new Set((current.collections[key] ?? []).map((r) => r.id as string))
    const list = (file.collections[key] ?? []).filter(isRow)
    const missing = list.filter((r) => !have.has(r.id))
    // A quién pertenece cada registro: si no es de un cliente vinculado (o de uno mismo), no se puede crear.
    const owner = (r: Row) =>
      key === 'clientPrivate' ? r.id : key === 'performanceTests' || key === 'goals' ? (r.athleteId as string) : key === 'programs' ? ((r.clientId as string) || uid) : key === 'exerciseLibrary' ? uid : (r.clientId as string)
    const valid = missing.filter((r) => owner(r) === uid || clientIds.has(owner(r)))
    return { key, label, add: valid, existing: list.length - missing.length, orphan: missing.length - valid.length }
  })
  return { rows, total: rows.reduce((n, r) => n + r.add.length, 0), exportedAt: file.exportedAt }
}

const ts = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? Timestamp.fromDate(new Date(v)) : null)

/** El documento tal y como lo esperan las reglas al crearlo ahora. */
export function restoredDoc(key: RestorableKey, r: Row, uid: string): Record<string, unknown> {
  const { id: _id, ...data } = r
  void _id
  const now = serverTimestamp()
  if (key === 'clientPrivate') return { trainerId: uid, notes: typeof data.notes === 'string' ? data.notes : '', updatedAt: now }
  const out: Record<string, unknown> = { ...data, trainerId: key === 'goals' || key === 'performanceTests' ? data.trainerId : uid, createdAt: now, updatedAt: now }
  if (key === 'goals') {
    out.createdBy = uid
    out.completedAt = data.completedAt == null ? null : (ts(data.completedAt) ?? now)
  }
  if (key === 'performanceTests') out.createdBy = uid
  if (key === 'bodyMeasurements') out.createdBy = uid
  return out
}

/** Crea uno a uno lo que falta (si alguno falla, sigue con los demás) e informa del avance. */
export async function applyRestore(db: Firestore, plan: RestorePlan, uid: string, onProgress?: (done: number) => void): Promise<{ added: number; failed: number }> {
  let added = 0
  let failed = 0
  for (const row of plan.rows) {
    for (const r of row.add) {
      try {
        // Las notas privadas se crean y se cambian con la misma regla: se comprueba antes para no pisar una nota actual.
        if (row.key === 'clientPrivate' && (await getDoc(doc(db, row.key, r.id))).exists()) {
          failed++
          onProgress?.(added + failed)
          continue
        }
        await setDoc(doc(db, row.key, r.id), restoredDoc(row.key, r, uid))
        added++
      } catch {
        failed++
      }
      onProgress?.(added + failed)
    }
  }
  return { added, failed }
}
