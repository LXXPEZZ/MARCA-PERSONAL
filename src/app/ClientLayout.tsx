import { useClient } from '../features/auth/AuthProvider'
import { AppShell, type NavItem } from './AppShell'

// Calendario y Progreso se añadirán cuando funcionen de verdad.
const nav: NavItem[] = [
  { to: '/cliente', label: 'Hoy', icon: 'home', end: true },
  { to: '/cliente/perfil', label: 'Perfil', icon: 'user' },
]

export function ClientLayout() {
  const { profile } = useClient()
  return <AppShell nav={nav} name={profile.displayName} role="Cliente" width="narrow" />
}
