import { addDoc, collection, deleteDoc, doc, serverTimestamp, type Firestore } from 'firebase/firestore'
import { jumpHeightCm, round2, type JumpType } from './jump'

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
