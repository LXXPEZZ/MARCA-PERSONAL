import type { ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Icon, type IconName } from '../components/ui/Icon'
import { Logo } from '../components/ui/Logo'
import { logout } from '../features/auth/AuthProvider'
import { initials } from '../lib/text'

export interface NavItem {
  to: string
  label: string
  icon: IconName
  end?: boolean
  /** Color propio de la sección (p. ej. `theme-performance`): se ve en el menú al estar dentro. */
  theme?: string
  /**
   * Perfil: en el móvil no ocupa sitio en la barra de abajo; se abre tocando tu avatar arriba.
   * Así caben los nombres de todas las secciones.
   */
  profile?: boolean
}

/**
 * Estructura común de la app con sesión iniciada.
 * Ordenador: barra lateral fija. Móvil: cabecera arriba y barra de navegación abajo.
 */
export function AppShell({
  nav,
  name,
  role,
  width = 'wide',
}: {
  nav: NavItem[]
  name: string
  role: string
  /** Ancho del contenido: amplio para el entrenador, estrecho y cómodo de leer para el cliente. */
  width?: 'wide' | 'narrow'
}) {
  const { pathname } = useLocation()
  const profileItem = nav.find((n) => n.profile)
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
                `${item.theme ?? ''} group relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-150 ${isActive ? 'bg-raised text-fg' : 'text-muted hover:bg-raised/60 hover:text-fg'}`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-2.5 left-0 w-0.5 rounded-full bg-accent transition-opacity duration-150 ${isActive ? 'opacity-100' : 'opacity-0'}`}
                  />
                  <Icon name={item.icon} size={20} className={isActive ? 'text-accent' : ''} />
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <UserCard name={name} role={role} />
      </aside>

      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line/60 bg-bg/80 px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-xl lg:hidden">
        <Logo className="h-5 w-auto" />
        <div className="flex items-center gap-1">
          {profileItem ? (
            <NavLink to={profileItem.to} aria-label="Tu perfil" className="rounded-full p-1 ring-accent transition-shadow aria-[current=page]:ring-2">
              <Avatar name={name} small />
            </NavLink>
          ) : (
            <Avatar name={name} small />
          )}
          <button onClick={() => logout()} className="rounded-lg p-2 text-muted transition-colors hover:text-fg" aria-label="Cerrar sesión">
            <Icon name="logout" size={20} />
          </button>
        </div>
      </header>

      <main
        className={`mx-auto w-full px-5 pb-28 pt-6 sm:px-8 lg:pb-12 lg:pt-10 ${width === 'wide' ? 'max-w-6xl' : 'max-w-2xl'}`}
      >
        {/* La clave hace que cada pantalla entre con una animación suave al cambiar de sección. */}
        <div key={pathname} className="animate-enter">
          <Outlet />
        </div>
      </main>

      <BottomNav nav={nav.filter((n) => !n.profile)} />
    </div>
  )
}

function BottomNav({ nav }: { nav: NavItem[] }) {
  // Con 6 secciones los nombres van un poco más pequeños, pero se ven todos (un icono solo no se entiende).
  const dense = nav.length > 5
  return (
    <nav
      aria-label="Secciones"
      style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}
      className="fixed inset-x-0 bottom-0 z-10 grid border-t border-line/60 bg-surface/85 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      {nav.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `${item.theme ?? ''} flex min-w-0 flex-col items-center gap-1 py-2 text-[11px] font-medium transition-colors ${isActive ? 'text-fg' : 'text-faint'}`
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={`grid h-8 place-items-center rounded-full transition-colors duration-200 ${dense ? 'w-12' : 'w-14'} ${isActive ? 'bg-accent-soft text-accent' : ''}`}
              >
                <Icon name={item.icon} size={21} />
              </span>
              <span className={`max-w-full truncate whitespace-nowrap ${dense ? 'text-[10px] tracking-tight' : ''}`}>{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

function UserCard({ name, role }: { name: string; role: string }) {
  return (
    <div className="mt-auto flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
      <Avatar name={name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="text-xs text-faint">{role}</p>
      </div>
      <button onClick={() => logout()} className="rounded-lg p-2 text-muted transition-colors hover:bg-raised hover:text-fg" aria-label="Cerrar sesión">
        <Icon name="logout" size={18} />
      </button>
    </div>
  )
}

export function Avatar({ name, small }: { name: string; small?: boolean }): ReactNode {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-raised font-semibold text-muted ring-1 ring-line ${small ? 'h-7 w-7 text-[10px]' : 'h-9 w-9 text-xs'}`}
    >
      {initials(name) || '·'}
    </span>
  )
}
