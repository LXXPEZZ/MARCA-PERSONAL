import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Icon } from '../../../components/ui/Icon'
import { Notice } from '../../../components/ui/Notice'
import { aiConfigured, aiErrorMessage, generateJson } from '../../../lib/ai'
import { errorMessage } from '../../../lib/errors'
import { db } from '../../../lib/firebase'
import {
  AI_DAILY_LIMITS,
  buildPlanPrompt,
  hasAiConsent,
  mealNamesFor,
  planFromAi,
  planSchema,
  setAiConsent,
  takeAiUsage,
  usageLeft,
  type AiPlanResponse,
  type AiUsageDoc,
} from '../../../lib/nutrition/aiPlan'
import type { DietRules } from '../../../lib/nutrition/diet'
import { savePlan, type NutritionPlanDoc } from '../../../lib/nutrition/plan'
import { isoDate, type DayTargets } from '../../../lib/nutrition/targets'
import type { DayType, NutritionConsentDoc, NutritionProfileDoc } from '../../../lib/nutrition/types'
import { useDocLive } from '../data'

/** Consentimiento de Nutri AI: qué se envía y a quién, antes de usarla por primera vez. */
export function AiConsentBox({ uid, consent }: { uid: string; consent: NutritionConsentDoc }) {
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line p-4 text-sm">
      <p className="font-semibold">Antes de usar Nutri AI</p>
      <ul className="flex list-disc flex-col gap-1 pl-4 text-muted">
        <li>
          Nutri AI usa Gemini, de Google, a través de Firebase. Se le envía: tus objetivos, el tipo de cada día con tus calorías y macros
          estimados, tus comidas, preferencias y organización, lo que te gusta y no, y la lista de alimentos que puedes tomar.
        </li>
        <li>En el chat se envían además tu plan actual, los últimos mensajes de la conversación y lo que escribas.</li>
        <li>
          No se envían tu nombre, email, edad, peso, alergias, intolerancias ni patologías: los alimentos que no puedes tomar ya no están en la
          lista. No escribas datos de salud en el chat: lo que escribas sí se envía.
        </li>
        <li>Se usa el nivel gratuito de Gemini, en el que Google puede usar el contenido para mejorar sus productos.</li>
        <li>
          Es orientación de nutrición deportiva: no diagnostica ni sustituye a un dietista-nutricionista o a tu médico. La app comprueba cada
          alimento contra tu perfil antes de guardarlo.
        </li>
        <li>Puedes retirar este permiso cuando quieras, sin perder tu plan. Al retirarlo se borra la conversación del chat.</li>
      </ul>
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[var(--color-accent)]" />
        <span>Acepto usar Nutri AI en estas condiciones.</span>
      </label>
      <Button
        className="self-start"
        disabled={!checked}
        loading={busy}
        onClick={async () => {
          setBusy(true)
          setFailure('')
          try {
            await setAiConsent(db, uid, consent, true)
          } catch (err) {
            setFailure(errorMessage(err))
          } finally {
            setBusy(false)
          }
        }}
      >
        Activar Nutri AI
      </Button>
      {failure && <Notice tone="error">{failure}</Notice>}
    </div>
  )
}

/** Generar la semana con Nutri AI. Lo propuesto pasa por los mismos controles que un plan hecho a mano. */
export function AiPlanCard({
  uid,
  consent,
  profile,
  plan,
  week,
  targets,
  rules,
  onSaved,
}: {
  uid: string
  consent: NutritionConsentDoc
  profile: NutritionProfileDoc
  plan: NutritionPlanDoc | null
  week: { type: DayType }[]
  targets: Record<DayType, DayTargets> | null
  rules: DietRules
  onSaved: () => void
}) {
  const usage = useDocLive<AiUsageDoc>('aiUsage', uid, hasAiConsent(consent))
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const today = isoDate(new Date())
  const left = usageLeft(usage.data, 'plans', today)

  async function generate() {
    setConfirming(false)
    setBusy(true)
    setMessage(null)
    try {
      if (!(await takeAiUsage(db, uid, 'plans', today))) {
        setMessage({ tone: 'error', text: `Ya has generado ${AI_DAILY_LIMITS.plans} planes hoy. Mañana podrás volver a hacerlo.` })
        return
      }
      const mealNames = mealNamesFor(profile, plan?.week ?? null)
      const { prompt, allowed } = buildPlanPrompt({ profile, week, targets, mealNames, rules })
      const res = await generateJson<AiPlanResponse>(prompt, planSchema, 16000)
      const { week: next, dropped } = planFromAi(res, mealNames, new Set(allowed.map((f) => f.id)), (d) => targets?.[week[d].type].kcal ?? null)
      await savePlan(db, uid, next, 'ai', plan, rules)
      onSaved()
      setMessage({
        tone: 'success',
        text: `Tu nueva semana está lista. Revisa cada día y cambia lo que quieras.${dropped ? ` Se han descartado ${dropped} alimentos que no estaban permitidos.` : ''}`,
      })
    } catch (err) {
      setMessage({ tone: 'error', text: aiErrorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col items-start gap-3">
      <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent">
        <Icon name="chat" size={20} />
      </span>
      <h2 className="font-display text-lg font-bold">Generar con Nutri AI</h2>
      {!aiConfigured() ? (
        <p className="text-sm text-muted">Nutri AI no está disponible en esta versión de la app.</p>
      ) : !hasAiConsent(consent) ? (
        <AiConsentBox uid={uid} consent={consent} />
      ) : (
        <>
          <p className="text-sm text-muted">
            Propone una semana de platos con tus gustos, tus comidas y tu objetivo de cada día. La app ajusta las cantidades a tus calorías y
            comprueba cada alimento. Tarda unos segundos.
          </p>
          {confirming ? (
            <div className="flex flex-col gap-3 rounded-xl border border-line p-4">
              <p className="text-sm">Sustituirá tu semana actual. ¿Seguimos?</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={generate}>Sí, generar</Button>
                <Button variant="ghost" onClick={() => setConfirming(false)}>
                  Cancelar
                </Button>
              </div>
            </div>
          ) : (
            <Button onClick={() => (plan ? setConfirming(true) : generate())} loading={busy} disabled={left === 0}>
              {busy ? 'Generando…' : plan ? 'Generar otra semana' : 'Generar mi semana'}
            </Button>
          )}
          <p className="text-xs text-faint">
            Te quedan {left} de {AI_DAILY_LIMITS.plans} hoy.{' '}
            <button
              type="button"
              className="underline hover:text-fg"
              onClick={() => setAiConsent(db, uid, consent, false).catch((err) => setMessage({ tone: 'error', text: errorMessage(err) }))}
            >
              Desactivar Nutri AI
            </button>
          </p>
        </>
      )}
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </Card>
  )
}
