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
import { claimInvite, currentTimezone, getInvite, inviteProblem, type InviteProblem } from '../../lib/invites'
import type { InviteDoc } from '../../lib/types'
import { AuthShell } from './AuthShell'
import { useAuth } from './AuthProvider'

const problemText: Record<InviteProblem, string> = {
  missing: 'Este enlace de invitación no es válido. Comprueba que lo has copiado entero o pide uno nuevo a tu entrenador.',
  used: 'Esta invitación ya se ha usado. Si ya tienes cuenta, inicia sesión.',
  revoked: 'Tu entrenador ha anulado esta invitación. Pídele un enlace nuevo.',
  expired: 'Esta invitación ha caducado. Pide a tu entrenador un enlace nuevo.',
}

export function RegisterPage() {
  const [params] = useSearchParams()
  const code = params.get('codigo') ?? ''
  const state = useAuth()

  const [invite, setInvite] = useState<InviteDoc | null | undefined>(undefined)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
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

  if (state.status === 'trainer' || state.status === 'client') return <Navigate to="/" replace />
  if (!code) return <PasteInvite />
  if (invite === undefined || state.status === 'loading') return <FullScreenLoader />

  const problem = inviteProblem(invite)
  if (problem || !invite) {
    return (
      <AuthShell title="Invitación no disponible">
        <Notice tone="error">{problemText[problem ?? 'missing']}</Notice>
        <Link to="/login" className="text-center text-sm text-accent underline-offset-4 hover:underline">
          Ir a iniciar sesión
        </Link>
      </AuthShell>
    )
  }

  // Ya hay una sesión abierta con ese email pero sin alta terminada: basta con completar el alta.
  const pendingUser = state.status === 'noProfile' && state.user.email === invite.email ? state.user : null
  const passwordError = password && password.length < 8 ? 'Usa al menos 8 caracteres.' : undefined
  const confirmError = confirm && confirm !== password ? 'Las contraseñas no coinciden.' : undefined
  const canSubmit = pendingUser || (password.length >= 8 && confirm === password)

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
      subtitle="Tu entrenador te ha invitado a ALM Performance. Crea tu contraseña para empezar."
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Card className="flex flex-col gap-1 p-4">
          <span className="text-xs text-faint">Tu email de acceso</span>
          <span className="break-all font-medium">{invite.email}</span>
        </Card>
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
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" block loading={busy} disabled={!canSubmit}>
          {pendingUser ? 'Completar alta' : 'Crear mi cuenta'}
        </Button>
      </form>
    </AuthShell>
  )
}

/** Saca el código de un enlace de invitación pegado entero, o devuelve el texto si ya es el código. */
export function extractInviteCode(text: string): string {
  const value = text.trim()
  try {
    const url = new URL(value)
    return url.searchParams.get('codigo')?.trim() ?? ''
  } catch {
    return /^[A-Za-z0-9_-]{16,64}$/.test(value) ? value : ''
  }
}

/** «Crear cuenta» sin enlace: se pide el enlace o código que envió el entrenador. */
function PasteInvite() {
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const found = extractInviteCode(value)
    if (!found) {
      setError('No reconozco ese enlace. Cópialo entero desde el mensaje de tu entrenador.')
      return
    }
    navigate(`/registro?codigo=${encodeURIComponent(found)}`)
  }

  return (
    <AuthShell
      title="Crear cuenta"
      subtitle="ALM Performance funciona por invitación. Tu entrenador te envía un enlace personal para crear tu cuenta."
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field
          label="Enlace de invitación"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError(null)
          }}
          placeholder="https://alm-performance.web.app/registro?codigo=…"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          error={error ?? undefined}
        />
        <Button type="submit" size="lg" block disabled={!value.trim()}>
          Continuar
        </Button>
        <Link to="/login" className="self-center py-2 text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
          Ya tengo cuenta
        </Link>
      </form>
    </AuthShell>
  )
}
