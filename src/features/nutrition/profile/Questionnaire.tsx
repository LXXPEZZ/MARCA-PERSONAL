import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Notice } from '../../../components/ui/Notice'
import { errorMessage } from '../../../lib/errors'
import { db } from '../../../lib/firebase'
import { QUESTIONNAIRE_STEPS, saveQuestionnaireStep, validateStep, type NutritionOwner, type QuestionnaireForm } from '../../../lib/nutrition/profile'
import type { NutritionProfileDoc } from '../../../lib/nutrition/types'
import { StepActivity, StepFood, StepGoals, StepHabits, StepOrganization, StepPersonal, type StepProps } from './QuestionnaireSteps'

const STEP_VIEWS = [StepPersonal, StepGoals, StepActivity, StepFood, StepOrganization, StepHabits]

/**
 * Cuestionario nutricional por pasos. Cada paso se guarda al continuar, así se puede dejar a medias.
 * - mode 'wizard': recorre todos los pasos desde `start`.
 * - mode 'edit': edita un solo paso y vuelve al resumen.
 */
export function Questionnaire({
  owner,
  initial,
  profile,
  body,
  start,
  mode,
  onClose,
}: {
  owner: NutritionOwner
  initial: QuestionnaireForm
  profile: NutritionProfileDoc | null
  body: { weightKg: number | null; heightCm: number | null }
  start: number
  mode: 'wizard' | 'edit'
  onClose: () => void
}) {
  const [f, setF] = useState(initial)
  const [step, setStep] = useState(start)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')

  const set: StepProps['set'] = (key, value) => setF((prev) => ({ ...prev, [key]: value }))
  const last = step === QUESTIONNAIRE_STEPS.length - 1
  const View = STEP_VIEWS[step]
  const meta = QUESTIONNAIRE_STEPS[step]

  async function save() {
    const e = validateStep(step, f)
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    setFailure('')
    try {
      await saveQuestionnaireStep(db, owner, step, f, profile, body, mode === 'wizard' && last)
      if (mode === 'edit' || last) onClose()
      else {
        setStep(step + 1)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    } catch (err) {
      setFailure(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-6 sm:p-7">
      {mode === 'wizard' ? (
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-faint">
            <span>
              Paso {step + 1} de {QUESTIONNAIRE_STEPS.length}
            </span>
            <span className="tabular">{Math.round(((step + 1) / QUESTIONNAIRE_STEPS.length) * 100)} %</span>
          </div>
          <ol className="mt-2 grid grid-cols-6 gap-1.5" aria-label="Progreso del cuestionario">
            {QUESTIONNAIRE_STEPS.map((s, i) => (
              <li key={s.key} aria-current={i === step ? 'step' : undefined} className={`h-1.5 rounded-full ${i <= step ? 'bg-accent' : 'bg-raised'}`}>
                <span className="sr-only">
                  {s.letter}. {s.title}
                  {i < step ? ' (hecho)' : ''}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">Apartado {meta.letter}</p>
        <h2 className="mt-1 text-2xl font-bold">{meta.title}</h2>
      </header>

      <View f={f} set={set} errors={errors} sharedWithIntake={owner.role === 'client'} />

      {Object.keys(errors).length > 0 && <Notice tone="error">Revisa los campos marcados.</Notice>}
      {failure && <Notice tone="error">{failure}</Notice>}

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-between">
        {mode === 'wizard' ? (
          <Button variant="ghost" type="button" onClick={() => (step === 0 ? onClose() : setStep(step - 1))} disabled={busy}>
            {step === 0 ? 'Salir' : 'Atrás'}
          </Button>
        ) : (
          <Button variant="ghost" type="button" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
        )}
        <Button type="button" onClick={save} loading={busy}>
          {mode === 'edit' ? 'Guardar cambios' : last ? 'Guardar y terminar' : 'Guardar y seguir'}
        </Button>
      </div>
    </Card>
  )
}
