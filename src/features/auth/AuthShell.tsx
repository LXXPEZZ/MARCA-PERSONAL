import type { ReactNode } from 'react'
import { Logo } from '../../components/ui/Logo'

/** Marco común de las pantallas de acceso: logotipo arriba y formulario centrado. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-10 pt-[max(2.5rem,env(safe-area-inset-top))]">
      <Logo className="h-7 w-auto self-start" />
      <div className="mt-auto flex flex-col gap-6 pt-16 sm:mt-24">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
          {subtitle && <div className="text-muted">{subtitle}</div>}
        </header>
        {children}
      </div>
      <p className="mt-auto pt-12 text-center text-xs text-faint">Entrenamiento personal · ALM Performance</p>
    </main>
  )
}
