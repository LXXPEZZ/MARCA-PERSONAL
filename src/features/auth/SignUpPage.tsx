import { createUserWithEmailAndPassword } from 'firebase/auth'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { Notice } from '../../components/ui/Notice'
import { errorMessage } from '../../lib/errors'
import { auth } from '../../lib/firebase'
import { normalizeEmail } from '../../lib/invites'
import { AuthShell } from './AuthShell'
import { GoogleButton, OrDivider } from './GoogleButton'

/**
 * Crear cuenta (sin invitación). Después de crearla, la app pide elegir la modalidad:
 * independiente, entrenador o cliente (que pide el código de su entrenador).
 */
export function SignUpPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const passwordError = password && password.length < 8 ? 'Usa al menos 8 caracteres.' : undefined
  const confirmError = confirm && confirm !== password ? 'Las contraseñas no coinciden.' : undefined
  const canSubmit = email.includes('@') && password.length >= 8 && confirm === password

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setBusy(true)
    setError(null)
    try {
      await createUserWithEmailAndPassword(auth, normalizeEmail(email), password)
      // La app detecta la cuenta nueva sin modalidad y muestra la elección.
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Crear cuenta" subtitle="Después elegirás cómo vas a usar ALM Performance.">
      <GoogleButton label="Crear cuenta con Google" />
      <OrDivider />
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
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
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" block loading={busy} disabled={!canSubmit}>
          Crear cuenta
        </Button>
        <div className="flex flex-col items-center gap-1 text-sm text-muted">
          <Link to="/codigo" className="py-1.5 underline-offset-4 hover:text-fg hover:underline">
            Tengo un código de mi entrenador
          </Link>
          <Link to="/login" className="py-1.5 underline-offset-4 hover:text-fg hover:underline">
            Ya tengo cuenta
          </Link>
        </div>
      </form>
    </AuthShell>
  )
}
