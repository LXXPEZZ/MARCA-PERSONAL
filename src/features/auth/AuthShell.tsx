import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../../components/ui/Icon'
import { Logo } from '../../components/ui/Logo'

/** Marco común de las pantallas de acceso: mismo fondo que la bienvenida y formulario centrado. */
export function AuthShell({
  title,
  subtitle,
  children,
  back = true,
}: {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  /** Muestra la flecha para volver a la pantalla de bienvenida. */
  back?: boolean
}) {
  return (
    <div className="brand-backdrop min-h-dvh">
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pb-10 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <div className="flex h-11 items-center justify-between">
          {back ? (
            <Link to="/" className="-ml-2 rounded-lg p-2 text-muted transition-colors hover:text-fg" aria-label="Volver al inicio">
              <Icon name="back" />
            </Link>
          ) : (
            <span />
          )}
          <Logo variant="symbol" className="h-6 w-auto" />
        </div>
        <div className="flex flex-1 flex-col justify-center gap-7 py-10">
          <header className="flex animate-enter flex-col gap-2">
            <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
            {subtitle && <div className="text-muted">{subtitle}</div>}
          </header>
          <div className="animate-enter delay-1 flex flex-col gap-4">{children}</div>
        </div>
        <p className="text-center text-xs text-faint">ALM Performance</p>
      </main>
    </div>
  )
}
