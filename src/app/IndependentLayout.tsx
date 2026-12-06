import { useAuth } from '../features/auth/AuthProvider'
import { AppShell, type NavItem } from './AppShell'

/** Quien entrena por su cuenta: su día, sus rutinas (con su biblioteca de ejercicios), su progreso, su rendimiento y su perfil. */
const nav: NavItem[] = [
  { to: '/independiente', label: 'Hoy', icon: 'home', end: true },
  { to: '/independiente/rutinas', label: 'Rutinas', icon: 'clipboard' },
  { to: '/independiente/calendario', label: 'Calendario', icon: 'calendar' },
  { to: '/independiente/progreso', label: 'Progreso', icon: 'chart' },
  { to: '/independiente/rendimiento', label: 'Rendimiento', icon: 'activity', theme: 'theme-performance' },
  { to: '/independiente/nutricion', label: 'Nutrición', icon: 'leaf', theme: 'theme-nutrition' },
  { to: '/independiente/perfil', label: 'Perfil', icon: 'user', profile: true },
]

export function IndependentLayout() {
  const state = useAuth()
  if (state.status !== 'independent') return null
  return <AppShell nav={nav} name={state.client?.displayName || state.profile.displayName} role="Independiente" />
}
