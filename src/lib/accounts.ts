import { doc, getDoc, serverTimestamp, setDoc, writeBatch, type Firestore } from 'firebase/firestore'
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
  // El primer entrenador es el dueño de la app: después nadie más puede darse de alta como entrenador.
  if (role === 'trainer') batch.set(doc(db, 'settings', 'owner'), { uid, createdAt: serverTimestamp() })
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

/** ¿Se puede todavía dar de alta un entrenador? (No, si la app ya tiene dueño.) */
export async function trainerSignupOpen(db: Firestore): Promise<boolean> {
  try {
    return !(await getDoc(doc(db, 'settings', 'owner'))).exists()
  } catch {
    return false
  }
}

/**
 * Si el entrenador ya tenía cuenta de antes de este cambio, reclama la app al entrar en su panel.
 * Solo funciona si nadie la ha reclamado; si ya hay dueño, no hace nada.
 */
export async function claimOwnerIfMissing(db: Firestore, uid: string): Promise<void> {
  try {
    const ref = doc(db, 'settings', 'owner')
    if ((await getDoc(ref)).exists()) return
    await setDoc(ref, { uid, createdAt: serverTimestamp() })
  } catch {
    // Sin conexión o ya reclamada: se intentará la próxima vez.
  }
}
