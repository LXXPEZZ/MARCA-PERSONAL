import { Logo } from '../../components/ui/Logo'
import { emptyIntake } from '../../lib/intake'
import { logout, useClient } from '../auth/AuthProvider'
import { IntakeForm } from './IntakeForm'

/** Primera vez que entra un cliente: rellena su ficha antes de ver su panel. */
export function IntakeOnboarding() {
  const { user, profile, client } = useClient()
  return (
    <div className="brand-backdrop min-h-dvh">
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-5 pb-16 pt-[max(1.5rem,env(safe-area-inset-top))] sm:px-8">
        <div className="flex h-11 items-center justify-between">
          <Logo className="h-5 w-auto" />
          <button onClick={() => logout()} className="rounded-lg px-2 py-1 text-sm text-muted transition-colors hover:text-fg">
            Cerrar sesión
          </button>
        </div>
        <header className="flex animate-enter flex-col gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">Paso 1 de 1</p>
          <h1 className="text-3xl font-extrabold tracking-tight">Tu ficha, {profile.displayName.split(' ')[0]}</h1>
          <p className="text-muted">
            Cuéntanos cómo estás y qué buscas. Tu entrenador la usará para preparar tus entrenamientos. Puedes cambiarla cuando quieras desde tu
            perfil.
          </p>
        </header>
        <div className="animate-enter delay-1">
          <IntakeForm
            uid={user.uid}
            trainerId={client?.trainerId ?? ''}
            initial={emptyIntake(client, profile.displayName)}
            existing={null}
            submitLabel="Guardar y entrar"
          />
        </div>
      </main>
    </div>
  )
}
