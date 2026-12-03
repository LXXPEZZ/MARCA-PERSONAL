import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc, type Firestore } from 'firebase/firestore'
import type { GoalDoc } from './types'

/**
 * Objetivos personales. El valor actual de un objetivo enlazado se calcula con los registros reales
 * (pruebas de RENDIMIENTO o mediciones); solo los manuales guardan su valor actual.
 */

export type GoalInput = Pick<GoalDoc, 'title' | 'source' | 'ref' | 'unit' | 'better' | 'startValue' | 'targetValue' | 'currentValue' | 'dueDate'>

export function addGoal(db: Firestore, who: { athleteId: string; trainerId: string; createdBy: string }, g: GoalInput) {
  return addDoc(collection(db, 'goals'), {
    ...who,
    ...g,
    title: g.title.trim(),
    currentValue: g.source === 'manual' ? g.currentValue : null,
    status: 'active',
    completedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export function updateGoal(db: Firestore, id: string, g: GoalInput) {
  return updateDoc(doc(db, 'goals', id), {
    ...g,
    title: g.title.trim(),
    currentValue: g.source === 'manual' ? g.currentValue : null,
    updatedAt: serverTimestamp(),
  })
}

export function setGoalStatus(db: Firestore, id: string, status: GoalDoc['status']) {
  return updateDoc(doc(db, 'goals', id), {
    status,
    completedAt: status === 'completed' ? serverTimestamp() : null,
    updatedAt: serverTimestamp(),
  })
}

export function removeGoal(db: Firestore, id: string) {
  return deleteDoc(doc(db, 'goals', id))
}

/**
 * Progreso de 0 a 1 entre el valor inicial y el objetivo. Sirve igual si mejorar es subir o bajar.
 * null si aún no hay valor actual.
 */
export function goalProgress(start: number, target: number, current: number | null): number | null {
  if (current == null) return null
  if (target === start) return current === target ? 1 : 0
  return Math.min(1, Math.max(0, (current - start) / (target - start)))
}

/** ¿Se ha alcanzado? Para «más es mejor», current ≥ target; para «menos es mejor», current ≤ target. */
export function goalReached(g: Pick<GoalDoc, 'better' | 'targetValue'>, current: number | null): boolean {
  if (current == null) return false
  return g.better === 'higher' ? current >= g.targetValue : current <= g.targetValue
}
