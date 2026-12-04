import { deleteDoc, doc, serverTimestamp, setDoc, writeBatch, type Firestore } from 'firebase/firestore'
import type { Timestamp } from 'firebase/firestore'
import { deleteAllLogs } from './tracking'

/** nutritionShares/{uid del cliente}: apartados que el cliente comparte con su entrenador (solo lectura para él). */
export interface NutritionShareDoc {
  trainerId: string
  /** Cuestionario (sin datos de salud) y semana de entrenos. */
  profile: boolean
  /** Alergias, intolerancias, restricciones, alimentos excluidos, suplementos y patologías. */
  health: boolean
  /** Plan semanal de comidas. Los documentos anteriores a este campo no lo tienen (= no compartido). */
  plan?: boolean
  /** Mi seguimiento (registro diario). Igual que plan: si falta, no se comparte. */
  log?: boolean
  updatedAt: Timestamp
}

/** Guarda qué comparte el cliente. Si no comparte nada, se borra el permiso. */
export type NutritionShare = { profile: boolean; health: boolean; plan: boolean; log: boolean }

export function saveNutritionShare(db: Firestore, uid: string, trainerId: string, share: NutritionShare) {
  if (!share.profile && !share.health && !share.plan && !share.log) return deleteDoc(doc(db, 'nutritionShares', uid))
  return setDoc(doc(db, 'nutritionShares', uid), {
    trainerId,
    profile: share.profile,
    health: share.health,
    plan: share.plan,
    log: share.log,
    updatedAt: serverTimestamp(),
  })
}

/**
 * Retira el consentimiento y borra todos los datos de nutrición de la persona, en una sola operación:
 * cuestionario, datos de salud, semana de entrenos, plan de comidas, seguimiento, chat, permisos y consentimientos.
 * Las medidas corporales (peso y altura) y el calendario (semana tipo y competiciones) no se borran: son del resto de la app.
 */
export async function deleteNutritionData(db: Firestore, uid: string) {
  // Primero los días de Mi seguimiento (son muchos documentos); luego todo lo demás de una vez.
  await deleteAllLogs(db, uid)
  const batch = writeBatch(db)
  for (const c of ['nutritionProfiles', 'nutritionHealth', 'nutritionPlans', 'aiUsage', 'nutritionChats', 'shoppingLists', 'nutritionShares', 'nutritionConsents']) batch.delete(doc(db, c, uid))
  return batch.commit()
}
