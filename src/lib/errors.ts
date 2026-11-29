import { FirebaseError } from 'firebase/app'

/** Traduce los errores de Firebase a mensajes claros en español. */
export function errorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
      case 'auth/invalid-email':
        return 'El email o la contraseña no son correctos.'
      case 'auth/too-many-requests':
        return 'Demasiados intentos. Espera unos minutos y vuelve a probar.'
      case 'auth/email-already-in-use':
        return 'Ya existe una cuenta con este email. Inicia sesión en lugar de registrarte.'
      case 'auth/weak-password':
        return 'La contraseña debe tener al menos 8 caracteres.'
      case 'auth/network-request-failed':
      case 'unavailable':
        return 'No hay conexión. Comprueba tu cobertura y vuelve a intentarlo.'
      case 'permission-denied':
        return 'No tienes permiso para hacer esto.'
      default:
        return 'Algo ha fallado. Vuelve a intentarlo en unos segundos.'
    }
  }
  return 'Algo ha fallado. Vuelve a intentarlo en unos segundos.'
}
