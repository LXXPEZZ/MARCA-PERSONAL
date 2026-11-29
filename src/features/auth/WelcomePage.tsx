import { Link } from 'react-router-dom'
import { Logo } from '../../components/ui/Logo'
import { GoogleButton } from './GoogleButton'

const buttonBase =
  'inline-flex h-14 w-full select-none items-center justify-center rounded-2xl px-6 font-display text-base font-bold tracking-wide transition-colors duration-150 active:scale-[0.98]'

/** Primera pantalla para quien no ha iniciado sesión: marca, frase y acceso. Sin datos internos. */
export function WelcomePage() {
  return (
    <div className="brand-backdrop relative min-h-dvh overflow-hidden">
      <div className="brand-grid pointer-events-none absolute inset-0" aria-hidden="true" />
      <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 sm:justify-center pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(3rem,env(safe-area-inset-top))]">
        <div className="flex flex-1 flex-col items-center justify-center gap-10 text-center sm:flex-none">
          <Logo variant="vertical" className="w-56 animate-enter sm:w-64" />
          <div className="flex flex-col gap-3">
            <p className="animate-enter delay-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
              Entrenamiento personal y rendimiento
            </p>
            <h1 className="animate-enter delay-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Entrena con método.
              <br />
              <span className="text-muted">Mide lo que importa.</span>
            </h1>
          </div>
        </div>

        <div className="flex animate-enter delay-3 flex-col gap-3 sm:mt-14">
          <Link to="/login" className={`${buttonBase} bg-accent-strong text-white hover:bg-accent`}>
            Iniciar sesión
          </Link>
          <GoogleButton />
          <p className="mt-3 text-center text-sm text-muted">
            ¿Te ha invitado tu entrenador?{' '}
            <Link to="/registro" className="font-medium text-fg underline-offset-4 hover:underline">
              Crear cuenta
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}
