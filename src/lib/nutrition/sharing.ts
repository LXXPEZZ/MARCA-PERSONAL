import { deleteDoc, doc, serverTimestamp, setDoc, writeBatch, type Firestore } from 'firebase/firestore'
import type { Timestamp } from 'firebase/firestore'

/** nutritionShares/{uid del cliente}: apartados que el cliente comparte con su entrenador (solo lectura para él). */
export interface NutritionShareDoc {
  trainerId: string
  /** Cuestionario (sin datos de salud) y semana de entrenos. */
  profile: boolean
  /** Alergias, intolerancias, restricciones, alimentos excluidos, suplementos y patologías. */
  health: boolean
  /** Plan semanal de comidas. Los documentos anteriores a este campo no lo tienen (= no compartido). */
  plan?: boolean
  updatedAt: Timestamp
}

/** Guarda qué comparte el cliente. Si no comparte nada, se borra el permiso. */
export type NutritionShare = { profile: boolean; health: boolean; plan: boolean }

export function saveNutritionShare(db: Firestore, uid: string, trainerId: string, share: NutritionShare) {
  if (!share.profile && !share.health && !share.plan) return deleteDoc(doc(db, 'nutritionShares', uid))
  return setDoc(doc(db, 'nutritionShares', uid), { trainerId, profile: share.profile, health: share.health, plan: share.plan, updatedAt: serverTimestamp() })
}

/**
 * Retira el consentimiento y borra todos los datos de nutrición de la persona, en una sola operación:
 * cuestionario, datos de salud, semana de entrenos, plan de comidas, permisos para el entrenador y consentimientos.
 * Las medidas corporales (peso y altura) no se borran: pertenecen a Progreso.
 */
export function deleteNutritionData(db: Firestore, uid: string) {
  const batch = writeBatch(db)
  for (const c of ['nutritionProfiles', 'nutritionHealth', 'activityCalendars', 'nutritionPlans', 'aiUsage', 'nutritionChats', 'nutritionShares', 'nutritionConsents']) batch.delete(doc(db, c, uid))
  return batch.commit()
}
