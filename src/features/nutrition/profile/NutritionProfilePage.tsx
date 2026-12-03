import { useState, type ReactNode } from 'react'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Icon } from '../../../components/ui/Icon'
import { Notice } from '../../../components/ui/Notice'
import { Spinner } from '../../../components/ui/Spinner'
import { LEVEL_OPTIONS, SEX_OPTIONS } from '../../../lib/intake'
import {
  ACTIVITY_LEVEL_OPTIONS,
  BUDGET_OPTIONS,
  COOKING_TIME_OPTIONS,
  DAY_TYPE_OPTIONS,
  EATS_OUT_OPTIONS,
  EU_ALLERGENS,
  GOAL_OPTIONS,
  INTOLERANCE_OPTIONS,
  PREFERENCE_OPTIONS,
  RESTRICTION_OPTIONS,
  SEVERITY_OPTIONS,
  TIME_OPTIONS,
  WEEKDAYS,
  WEIGHT_TREND_OPTIONS,
  WHO_COOKS_OPTIONS,
  label,
} from '../../../lib/nutrition/options'
import { QUESTIONNAIRE_STEPS, ageFrom, formFromDocs, hasHealthConsent, latestBody, type QuestionnaireForm } from '../../../lib/nutrition/profile'
import { useNutritionData, useNutritionOwner } from '../data'
import { ConsentCard } from './ConsentCard'
import { Questionnaire } from './Questionnaire'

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
  if (!done) {
    const saved = data.profile?.step ?? 0
    return (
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
      <p className="text-xs text-faint">
        Consentimiento para datos de salud dado el {data.consent?.healthDataAt?.toDate().toLocaleDateString('es-ES')}. Para retirarlo o borrar tus
        datos de nutrición, escribe al contacto de privacidad; muy pronto podrás hacerlo desde aquí.
      </p>
    </div>
  )
}

function Row({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3">
      <dt className="text-faint">{k}</dt>
      <dd className="min-w-0 break-words">{children || <span className="text-faint">Sin indicar</span>}</dd>
    </div>
  )
}

const list = (items: string[]) => items.join(', ')
const yes = (v: boolean | null) => (v == null ? '' : v ? 'Sí' : 'No')

function summary(step: number, f: QuestionnaireForm): ReactNode {
  switch (step) {
    case 0: {
      const age = ageFrom(f.birthDate)
      return (
        <>
          <Row k="Edad">{age != null ? `${age} años` : ''}</Row>
          <Row k="Sexo">{f.sex ? label(SEX_OPTIONS, f.sex) : ''}</Row>
          <Row k="Altura">{f.heightCm && `${f.heightCm} cm`}</Row>
          <Row k="Peso">{f.weightKg && `${f.weightKg} kg`}</Row>
          <Row k="Peso objetivo">{f.hasTarget && f.targetWeightKg ? `${f.targetWeightKg} kg` : ''}</Row>
          <Row k="Evolución reciente">{f.weightTrend && label(WEIGHT_TREND_OPTIONS, f.weightTrend)}</Row>
        </>
      )
    }
    case 1:
      return <Row k="Objetivos">{list(f.goals.map((g) => label(GOAL_OPTIONS, g)))}</Row>
    case 2: {
      const days = f.week
        .map((d, i) => (d.type === 'rest' ? '' : `${WEEKDAYS[i].slice(0, 3)} ${label(DAY_TYPE_OPTIONS, d.type).toLowerCase()}${d.time ? ` (${label(TIME_OPTIONS, d.time).toLowerCase()})` : ''}`))
        .filter(Boolean)
      return (
        <>
          <Row k="Deporte">{f.sport}</Row>
          <Row k="Nivel">{f.level && label(LEVEL_OPTIONS, f.level)}</Row>
          <Row k="Entrenos">{days.length ? list(days) : 'Todos los días de descanso'}</Row>
          <Row k="Duración">{f.sessionMinutes && `${f.sessionMinutes} min`}</Row>
          <Row k="Actividad diaria">{f.dailyActivity && label(ACTIVITY_LEVEL_OPTIONS, f.dailyActivity).split(' (')[0]}</Row>
          <Row k="Competiciones">{f.competes ? list(f.competitions.map((c) => `${c.name} (${new Date(`${c.date}T12:00`).toLocaleDateString('es-ES')})`)) : yes(f.competes)}</Row>
        </>
      )
    }
    case 3:
      return (
        <>
          <Row k="Comidas al día">{f.mealsPerDay}</Row>
          <Row k="Horarios">{f.mealTimes}</Row>
          <Row k="Alergias">
            {list(
              f.allergies.map((a) => {
                const name = a.code === 'other' ? a.label : label(EU_ALLERGENS, a.code)
                return a.severity ? `${name} (${label(SEVERITY_OPTIONS, a.severity).split(' (')[0].toLowerCase()})` : name
              }),
            ) || 'Ninguna'}
          </Row>
          <Row k="Intolerancias">{list(f.intolerances.map((t) => (t.code === 'other' ? t.label : label(INTOLERANCE_OPTIONS, t.code)))) || 'Ninguna'}</Row>
          <Row k="Restricciones">{[list(f.restrictions.map((r) => label(RESTRICTION_OPTIONS, r))), f.restrictionNotes].filter(Boolean).join('. ') || 'Ninguna'}</Row>
          <Row k="No quiero">{list(f.excluded)}</Row>
          <Row k="No me gustan">{list(f.dislikes)}</Row>
          <Row k="Favoritos">{list(f.favorites)}</Row>
          <Row k="Preferencias">{list(f.preferences.map((p) => label(PREFERENCE_OPTIONS, p)))}</Row>
        </>
      )
    case 4:
      return (
        <>
          <Row k="Tiempo de cocina">{f.organization.cookingTime && label(COOKING_TIME_OPTIONS, f.organization.cookingTime)}</Row>
          <Row k="Presupuesto">{f.organization.budget && label(BUDGET_OPTIONS, f.organization.budget)}</Row>
          <Row k="Quién cocina">{f.organization.whoCooks && label(WHO_COOKS_OPTIONS, f.organization.whoCooks)}</Row>
          <Row k="Come fuera">{f.organization.eatsOut && label(EATS_OUT_OPTIONS, f.organization.eatsOut)}</Row>
          <Row k="Para llevar">{yes(f.organization.portable)}</Row>
        </>
      )
    default:
      return (
        <>
          <Row k="Sueño">{f.sleepHours && `${f.sleepHours} h`}</Row>
          <Row k="Agua">{f.waterLiters && `${f.waterLiters} l/día`}</Row>
          <Row k="Hambre (1-5)">{f.hunger ?? ''}</Row>
          <Row k="Saciedad (1-5)">{f.satiety ?? ''}</Row>
          <Row k="Suplementos">{f.usesSupplements ? list(f.supplements) || 'Sí' : yes(f.usesSupplements)}</Row>
          <Row k="Patología">{yes(f.clinical)}</Row>
          <Row k="Otros">{f.otherHabits}</Row>
        </>
      )
  }
}
