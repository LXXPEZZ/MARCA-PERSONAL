import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Icon } from '../../../components/ui/Icon'
import { Notice } from '../../../components/ui/Notice'
import { Spinner } from '../../../components/ui/Spinner'
import { QUESTIONNAIRE_STEPS, formFromDocs, hasHealthConsent, latestBody, type QuestionnaireForm } from '../../../lib/nutrition/profile'
import { useNutritionData, useNutritionOwner } from '../data'
import { ConsentCard } from './ConsentCard'
import { Questionnaire } from './Questionnaire'
import { PrivacyCards } from './PrivacyCards'
import { summary } from './Summary'

/** Mi perfil nutricional: consentimiento, cuestionario por pasos y resumen editable de las respuestas. */
export function NutritionProfilePage() {
  const owner = useNutritionOwner()
  if (!owner) return null
  return <ProfileContent owner={owner} />
}

function ProfileContent({ owner }: { owner: NonNullable<ReturnType<typeof useNutritionOwner>> }) {
  const data = useNutritionData(owner.uid)
  const [editing, setEditing] = useState<{ start: number; mode: 'wizard' | 'edit'; form: QuestionnaireForm } | null>(null)

  if (data.loading)
    return (
      <div className="grid place-items-center py-16">
        <Spinner />
      </div>
    )
  if (data.error) return <Notice tone="error">No se ha podido cargar tu perfil nutricional. Comprueba tu conexión y vuelve a intentarlo.</Notice>
  if (!hasHealthConsent(data.consent)) return <ConsentCard uid={owner.uid} role={owner.role} existing={data.consent} />

  const body = latestBody(data.measurements)
  const open = (start: number, mode: 'wizard' | 'edit') =>
    setEditing({ start, mode, form: formFromDocs(owner, data.profile, data.health, data.calendar, body) })

  if (editing)
    return (
      <Questionnaire
        key={`${editing.mode}-${editing.start}`}
        owner={owner}
        initial={editing.form}
        profile={data.profile}
        body={body}
        start={editing.start}
        mode={editing.mode}
        onClose={() => {
          setEditing(null)
          window.scrollTo({ top: 0 })
        }}
      />
    )

  const done = data.profile?.completedAt != null
  const consentDate = data.consent?.healthDataAt?.toDate().toLocaleDateString('es-ES') ?? ''
  if (!done) {
    const saved = data.profile?.step ?? 0
    return (
      <div className="flex flex-col gap-6">
        <Card className="flex flex-col items-start gap-4 sm:p-7">
          <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent">
            <Icon name="clipboard" size={22} />
          </span>
          <div>
            <h2 className="text-2xl font-bold">{saved ? 'Continúa tu cuestionario' : 'Tu cuestionario nutricional'}</h2>
            <p className="mt-1 text-muted">
              6 apartados cortos: datos personales, objetivos, actividad, alimentación, organización y hábitos. Unos 5 minutos. Se guarda al
              terminar cada apartado, así puedes dejarlo a medias.
            </p>
          </div>
          {saved > 0 && (
            <p className="text-sm text-faint">
              Llevas {saved} de {QUESTIONNAIRE_STEPS.length} apartados.
            </p>
          )}
          <Button onClick={() => open(Math.min(saved, QUESTIONNAIRE_STEPS.length - 1), 'wizard')}>{saved ? 'Continuar' : 'Empezar'}</Button>
        </Card>
        <PrivacyCards owner={owner} consentDate={consentDate} />
      </div>
    )
  }

  const f = formFromDocs(owner, data.profile, data.health, data.calendar, body)
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold">Mi perfil nutricional</h2>
        <p className="mt-1 text-sm text-muted">Tus respuestas. Puedes cambiar cualquier apartado cuando quieras.</p>
      </div>
      <div className="grid gap-4">
        {QUESTIONNAIRE_STEPS.map((s, i) => (
          <Card key={s.key} className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">Apartado {s.letter}</p>
                <h3 className="font-display text-lg font-bold">{s.title}</h3>
              </div>
              <Button variant="secondary" size="sm" onClick={() => open(i, 'edit')} aria-label={`Editar ${s.title}`}>
                <Icon name="edit" size={16} /> Editar
              </Button>
            </div>
            <dl className="grid gap-2 text-sm">{summary(i, f)}</dl>
          </Card>
        ))}
      </div>
      <div className="mt-2">
        <PrivacyCards owner={owner} consentDate={consentDate} />
      </div>
    </div>
  )
}

