import { FirebaseError } from 'firebase/app'
import { GoogleAuthProvider, signInWithPopup, signInWithRedirect } from 'firebase/auth'
import { auth } from './firebase'

/**
 * Entrar con Google. Primero se intenta con una ventana emergente; si el navegador la bloquea
 * (pasa en algunos móviles o con la app instalada), se usa la redirección a Google y vuelta.
 * Entrar no da acceso a nada por sí solo: sin perfil, la app pide el código de vinculación.
 */
export async function signInWithGoogle(): Promise<void> {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    await signInWithPopup(auth, provider)
  } catch (err) {
    const code = err instanceof FirebaseError ? err.code : ''
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider)
      return
    }
    throw err
  }
}

/** El usuario cerró la ventana de Google sin elegir cuenta: no es un error que haya que enseñar. */
export function isGoogleCancel(err: unknown): boolean {
  return (
    err instanceof FirebaseError &&
    (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request' || err.code === 'auth/user-cancelled')
  )
}
