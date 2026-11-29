import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { auth, db } from '../../lib/firebase'
import type { ClientDoc, UserDoc } from '../../lib/types'

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  /** Hay sesión pero todavía no existe su documento de usuario (registro a medias o cuenta sin rol). */
  | { status: 'noProfile'; user: User }
  | { status: 'trainer'; user: User; profile: UserDoc }
  | { status: 'client'; user: User; profile: UserDoc; client: ClientDoc | null }

const AuthContext = createContext<AuthState>({ status: 'loading' })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [profile, setProfile] = useState<UserDoc | null | undefined>(undefined)
  const [client, setClient] = useState<ClientDoc | null | undefined>(undefined)

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u)), [])

  // Perfil del usuario (rol). Se escucha en vivo: al terminar el registro aparece solo.
  useEffect(() => {
    if (!user) {
      setProfile(user === null ? null : undefined)
      return
    }
    setProfile(undefined)
    return onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => setProfile(snap.exists() ? normalizeProfile(snap.data(), user.email) : null),
      () => setProfile(null),
    )
  }, [user])

  // Ficha del cliente (estado activo, desactivado o archivado).
  const isClient = profile?.role === 'client'
  useEffect(() => {
    if (!user || !isClient) {
      setClient(undefined)
      return
    }
    return onSnapshot(
      doc(db, 'clients', user.uid),
      (snap) => setClient(snap.exists() ? (snap.data() as ClientDoc) : null),
      () => setClient(null),
    )
  }, [user, isClient])

  let state: AuthState
  if (user === undefined) state = { status: 'loading' }
  else if (user === null) state = { status: 'signedOut' }
  else if (profile === undefined) state = { status: 'loading' }
  else if (profile === null) state = { status: 'noProfile', user }
  else if (profile.role === 'trainer') state = { status: 'trainer', user, profile }
  else if (client === undefined) state = { status: 'loading' }
  else state = { status: 'client', user, profile, client }

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}

/** El perfil del entrenador se crea a mano en la consola: si falta el nombre o el email, no se rompe la app. */
function normalizeProfile(data: Record<string, unknown>, authEmail: string | null): UserDoc {
  const email = typeof data.email === 'string' && data.email.trim() ? data.email.trim() : (authEmail ?? '')
  const name = typeof data.displayName === 'string' && data.displayName.trim() ? data.displayName.trim() : email.split('@')[0] || 'Entrenador'
  return { ...(data as unknown as UserDoc), email, displayName: name }
}

export function useAuth(): AuthState {
  return useContext(AuthContext)
}

export function useTrainer() {
  const state = useAuth()
  if (state.status !== 'trainer') throw new Error('Esta pantalla es solo para el entrenador')
  return state
}

export function useClient() {
  const state = useAuth()
  if (state.status !== 'client') throw new Error('Esta pantalla es solo para clientes')
  return state
}

export function logout() {
  return signOut(auth)
}
