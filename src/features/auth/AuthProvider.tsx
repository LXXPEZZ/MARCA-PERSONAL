import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { auth, db } from '../../lib/firebase'
import type { ClientDoc, ClientIntakeDoc, UserDoc } from '../../lib/types'

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  /** Hay sesión pero todavía no existe su documento de usuario: falta elegir modalidad. */
  | { status: 'noProfile'; user: User }
  | { status: 'trainer'; user: User; profile: UserDoc }
  | { status: 'client'; user: User; profile: UserDoc; client: ClientDoc | null; intake: ClientIntakeDoc | null }
  /** Entrena por su cuenta. `client` es su propia ficha (clients/{uid} con trainerId = uid). */
  | { status: 'independent'; user: User; profile: UserDoc; client: ClientDoc | null }

const AuthContext = createContext<AuthState>({ status: 'loading' })

/** Escucha un documento en vivo: undefined mientras carga, null si no existe o no se puede leer. */
function useDocLive<T>(path: [string, string] | null): T | null | undefined {
  const key = path ? path.join('/') : ''
  const [state, setState] = useState<{ key: string; value: T | null | undefined }>({ key: '', value: undefined })
  useEffect(() => {
    if (!path) return
    return onSnapshot(
      doc(db, path[0], path[1]),
      (snap) => setState({ key, value: snap.exists() ? (snap.data() as T) : null }),
      () => setState({ key, value: null }),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return path && state.key === key ? state.value : undefined
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u)), [])

  // Perfil del usuario (modalidad). Se escucha en vivo: al terminar el registro aparece solo.
  const rawProfile = useDocLive<Record<string, unknown>>(user ? ['users', user.uid] : null)
  const profile = rawProfile ? normalizeProfile(rawProfile, user?.email ?? null) : rawProfile
  const role = profile?.role
  // Ficha (estado activo, desactivado o archivado) de clientes e independientes.
  const client = useDocLive<ClientDoc>(user && (role === 'client' || role === 'independent') ? ['clients', user.uid] : null)
  // Ficha inicial que rellena el cliente.
  const intake = useDocLive<ClientIntakeDoc>(user && role === 'client' ? ['clientProfiles', user.uid] : null)

  let state: AuthState
  if (user === undefined) state = { status: 'loading' }
  else if (user === null) state = { status: 'signedOut' }
  else if (profile === undefined) state = { status: 'loading' }
  else if (profile === null) state = { status: 'noProfile', user }
  else if (profile.role === 'trainer') state = { status: 'trainer', user, profile }
  else if (client === undefined) state = { status: 'loading' }
  else if (profile.role === 'independent') state = { status: 'independent', user, profile, client }
  else if (intake === undefined) state = { status: 'loading' }
  else state = { status: 'client', user, profile, client, intake }

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}

/** El perfil del primer entrenador se creó a mano en la consola: si falta el nombre o el email, no se rompe la app. */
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

/**
 * Quien prepara rutinas y gestiona su biblioteca: el entrenador o la persona independiente.
 * `base` es la raíz de sus pantallas, para que las mismas páginas sirvan a los dos.
 */
export function useCoach() {
  const state = useAuth()
  if (state.status === 'trainer') return { user: state.user, profile: state.profile, mode: 'trainer' as const, base: '/entrenador' }
  if (state.status === 'independent') return { user: state.user, profile: state.profile, mode: 'independent' as const, base: '/independiente' }
  throw new Error('Esta pantalla es para entrenadores o para quien entrena por su cuenta')
}

/**
 * Quien entrena y registra sesiones: el cliente o la persona independiente.
 * `trainerId` es quien puede ver sus datos: su entrenador, o él mismo si es independiente.
 */
export function useAthlete() {
  const state = useAuth()
  if (state.status === 'client')
    return { user: state.user, profile: state.profile, client: state.client, mode: 'client' as const, base: '/cliente', trainerId: state.client?.trainerId ?? '' }
  if (state.status === 'independent')
    return { user: state.user, profile: state.profile, client: state.client, mode: 'independent' as const, base: '/independiente', trainerId: state.user.uid }
  throw new Error('Esta pantalla es para quien entrena')
}

export function logout() {
  return signOut(auth)
}
