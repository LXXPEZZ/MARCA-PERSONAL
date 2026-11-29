import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { INVITE_DAYS, createInvite, inviteLink, normalizeEmail } from '../../lib/invites'
import { ShareInvite } from './ShareInvite'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function InviteForm({ trainerId, onClose }: { trainerId: string; onClose: () => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<{ link: string; name: string } | null>(null)

  const emailError = touched && !EMAIL_RE.test(normalizeEmail(email)) ? 'Escribe un email válido.' : undefined
  const nameError = touched && !name.trim() ? 'Escribe el nombre del cliente.' : undefined

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!name.trim() || !EMAIL_RE.test(normalizeEmail(email))) return
    setBusy(true)
    setError(null)
    try {
      const code = await createInvite(db, trainerId, { email, displayName: name })
      setCreated({ link: inviteLink(code), name: name.trim() })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{created ? 'Invitación creada' : 'Invitar a un cliente'}</h2>
          <p className="mt-1 text-sm text-muted">
            {created
              ? `Envía el enlace o el código a ${created.name}. Solo sirve una vez, solo para su email, y caduca en ${INVITE_DAYS} días.`
              : 'Generamos un enlace y un código de un solo uso. El cliente entra con Google o crea su contraseña y queda vinculado a ti.'}
          </p>
        </div>
        <button onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg" aria-label="Cerrar">
          <Icon name="close" size={20} />
        </button>
      </div>

      {created ? (
        <>
          <ShareInvite link={created.link} name={created.name} />
          <Button variant="secondary" onClick={() => { setCreated(null); setName(''); setEmail(''); setTouched(false) }}>
            Invitar a otra persona
          </Button>
        </>
      ) : (
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Nombre" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" maxLength={80} error={nameError} />
          <Field
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={emailError}
            hint="Con este email iniciará sesión."
          />
          {error && (
            <div className="sm:col-span-2">
              <Notice tone="error">{error}</Notice>
            </div>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" loading={busy}>
              Crear enlace de invitación
            </Button>
          </div>
        </form>
      )}
    </Card>
  )
}
