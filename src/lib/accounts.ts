import { doc, serverTimestamp, writeBatch, type Firestore } from 'firebase/firestore'
import { currentTimezone } from './invites'

/**
 * Da de alta a una cuenta nueva como entrenador o como independiente.
 * (Los clientes se dan de alta canjeando la invitación de su entrenador: ver claimInvite.)
 *
 * La persona independiente es «su propio entrenador»: se le crea su ficha clients/{uid} con trainerId = uid.
 * Así reutiliza rutinas, modo entrenamiento, historial y medidas sin duplicar nada, y nadie más ve sus datos.
 * Todo va en una sola operación: si algo falla, no se guarda nada.
 */
export async function createOwnAccount(
  db: Firestore,
  params: { uid: string; email: string; displayName: string; role: 'trainer' | 'independent' },
): Promise<void> {
  const { uid, email, displayName, role } = params
  const name = displayName.trim()
  const batch = writeBatch(db)
  batch.set(doc(db, 'users', uid), {
    role,
    displayName: name,
    email,
    createdAt: serverTimestamp(),
    privacyAcceptedAt: serverTimestamp(),
  })
  if (role === 'independent') {
    batch.set(doc(db, 'clients', uid), {
      trainerId: uid,
      displayName: name,
      email,
      status: 'active',
      startDate: serverTimestamp(),
      goals: '',
      equipment: '',
      timezone: currentTimezone(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  }
  await batch.commit()
}
