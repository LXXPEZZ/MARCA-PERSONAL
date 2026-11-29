import { NavLink, Outlet } from 'react-router-dom'
import { Icon, type IconName } from '../components/ui/Icon'
import { Logo } from '../components/ui/Logo'
import { useClient } from '../features/auth/AuthProvider'
import { initials } from '../lib/text'

// Calendario, Express y Progreso se añadirán cuando funcionen de verdad.
const tabs: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/cliente', label: 'Hoy', icon: 'home', end: true },
  { to: '/cliente/perfil', label: 'Perfil', icon: 'user' },
]

export function ClientLayout() {
  const { profile } = useClient()
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="flex items-center justify-between px-5 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
        <Logo className="h-6 w-auto" />
        <NavLink
          to="/cliente/perfil"
          aria-label="Mi perfil"
          className="grid h-9 w-9 place-items-center rounded-full border border-line bg-card text-xs font-semibold text-muted"
        >
          {initials(profile.displayName)}
        </NavLink>
      </header>
      <main className="flex-1 px-5 pb-28 pt-4">
        <Outlet />
      </main>
      <nav
        aria-label="Secciones"
        className="fixed inset-x-0 bottom-0 z-10 mx-auto grid max-w-md grid-cols-2 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${isActive ? 'text-accent' : 'text-faint'}`}
          >
            <Icon name={tab.icon} />
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
