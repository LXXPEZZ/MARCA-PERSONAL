import { useTrainer } from '../features/auth/AuthProvider'
import { AppShell, type NavItem } from './AppShell'

// Solo aparecen las secciones que ya funcionan.
const nav: NavItem[] = [
  { to: '/entrenador', label: 'Panel', icon: 'home', end: true },
  { to: '/entrenador/clientes', label: 'Clientes', icon: 'users' },
  { to: '/entrenador/rutinas', label: 'Rutinas', icon: 'clipboard' },
  { to: '/entrenador/progreso', label: 'Progreso', icon: 'chart' },
  { to: '/entrenador/rendimiento', label: 'Rendimiento', icon: 'activity', theme: 'theme-performance' },
  { to: '/entrenador/nutricion', label: 'Nutrición', icon: 'leaf', theme: 'theme-nutrition' },
]

export function TrainerLayout() {
  const { profile } = useTrainer()
  return <AppShell nav={nav} name={profile.displayName} role="Entrenador" />
}
