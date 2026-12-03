import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Icon } from '../../../components/ui/Icon'
import { Notice } from '../../../components/ui/Notice'
import { errorMessage } from '../../../lib/errors'
import { db } from '../../../lib/firebase'
import { giveHealthConsent } from '../../../lib/nutrition/profile'
import type { NutritionConsentDoc } from '../../../lib/nutrition/types'

/** Consentimiento explícito para tratar datos de salud en ALM Nutrition (art. 9.2.a RGPD). Sin él no se guarda nada. */
export function ConsentCard({ uid, role, existing }: { uid: string; role: 'trainer' | 'client' | 'independent'; existing: NutritionConsentDoc | null }) {
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')

  async function accept() {
    setBusy(true)
    setFailure('')
    try {
      await giveHealthConsent(db, uid, existing)
    } catch (err) {
      setFailure(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-5 sm:p-7">
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Icon name="leaf" size={22} />
        </span>
        <div>
          <h2 className="text-2xl font-bold">Antes de empezar</h2>
          <p className="mt-1 text-muted">Para personalizar tu alimentación necesitamos algunos datos de salud. Así los tratamos:</p>
        </div>
      </div>

      <ul className="flex flex-col gap-3 text-sm text-muted">
        <li>
          <strong className="text-fg">Qué datos:</strong> objetivos, actividad, hábitos, gustos y, si los indicas, alergias, intolerancias,
          restricciones, suplementos y si tienes alguna patología relacionada con la alimentación. Peso y altura se guardan en tus medidas.
        </li>
        <li>
          <strong className="text-fg">Para qué:</strong> solo para orientarte sobre tu alimentación deportiva y evitar alimentos que no debes
          tomar.
        </li>
        <li>
          <strong className="text-fg">Quién los ve:</strong>{' '}
          {role === 'client'
            ? 'solo tú. Tu entrenador no ve tus datos de nutrición salvo que decidas compartirlos, apartado por apartado.'
            : 'solo tú.'}{' '}
          Se guardan en Firebase (Google), en servidores de la Unión Europea.
        </li>
        <li>
          <strong className="text-fg">Asistente con IA:</strong> no se usa con este consentimiento. Si más adelante quieres usar Nutri AI, te
          pediremos un permiso aparte.
        </li>
        <li>
          <strong className="text-fg">Tus derechos:</strong> puedes cambiar tus respuestas, retirar el consentimiento o pedir que se borren tus
          datos cuando quieras. Más detalle en la{' '}
          <Link to="/privacidad" className="text-accent underline">
            política de privacidad
          </Link>
          .
        </li>
      </ul>

      <Notice>
        ALM Nutrition ofrece información educativa y orientativa. No diagnostica ni trata enfermedades y no sustituye a un
        dietista-nutricionista.
      </Notice>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-accent)]" />
        <span className="text-sm">
          Doy mi consentimiento explícito para que ALM Performance trate mis datos de salud y alimentación con este fin.
        </span>
      </label>

      {failure && <Notice tone="error">{failure}</Notice>}

      <Button onClick={accept} disabled={!checked} loading={busy} className="sm:self-end">
        Aceptar y empezar
      </Button>
    </Card>
  )
}
