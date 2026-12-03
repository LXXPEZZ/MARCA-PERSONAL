import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc, type Firestore } from 'firebase/firestore'
import type { Skinfolds } from './bodycomp'
import type { BodyMeasurementDoc } from './types'

export type MeasurementFields = Omit<BodyMeasurementDoc, 'trainerId' | 'clientId' | 'createdBy' | 'createdAt' | 'updatedAt'>

export const EMPTY_SKINFOLDS: Skinfolds = {
  chest: null,
  abdomen: null,
  thigh: null,
  triceps: null,
  suprailiac: null,
  subscapular: null,
  midaxillary: null,
}

/** createdBy: se pone cuando la registra el propio cliente (así puede corregirla o borrarla él). */
export function addMeasurement(db: Firestore, trainerId: string, clientId: string, m: MeasurementFields, createdBy?: string) {
  return addDoc(collection(db, 'bodyMeasurements'), {
    trainerId,
    clientId,
    ...m,
    ...(createdBy ? { createdBy } : {}),
    notes: m.notes.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export function updateMeasurement(db: Firestore, id: string, m: MeasurementFields) {
  return updateDoc(doc(db, 'bodyMeasurements', id), { ...m, notes: m.notes.trim(), updatedAt: serverTimestamp() })
}

export function removeMeasurement(db: Firestore, id: string) {
  return deleteDoc(doc(db, 'bodyMeasurements', id))
}

/** Convierte lo escrito en un campo ("72,5") en número, o null si está vacío o no es válido. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : null
}

export function todayISO(timeZone?: string): string {
  // en-CA da el formato AAAA-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}
