import { createUserWithEmailAndPassword } from 'firebase/auth'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field } from '../../components/ui/Field'
import { Notice } from '../../components/ui/Notice'
import { FullScreenLoader } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/errors'
import { auth, db } from '../../lib/firebase'
import { claimInvite, currentTimezone, getInvite, inviteProblem, parseInviteInput, type InviteProblem } from '../../lib/invites'
import type { InviteDoc } from '../../lib/types'
import { AuthShell } from './AuthShell'
import { logout, useAuth } from './AuthProvider'
import { GoogleButton, OrDivider } from './GoogleButton'
import { SignUpPage } from './SignUpPage'

const problemText: Record<InviteProblem, string> = {
  missing: 'Este código de invitación no existe. Comprueba que lo has escrito bien o pide uno nuevo a tu entrenador.',
  used: 'Esta invitación ya se ha usado. Si ya tienes cuenta, inicia sesión.',
  revoked: 'Tu entrenador ha anulado esta invitación. Pídele una nueva.',
  expired: 'Esta invitación ha caducado. Pide a tu entrenador una nueva.',
}

export function RegisterPage() {
  const [params] = useSearchParams()
  const code = parseInviteInput(params.get('codigo') ?? '')
  const state = useAuth()

  const [invite, setInvite] = useState<InviteDoc | null | undefined>(undefined)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!code) {
      setInvite(null)
      return
    }
    getInvite(db, code)
      .then((inv) => !cancelled && setInvite(inv))
      .catch(() => !cancelled && setInvite(null))
    return () => {
      cancelled = true
    }
  }, [code])

  if (state.status === 'trainer' || state.status === 'client' || state.status === 'independent') return <Navigate to="/" replace />
  if (!code) return state.status === 'noProfile' ? <Navigate to="/" replace /> : <SignUpPage />
  if (invite === undefined || state.status === 'loading') return <FullScreenLoader />

  const problem = inviteProblem(invite)
  if (problem || !invite) {
    return (
      <AuthShell title="Invitación no disponible">
        <Notice tone="error">{problemText[problem ?? 'missing']}</Notice>
        <Link to="/registro" className="text-center text-sm text-accent underline-offset-4 hover:underline">
          Probar con otro código
        </Link>
      </AuthShell>
    )
  }

  // Ya hay una sesión abierta (por ejemplo con Google) pero sin alta terminada.
  const signedInEmail = state.status === 'noProfile' ? (state.user.email ?? '').toLowerCase() : null
  if (signedInEmail && signedInEmail !== invite.email) {
    return (
      <AuthShell title="El email no coincide" back={false}>
        <Notice tone="error">
          Has entrado como <strong>{signedInEmail}</strong>, pero esta invitación es para <strong>{invite.email}</strong>.
          Cierra sesión y entra con ese email, o pide a tu entrenador que te invite con este.
        </Notice>
        <Button variant="secondary" block onClick={() => logout()}>
          Cerrar sesión
        </Button>
      </AuthShell>
    )
  }
  const pendingUser = state.status === 'noProfile' ? state.user : null

  const passwordError = password && password.length < 8 ? 'Usa al menos 8 caracteres.' : undefined
  const confirmError = confirm && confirm !== password ? 'Las contraseñas no coinciden.' : undefined
  const canSubmit = accepted && (pendingUser || (password.length >= 8 && confirm === password))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!invite || !canSubmit) return
    setBusy(true)
    setError(null)
    try {
      const user = pendingUser ?? (await createUserWithEmailAndPassword(auth, invite.email, password)).user
      await claimInvite(db, { code, uid: user.uid, email: invite.email, invite, timezone: currentTimezone() })
      // AuthProvider detecta el nuevo perfil y la app lleva al cliente a su inicio.
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title={`Hola, ${invite.displayName}`}
      subtitle={
        pendingUser
          ? 'Ya casi está. Acepta la política de privacidad para terminar tu alta.'
          : 'Tu entrenador te ha invitado a ALM Performance. Crea tu cuenta para empezar.'
      }
    >
      <Card className="flex flex-col gap-1 p-4">
        <span className="text-xs text-faint">Tu email de acceso</span>
        <span className="break-all font-medium">{invite.email}</span>
      </Card>
      {!pendingUser && (
        <>
          <GoogleButton label="Crear cuenta con Google" />
          <p className="-mt-1 text-xs text-faint">Usa la cuenta de Google de {invite.email}.</p>
          <OrDivider />
        </>
      )}
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {!pendingUser && (
          <>
            <Field
              label="Contraseña"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint="Mínimo 8 caracteres."
              error={passwordError}
              required
            />
            <Field
              label="Repite la contraseña"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              error={confirmError}
              required
            />
          </>
        )}
        <ConsentCheckbox checked={accepted} onChange={setAccepted} />
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" block loading={busy} disabled={!canSubmit}>
          {pendingUser ? 'Completar alta' : 'Crear mi cuenta'}
        </Button>
      </form>
    </AuthShell>
  )
}

/** Consentimiento explícito (RGPD art. 9): se tratan datos de salud y de entrenamiento. */
export function ConsentCheckbox({
  checked,
  onChange,
  purpose = 'para que mi entrenador trate mis datos de entrenamiento, medidas y salud para prepararme y seguir mi progreso',
}: {
  checked: boolean
  onChange: (v: boolean) => void
  purpose?: string
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface p-4 text-sm text-muted">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-accent-strong)]"
      />
      <span>
        He leído la{' '}
        <Link to="/privacidad" target="_blank" className="font-medium text-fg underline underline-offset-4">
          política de privacidad
        </Link>{' '}
        y doy mi consentimiento {purpose}.
      </span>
    </label>
  )
}

/** «Crear cuenta» o perfil sin vincular: se pide el código o el enlace que envió el entrenador. */
export function EnterInviteCode({ signedIn = false, onBack }: { signedIn?: boolean; onBack?: () => void }) {
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const found = parseInviteInput(value)
    if (!found) {
      setError('Ese código no es válido. Tiene 12 letras y números, como ABCD-EFGH-2345.')
      return
    }
    navigate(`/registro?codigo=${encodeURIComponent(found)}`)
  }

  return (
    <AuthShell
      back={!signedIn}
      title={signedIn ? 'Vincúlate con tu entrenador' : 'Código de tu entrenador'}
      subtitle="Escribe el código de vinculación que te ha enviado tu entrenador o pega su enlace."
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field
          label="Código de vinculación"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError(null)
          }}
          placeholder="ABCD-EFGH-2345"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          error={error ?? undefined}
        />
        <Button type="submit" size="lg" block disabled={!value.trim()}>
          Continuar
        </Button>
        {onBack && (
          <button type="button" onClick={onBack} className="self-center py-2 text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
            Elegir otra modalidad
          </button>
        )}
        {signedIn ? (
          <button type="button" onClick={() => logout()} className="self-center py-2 text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
            Cerrar sesión
          </button>
        ) : (
          <Link to="/login" className="self-center py-2 text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
            Ya tengo cuenta
          </Link>
        )}
      </form>
    </AuthShell>
  )
}
