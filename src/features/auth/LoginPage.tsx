import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth'
import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { Notice } from '../../components/ui/Notice'
import { errorMessage } from '../../lib/errors'
import { auth } from '../../lib/firebase'
import { normalizeEmail } from '../../lib/invites'
import { AuthShell } from './AuthShell'
import { GoogleButton, OrDivider } from './GoogleButton'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setBusy(true)
    try {
      await signInWithEmailAndPassword(auth, normalizeEmail(email), password)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  async function onForgot() {
    setError(null)
    setInfo(null)
    if (!email.includes('@')) {
      setError('Escribe primero tu email y vuelve a pulsar «He olvidado mi contraseña».')
      return
    }
    try {
      await sendPasswordResetEmail(auth, normalizeEmail(email))
    } catch {
      // No revelamos si el email existe: el mensaje es el mismo en ambos casos.
    }
    setInfo('Si hay una cuenta con ese email, te hemos enviado un enlace para crear una contraseña nueva.')
  }

  return (
    <AuthShell title="Inicia sesión" subtitle="Accede a tus entrenamientos y a tu progreso.">
      <GoogleButton />
      <OrDivider />
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Field
          label="Contraseña"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <Notice tone="error">{error}</Notice>}
        {info && <Notice tone="success">{info}</Notice>}
        <Button type="submit" size="lg" block loading={busy} disabled={!email || !password}>
          Entrar
        </Button>
        <button type="button" onClick={onForgot} className="self-center py-2 text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
          He olvidado mi contraseña
        </button>
      </form>
    </AuthShell>
  )
}
