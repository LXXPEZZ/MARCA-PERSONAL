import { FirebaseError } from 'firebase/app'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Icon } from '../../../components/ui/Icon'
import { Notice } from '../../../components/ui/Notice'
import { Spinner } from '../../../components/ui/Spinner'
import { aiConfigured, aiErrorMessage, generateJson } from '../../../lib/ai'
import { errorMessage } from '../../../lib/errors'
import { db } from '../../../lib/firebase'
import {
  CHAT_LIMITS,
  applyProposal,
  buildChatPrompt,
  chatFromAi,
  chatSchema,
  clearChat,
  newMessage,
  restrictedMentions,
  saveChat,
  type AiChatResponse,
  type ChatMessage,
  type ChatProposal,
  type NutritionChatDoc,
} from '../../../lib/nutrition/aiChat'
import { AI_DAILY_LIMITS, hasAiConsent, mealNamesFor, takeAiUsage, usageLeft, type AiUsageDoc } from '../../../lib/nutrition/aiPlan'
import type { DietRules } from '../../../lib/nutrition/diet'
import { foodById } from '../../../lib/nutrition/foods'
import { WEEKDAYS } from '../../../lib/nutrition/options'
import { mealMacros, savePlan, type NutritionPlanDoc } from '../../../lib/nutrition/plan'
import { EMPTY_WEEK, hasHealthConsent, type NutritionOwner } from '../../../lib/nutrition/profile'
import { isoDate, weekdayIndex } from '../../../lib/nutrition/targets'
import { useDocLive, useNutritionData, useNutritionOwner } from '../data'
import { AiConsentBox } from '../plan/AiPlanCard'
import { dietRulesFor, fmt, targetsFor } from '../plan/model'

const SUGGESTIONS = [
  '¿Qué como antes de entrenar?',
  '¿Y después de un entreno intenso?',
  'Cámbiame la cena de hoy por algo con pescado',
  'Ideas de tentempié con proteína',
  '¿Cuánta agua bebo en un día de competición?',
]

/** Nutri AI: chat de nutrición deportiva con el contexto autorizado de la persona. */
export function ChatPage() {
  const owner = useNutritionOwner()
  if (!owner) return null
  return <ChatContent owner={owner} />
}

function ChatContent({ owner }: { owner: NutritionOwner }) {
  const data = useNutritionData(owner.uid)
  const enabled = hasAiConsent(data.consent)
  const chat = useDocLive<NutritionChatDoc>('nutritionChats', owner.uid, enabled)
  const usage = useDocLive<AiUsageDoc>('aiUsage', owner.uid, enabled)
  const rules = useMemo(() => dietRulesFor(data.profile, data.health), [data.profile, data.health])
  const [input, setInput] = useState('')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)
  const messages = useMemo(() => chat.data?.messages ?? [], [chat.data])

  useEffect(() => {
    bottom.current?.scrollIntoView?.({ block: 'end', behavior: 'smooth' })
  }, [messages.length, pending])

  if (data.loading || (enabled && chat.loading))
    return (
      <div className="grid place-items-center py-16">
        <Spinner />
      </div>
    )
  if (data.error || chat.error) return <Notice tone="error">No se ha podido cargar Nutri AI. Comprueba tu conexión y vuelve a intentarlo.</Notice>
  if (!hasHealthConsent(data.consent) || !data.consent || !data.profile || data.profile.completedAt == null)
    return (
      <Card className="flex flex-col items-start gap-4 sm:p-7">
        <Intro />
        <p className="text-muted">Para que Nutri AI te conozca, primero completa tu perfil nutricional. Son unos 5 minutos.</p>
        <Link to="../perfil" className="inline-flex h-11 items-center rounded-xl bg-accent-strong px-4 font-display text-sm font-bold text-on-accent hover:bg-accent">
          Ir a mi perfil
        </Link>
      </Card>
    )
  if (!aiConfigured())
    return (
      <Card className="flex flex-col items-start gap-4">
        <Intro />
        <p className="text-sm text-muted">Nutri AI no está disponible en esta versión de la app.</p>
      </Card>
    )
  if (!enabled)
    return (
      <Card className="flex flex-col items-start gap-4">
        <Intro />
        <AiConsentBox uid={owner.uid} consent={data.consent} />
      </Card>
    )

  const profile = data.profile
  const today = new Date()
  const todayIso = isoDate(today)
  const left = usageLeft(usage.data, 'chats', todayIso)
  const busy = pending !== ''
  const plan = data.plan

  async function send(raw: string) {
    const question = raw.trim().slice(0, CHAT_LIMITS.input)
    if (!question || busy) return
    setError('')
    setPending(question)
    setInput('')
    try {
      if (!(await takeAiUsage(db, owner.uid, 'chats', todayIso))) {
        setError(`Ya has enviado ${AI_DAILY_LIMITS.chats} mensajes hoy. Mañana podrás seguir.`)
        setInput(question)
        return
      }
      const week = data.calendar?.week?.length === 7 ? data.calendar.week : EMPTY_WEEK
      const targets = targetsFor(owner, profile, data.measurements)
      const { prompt, allowed } = buildChatPrompt({
        profile,
        week,
        targets: targets.ok ? targets.byType : null,
        mealNames: mealNamesFor(profile, plan?.week ?? null),
        rules,
        plan: plan?.week ?? null,
        today: weekdayIndex(today),
        competitionNote: competitionNote(data.calendar?.competitions ?? [], today),
        history: messages,
        question,
      })
      const res = await generateJson<AiChatResponse>(prompt, chatSchema, 2000)
      const { text, proposal } = chatFromAi(res, plan?.week ?? null, new Set(allowed.map((f) => f.id)))
      await saveChat(db, owner.uid, [...messages, newMessage('user', question), newMessage('ai', text, proposal)])
    } catch (err) {
      setError(aiErrorMessage(err))
      setInput(question)
    } finally {
      setPending('')
    }
  }

  async function apply(msg: ChatMessage) {
    if (!msg.proposal) return
    if (!plan) throw new Error('Ya no tienes un plan semanal. Créalo en el apartado Plan.')
    const next = applyProposal(plan.week, msg.proposal)
    if (!next) throw new Error('Tu plan ha cambiado y esa comida ya no existe.')
    await savePlan(db, owner.uid, next, plan.source, plan, rules)
    await saveChat(db, owner.uid, messages.map((m) => (m.id === msg.id ? { ...m, applied: true } : m)))
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold">Nutri AI</h2>
          <p className="text-sm text-muted">Pregunta lo que quieras de tu alimentación deportiva. Conoce tus objetivos y tu plan.</p>
        </div>
        {messages.length > 0 &&
          (confirmClear ? (
            <div className="flex items-center gap-2">
              <span className="text-sm">¿Borrar la conversación?</span>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setConfirmClear(false)
                  clearChat(db, owner.uid).catch((err) => setError(errorMessage(err)))
                }}
              >
                Borrar
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
                Cancelar
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)}>
              <Icon name="trash" size={16} /> Borrar conversación
            </Button>
          ))}
      </div>

      {data.health?.clinical && (
        <Notice>Indicaste una patología o un tratamiento relacionado con la alimentación: consulta cualquier cambio con tu profesional sanitario.</Notice>
      )}

      <Card className="flex flex-col gap-4 !p-3 sm:!p-5" aria-live="polite">
        {messages.length === 0 && !busy && (
          <div className="flex flex-col items-start gap-3 p-1">
            <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent">
              <Icon name="chat" size={20} />
            </span>
            <p className="text-sm text-muted">
              Hola. Puedo ayudarte con qué comer antes y después de entrenar, hidratación, ideas de platos o cambiar una comida de tu plan. Prueba
              con:
            </p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-line px-3 py-1.5 text-left text-sm hover:border-accent hover:text-accent">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) =>
          m.role === 'user' ? (
            <UserBubble key={m.id} text={m.text} />
          ) : (
            <AiBubble key={m.id} msg={m} rules={rules} plan={plan} onApply={() => apply(m)} />
          ),
        )}
        {busy && (
          <>
            <UserBubble text={pending} />
            <div className="flex items-center gap-2 px-1 text-sm text-muted">
              <Spinner /> Nutri AI está pensando…
            </div>
          </>
        )}
        <div ref={bottom} />
      </Card>

      {error && <Notice tone="error">{error}</Notice>}

      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void send(input)
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="sr-only">Tu mensaje para Nutri AI</span>
          <textarea
            value={input}
            maxLength={CHAT_LIMITS.input}
            rows={2}
            disabled={busy || left === 0}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void send(input)
              }
            }}
            placeholder={left === 0 ? 'Has llegado al límite de hoy.' : 'Escribe tu pregunta…'}
            className="w-full resize-none rounded-xl border border-line bg-surface px-3 py-2.5 text-base placeholder:text-faint focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-faint">
            Te quedan {left} de {AI_DAILY_LIMITS.chats} mensajes hoy. No escribas datos de salud.
          </p>
          <Button type="submit" disabled={!input.trim() || busy || left === 0} loading={busy}>
            Enviar
          </Button>
        </div>
        <p className="text-xs text-faint">Orientación de nutrición deportiva: no diagnostica ni sustituye a un dietista-nutricionista o a tu médico.</p>
      </form>
    </div>
  )
}

function Intro() {
  return (
    <>
      <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent">
        <Icon name="chat" size={22} />
      </span>
      <div>
        <h2 className="text-2xl font-bold">Nutri AI</h2>
        <p className="mt-1 text-muted">Tu asistente de nutrición deportiva: resuelve dudas y te propone cambios en tu plan, que tú decides si aplicar.</p>
      </div>
    </>
  )
}

/** Competición en los próximos 7 días (sin su nombre). */
function competitionNote(competitions: { date: string }[], today: Date): string {
  const from = isoDate(today)
  const limit = new Date(today)
  limit.setDate(limit.getDate() + 7)
  const next = competitions
    .map((c) => c.date)
    .filter((d) => d >= from && d <= isoDate(limit))
    .sort()[0]
  if (!next) return ''
  if (next === from) return 'Hoy compite.'
  const [y, mo, d] = next.split('-').map(Number)
  const date = new Date(y, mo - 1, d)
  const days = Math.round((date.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86400000)
  return `Compite dentro de ${days} ${days === 1 ? 'día' : 'días'} (${WEEKDAYS[weekdayIndex(date)].toLowerCase()}).`
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent-soft px-4 py-2.5 text-sm">
      <span className="sr-only">Tú: </span>
      {text}
    </div>
  )
}

function AiBubble({ msg, rules, plan, onApply }: { msg: ChatMessage; rules: DietRules; plan: NutritionPlanDoc | null; onApply: () => Promise<void> }) {
  const mentions = useMemo(() => restrictedMentions(msg.text, rules), [msg.text, rules])
  return (
    <div className="flex max-w-[92%] flex-col gap-2">
      <div className="whitespace-pre-wrap rounded-2xl rounded-bl-md border border-line bg-raised px-4 py-2.5 text-sm">
        <span className="sr-only">Nutri AI: </span>
        {msg.text}
      </div>
      {mentions.length > 0 && (
        <p className="px-1 text-xs text-accent">
          Ojo: menciona {mentions.map((m) => `«${m}»`).join(', ')}, que puede no encajar con tus alergias o restricciones. Compruébalo antes de tomarlo.
        </p>
      )}
      {msg.proposal && <ProposalCard proposal={msg.proposal} applied={msg.applied} plan={plan} onApply={onApply} />}
    </div>
  )
}

function ProposalCard({ proposal, applied, plan, onApply }: { proposal: ChatProposal; applied: boolean; plan: NutritionPlanDoc | null; onApply: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const current = plan?.week[proposal.day]?.meals[proposal.meal]
  const next = mealMacros({ name: proposal.mealName, items: proposal.items, notes: proposal.notes })
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-accent/40 p-3 text-sm">
      <p className="font-semibold">
        Propuesta: {proposal.mealName} del {WEEKDAYS[proposal.day].toLowerCase()}
      </p>
      <ul className="flex flex-col gap-0.5">
        {proposal.items.map((it) => (
          <li key={it.food} className="flex justify-between gap-3">
            <span>{foodById(it.food)?.name ?? it.food}</span>
            <span className="shrink-0 font-semibold">{it.grams} g</span>
          </li>
        ))}
      </ul>
      {proposal.notes && <p className="text-muted">{proposal.notes}</p>}
      <p className="text-xs text-faint">
        {fmt(next.kcal)} kcal · P {fmt(next.protein)} g · H {fmt(next.carbs)} g · G {fmt(next.fat)} g
        {current && current.items.length > 0 && ` (ahora: ${fmt(mealMacros(current).kcal)} kcal)`}
      </p>
      {applied ? (
        <p className="flex items-center gap-1 font-medium text-success">
          <Icon name="check" size={16} /> Aplicado a tu plan
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            loading={busy}
            onClick={async () => {
              setBusy(true)
              setFailure('')
              try {
                await onApply()
              } catch (err) {
                // Los errores propios (comida que ya no existe, alimento no permitido) traen su mensaje; los de Firebase se traducen.
                setFailure(err instanceof FirebaseError || !(err instanceof Error) ? errorMessage(err) : err.message)
              } finally {
                setBusy(false)
              }
            }}
          >
            Aplicar al plan
          </Button>
          <span className="text-xs text-faint">Sustituye esa comida. Podrás cambiarla después en el Plan.</span>
        </div>
      )}
      {failure && <p className="text-danger">{failure}</p>}
    </div>
  )
}
