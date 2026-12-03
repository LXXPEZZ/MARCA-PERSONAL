import { useAuth } from '../features/auth/AuthProvider'
import { AppShell, type NavItem } from './AppShell'

/** Quien entrena por su cuenta: su día, sus rutinas, su biblioteca, su rendimiento y su perfil. */
const nav: NavItem[] = [
  { to: '/independiente', label: 'Hoy', icon: 'home', end: true },
  { to: '/independiente/rutinas', label: 'Rutinas', icon: 'clipboard' },
  { to: '/independiente/ejercicios', label: 'Ejercicios', icon: 'dumbbell' },
  { to: '/independiente/rendimiento', label: 'Rendimiento', icon: 'activity' },
  { to: '/independiente/perfil', label: 'Perfil', icon: 'user' },
]

export function IndependentLayout() {
  const state = useAuth()
  if (state.status !== 'independent') return null
  return <AppShell nav={nav} name={state.client?.displayName || state.profile.displayName} role="Independiente" />
}
