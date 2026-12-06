import { useClient } from '../features/auth/AuthProvider'
import { AppShell, type NavItem } from './AppShell'

const nav: NavItem[] = [
  { to: '/cliente', label: 'Hoy', icon: 'home', end: true },
  { to: '/cliente/calendario', label: 'Calendario', icon: 'calendar' },
  { to: '/cliente/progreso', label: 'Progreso', icon: 'chart' },
  { to: '/cliente/rendimiento', label: 'Rendimiento', icon: 'activity', theme: 'theme-performance' },
  { to: '/cliente/nutricion', label: 'Nutrición', icon: 'leaf', theme: 'theme-nutrition' },
  { to: '/cliente/perfil', label: 'Perfil', icon: 'user', profile: true },
]

export function ClientLayout() {
  const { profile } = useClient()
  return <AppShell nav={nav} name={profile.displayName} role="Cliente" width="narrow" />
}
