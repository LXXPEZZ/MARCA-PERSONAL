import { addDoc, collection, deleteDoc, doc, serverTimestamp, type Firestore } from 'firebase/firestore'
import { jumpHeightCm, round2, type JumpType } from './jump'
import type { VelocityTestDoc } from './types'

export function addJumpTest(
  db: Firestore,
  p: { trainerId: string; clientId: string; createdBy: string; date: string; type: JumpType; flightTimeMs: number; captureFps: number; notes: string },
) {
  const flightTimeMs = round2(p.flightTimeMs)
  return addDoc(collection(db, 'jumpTests'), {
    ...p,
    flightTimeMs,
    heightCm: round2(jumpHeightCm(flightTimeMs)),
    notes: p.notes.trim(),
    createdAt: serverTimestamp(),
  })
}

export function removeJumpTest(db: Firestore, id: string) {
  return deleteDoc(doc(db, 'jumpTests', id))
}

export function addVelocityTest(db: Firestore, p: Omit<VelocityTestDoc, 'createdAt'>) {
  const r3 = (n: number) => Math.round(n * 1000) / 1000
  return addDoc(collection(db, 'velocityTests'), {
    ...p,
    exercise: p.exercise.trim(),
    meanVelocity: r3(p.meanVelocity),
    peakVelocity: r3(Math.max(p.peakVelocity, p.meanVelocity)),
    rangeM: r3(p.rangeM),
    notes: p.notes.trim(),
    createdAt: serverTimestamp(),
  })
}

export function removeVelocityTest(db: Firestore, id: string) {
  return deleteDoc(doc(db, 'velocityTests', id))
}
