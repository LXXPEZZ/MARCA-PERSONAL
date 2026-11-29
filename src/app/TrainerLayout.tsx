import { NavLink, Outlet } from 'react-router-dom'
import { Icon, type IconName } from '../components/ui/Icon'
import { Logo } from '../components/ui/Logo'
import { logout, useTrainer } from '../features/auth/AuthProvider'

// Solo aparecen las secciones que ya funcionan. Rutinas y Revisión se añadirán en las siguientes entregas.
const nav: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/entrenador', label: 'Panel', icon: 'home', end: true },
  { to: '/entrenador/clientes', label: 'Clientes', icon: 'users' },
  { to: '/entrenador/ejercicios', label: 'Ejercicios', icon: 'dumbbell' },
]

export function TrainerLayout() {
  const { profile } = useTrainer()
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-4 py-6 lg:flex">
        <Logo className="h-6 w-auto self-start px-2" />
        <nav className="mt-10 flex flex-col gap-1" aria-label="Secciones">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${isActive ? 'bg-accent-soft text-fg' : 'text-muted hover:bg-raised hover:text-fg'}`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon name={item.icon} size={20} className={isActive ? 'text-accent' : ''} />
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{profile.displayName}</p>
            <p className="text-xs text-faint">Entrenador</p>
          </div>
          <button onClick={() => logout()} className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg" aria-label="Cerrar sesión">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-bg/90 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur lg:hidden">
        <Logo className="h-5 w-auto" />
        <button onClick={() => logout()} className="rounded-lg p-2 text-muted hover:text-fg" aria-label="Cerrar sesión">
          <Icon name="logout" size={20} />
        </button>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-8 lg:pb-12 lg:pt-10">
        <Outlet />
      </main>

      <nav
        aria-label="Secciones"
        className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-3 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${isActive ? 'text-accent' : 'text-faint'}`}
          >
            <Icon name={item.icon} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
