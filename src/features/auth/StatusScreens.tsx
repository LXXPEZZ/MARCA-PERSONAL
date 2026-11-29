import { Button } from '../../components/ui/Button'
import { AuthShell } from './AuthShell'
import { logout } from './AuthProvider'

export function NoProfileScreen() {
  return (
    <AuthShell
      back={false}
      title="Tu cuenta aún no tiene acceso"
      subtitle="Para entrar necesitas el enlace de invitación que te envía tu entrenador. Ábrelo de nuevo desde este móvil para terminar el alta."
    >
      <Button variant="secondary" block onClick={() => logout()}>
        Cerrar sesión
      </Button>
    </AuthShell>
  )
}

export function NoAccessScreen() {
  return (
    <AuthShell
      back={false}
      title="Acceso en pausa"
      subtitle="Tu entrenador ha desactivado tu acceso por ahora. Tus datos siguen guardados. Habla con él si crees que es un error."
    >
      <Button variant="secondary" block onClick={() => logout()}>
        Cerrar sesión
      </Button>
    </AuthShell>
  )
}

export function NotFoundScreen() {
  return (
    <AuthShell title="Esta página no existe" subtitle="Puede que el enlace esté incompleto.">
      <a href="/" className="text-sm text-accent underline-offset-4 hover:underline">
        Volver al inicio
      </a>
    </AuthShell>
  )
}
