import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { Icon, type IconName } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { createOwnAccount, trainerSignupOpen } from '../../lib/accounts'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { AuthShell } from './AuthShell'
import { logout, useAuth } from './AuthProvider'
import { ConsentCheckbox, EnterInviteCode } from './RegisterPage'

type Mode = 'independent' | 'trainer' | 'client'

const MODES: { id: Mode; icon: IconName; title: string; text: string }[] = [
  {
    id: 'independent',
    icon: 'bolt',
    title: 'Entrenamiento independiente',
    text: 'Creas tus rutinas, registras tus entrenos y sigues tu evolución y tu rendimiento por tu cuenta.',
  },
  {
    id: 'trainer',
    icon: 'users',
    title: 'Soy entrenador',
    text: 'Gestionas clientes, preparas y asignas rutinas y sigues su progreso y su rendimiento.',
  },
  {
    id: 'client',
    icon: 'user',
    title: 'Soy cliente',
    text: 'Tu entrenador te prepara las rutinas. Necesitas el código de vinculación que te ha enviado.',
  },
]

/**
 * Primera vez que entra una cuenta sin modalidad: elige cómo va a usar la app.
 * Se guarda en Firebase y no se vuelve a preguntar.
 */
export function ChooseModePage() {
  const state = useAuth()
  const user = state.status === 'noProfile' ? state.user : null
  const [mode, setMode] = useState<Mode | null>(null)
  const [name, setName] = useState(user?.displayName ?? '')
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // La app tiene un único entrenador (su dueño): si ya existe, «Soy entrenador» no se ofrece.
  const [trainerOpen, setTrainerOpen] = useState(false)
  useEffect(() => {
    let alive = true
    trainerSignupOpen(db).then((open) => alive && setTrainerOpen(open))
    return () => {
      alive = false
    }
  }, [])

  if (!user) return null
  if (mode === 'client') return <EnterInviteCode signedIn onBack={() => setMode(null)} />

  if (mode) {
    const chosen = MODES.find((m) => m.id === mode)!
    async function onSubmit(e: FormEvent) {
      e.preventDefault()
      if (!user || !name.trim() || !accepted || mode === 'client' || !mode) return
      setBusy(true)
      setError(null)
      try {
        await createOwnAccount(db, { uid: user.uid, email: (user.email ?? '').toLowerCase(), displayName: name, role: mode })
        // La app detecta el perfil nuevo y lleva a su panel.
      } catch (err) {
        setError(errorMessage(err))
        setBusy(false)
      }
    }
    return (
      <AuthShell back={false} title={chosen.title} subtitle="Un último paso para terminar tu alta.">
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <Field label="Tu nombre y apellidos" autoComplete="name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          <ConsentCheckbox
            checked={accepted}
            onChange={setAccepted}
            purpose={
              mode === 'trainer'
                ? 'para que se traten mis datos de cuenta y los de mis clientes con el fin de gestionar sus entrenamientos'
                : 'para que se traten mis datos de entrenamiento, medidas y salud con el fin de registrar y seguir mi progreso'
            }
          />
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" size="lg" block loading={busy} disabled={!name.trim() || !accepted}>
            Empezar
          </Button>
          <button type="button" onClick={() => setMode(null)} className="self-center py-2 text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
            Elegir otra modalidad
          </button>
        </form>
      </AuthShell>
    )
  }

  return (
    <AuthShell back={false} title="¿Cómo vas a usar ALM Performance?" subtitle="Elige una opción. Se guarda en tu cuenta y no te lo volveremos a preguntar.">
      <ul className="flex flex-col gap-3" aria-label="Modalidades">
        {MODES.filter((m) => m.id !== 'trainer' || trainerOpen).map((m) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => setMode(m.id)}
              className="group flex w-full items-start gap-4 rounded-2xl border border-line bg-surface p-4 text-left transition-colors duration-150 hover:border-accent/60 hover:bg-raised focus-visible:border-accent active:scale-[0.99]"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <Icon name={m.icon} size={22} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-display text-base font-bold">{m.title}</span>
                <span className="text-sm text-muted">{m.text}</span>
              </span>
              <Icon name="back" size={18} className="mt-3 shrink-0 rotate-180 text-faint transition-colors group-hover:text-accent" />
            </button>
          </li>
        ))}
      </ul>
      <p className="text-center text-xs text-faint">
        Has entrado como {user.email}.{' '}
        <button type="button" onClick={() => logout()} className="underline underline-offset-4 hover:text-fg">
          Cerrar sesión
        </button>
      </p>
    </AuthShell>
  )
}
