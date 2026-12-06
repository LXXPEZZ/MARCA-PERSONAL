import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { CHECKIN_SCORES, COACH_LIMITS, EMPTY_SCORES, checkinScore, replyCheckin, saveCheckin, weekStart, type CheckinDoc, type ScoreKey, type Scores } from '../../lib/coach'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import type { WithId } from '../../lib/types'
import { fmtISO } from '../progress/ui'
import { useCheckins } from './data'

type Checkin = WithId<CheckinDoc>

const inputClass = 'w-full rounded-xl border border-line bg-surface px-4 text-base text-fg placeholder:text-faint focus:border-accent focus:outline-none'

/** Semana en texto: «semana del 30 de noviembre». */
const weekLabel = (week: string) => `Semana del ${fmtISO(week)}`

/**
 * CHECK-IN SEMANAL. El cliente rellena el de esta semana (y lo puede cambiar); el entrenador lo lee y responde.
 * `role` decide qué se puede hacer: las reglas lo vuelven a comprobar.
 */
export function CheckinPanel({ clientId, trainerId, role, otherName, canWrite }: { clientId: string; trainerId: string; role: 'client' | 'trainer'; otherName: string; canWrite: boolean }) {
  const checkins = useCheckins(clientId, trainerId)
  const week = weekStart()
  const current = checkins.data.find((c) => c.week === week)
  const past = checkins.data.filter((c) => c.week !== week)

  if (checkins.loading)
    return (
      <div className="py-10 text-accent">
        <Spinner label="Cargando check-ins…" />
      </div>
    )
  if (checkins.error) return <Notice tone="error">No se han podido cargar los check-ins. Revisa la conexión y vuelve a intentarlo.</Notice>

  return (
    <div className="flex flex-col gap-4">
      {role === 'client' ? (
        canWrite ? (
          <CheckinForm key={week} clientId={clientId} trainerId={trainerId} week={week} current={current} />
        ) : (
          current && <CheckinCard c={current} role={role} otherName={otherName} canWrite={false} />
        )
      ) : current ? (
        <CheckinCard c={current} role={role} otherName={otherName} canWrite={canWrite} />
      ) : (
        <Card className="text-sm text-muted">{otherName} aún no ha hecho el check-in de esta semana.</Card>
      )}
      {past.length > 0 && <h2 className="mt-2 text-sm font-semibold uppercase tracking-[0.12em] text-muted">Semanas anteriores</h2>}
      {past.map((c) => (
        <CheckinCard key={c.id} c={c} role={role} otherName={otherName} canWrite={canWrite} />
      ))}
      {role === 'client' && past.length === 0 && !current && (
        <p className="text-xs text-faint">Cada semana, cuéntale a {otherName} cómo te ha ido en un minuto. Te responderá aquí mismo.</p>
      )}
    </div>
  )
}

function ScoreRow({ k, value, onChange }: { k: ScoreKey; value: number; onChange: (v: number) => void }) {
  const q = CHECKIN_SCORES.find((x) => x.key === k)!
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">{q.label}</legend>
      <div className="flex items-center gap-2">
        <span className="w-16 shrink-0 text-[11px] text-faint">{q.low}</span>
        <div className="flex flex-1 justify-between gap-1" role="radiogroup" aria-label={q.label}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} de 5`}
              onClick={() => onChange(n)}
              className={`h-10 flex-1 rounded-xl border text-sm font-semibold tabular-nums transition-colors ${value === n ? 'border-accent bg-accent text-white' : 'border-line bg-surface text-muted hover:border-accent/60'}`}
            >
              {n}
            </button>
          ))}
        </div>
        <span className="w-16 shrink-0 text-right text-[11px] text-faint">{q.high}</span>
      </div>
    </fieldset>
  )
}

function CheckinForm({ clientId, trainerId, week, current }: { clientId: string; trainerId: string; week: string; current?: Checkin }) {
  const [scores, setScores] = useState<Scores>(current?.scores ?? EMPTY_SCORES)
  const [weight, setWeight] = useState(current?.weightKg != null ? String(current.weightKg).replace('.', ',') : '')
  const [comment, setComment] = useState(current?.comment ?? '')
  const [editing, setEditing] = useState(!current)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  if (current && !editing)
    return (
      <div className="flex flex-col gap-3">
        <CheckinCard c={current} role="client" otherName="" canWrite={false} title="Tu check-in de esta semana" />
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <Button variant="secondary" className="self-start" onClick={() => setEditing(true)}>
          Cambiar mi check-in
        </Button>
      </div>
    )

  async function save() {
    const w = weight.trim() ? Number(weight.replace(',', '.')) : null
    if (w != null && (!Number.isFinite(w) || w < 20 || w > 350)) {
      setMessage({ tone: 'error', text: 'Revisa el peso: escribe solo el número en kg, por ejemplo 72,5.' })
      return
    }
    setBusy(true)
    setMessage(null)
    try {
      await saveCheckin(db, { clientId, trainerId }, week, { scores, weightKg: w == null ? null : Math.round(w * 10) / 10, comment }, !!current)
      setEditing(false)
      setMessage({ tone: 'success', text: 'Check-in enviado. Tu entrenador ya puede verlo.' })
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-5">
      <div>
        <h2 className="font-display text-lg font-bold">Check-in de esta semana</h2>
        <p className="text-sm text-muted">{weekLabel(week)}. Valora del 1 al 5 cómo te ha ido.</p>
      </div>
      {CHECKIN_SCORES.map((q) => (
        <ScoreRow key={q.key} k={q.key} value={scores[q.key]} onChange={(v) => setScores({ ...scores, [q.key]: v })} />
      ))}
      <label className="flex flex-col gap-1.5 text-sm font-medium text-muted">
        Peso en ayunas (kg, opcional)
        <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="Ej.: 72,5" className={`${inputClass} h-12 max-w-[12rem]`} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-muted">
        ¿Cómo ha ido la semana? (opcional)
        <textarea
          value={comment}
          maxLength={COACH_LIMITS.comment}
          rows={4}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Qué ha ido bien, qué te ha costado, molestias, cambios de horario…"
          className={`${inputClass} resize-y py-3`}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button loading={busy} onClick={save}>
          {current ? 'Guardar cambios' : 'Enviar check-in'}
        </Button>
        {current && (
          <Button variant="ghost" disabled={busy} onClick={() => setEditing(false)}>
            Cancelar
          </Button>
        )}
      </div>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </Card>
  )
}

function scoreTone(v: number) {
  return v >= 4 ? 'text-success' : v <= 2.5 ? 'text-danger' : 'text-fg'
}

function CheckinCard({ c, role, otherName, canWrite, title }: { c: Checkin; role: 'client' | 'trainer'; otherName: string; canWrite: boolean; title?: string }) {
  const total = checkinScore(c.scores)
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold">{title ?? weekLabel(c.week)}</h3>
          {title && <p className="text-xs text-faint">{weekLabel(c.week)}</p>}
        </div>
        <span className="shrink-0 text-right">
          <span className={`block font-display text-2xl font-extrabold tabular-nums ${scoreTone(total)}`}>{String(total).replace('.', ',')}</span>
          <span className="block text-[11px] text-faint">de 5</span>
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
        {CHECKIN_SCORES.map((q) => (
          <div key={q.key} className="flex items-baseline justify-between gap-2 border-b border-line pb-1">
            <dt className="text-muted">{q.label}</dt>
            <dd className={`font-semibold tabular-nums ${scoreTone(q.inverse ? 6 - c.scores[q.key] : c.scores[q.key])}`}>{c.scores[q.key]}</dd>
          </div>
        ))}
        {c.weightKg != null && (
          <div className="flex items-baseline justify-between gap-2 border-b border-line pb-1">
            <dt className="text-muted">Peso</dt>
            <dd className="font-semibold tabular-nums">{String(c.weightKg).replace('.', ',')} kg</dd>
          </div>
        )}
      </dl>
      {c.comment && <p className="whitespace-pre-wrap rounded-xl bg-raised p-3 text-sm">{c.comment}</p>}
      {role === 'trainer' ? <ReplyBox c={c} otherName={otherName} canWrite={canWrite} /> : c.reply ? <Reply text={c.reply} who="Tu entrenador" /> : <p className="text-xs text-faint">Tu entrenador aún no ha respondido.</p>}
    </Card>
  )
}

function Reply({ text, who }: { text: string; who: string }) {
  return (
    <div className="rounded-xl border border-accent/40 bg-accent-soft p-3 text-sm">
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-accent">{who}</p>
      <p className="whitespace-pre-wrap">{text}</p>
    </div>
  )
}

function ReplyBox({ c, otherName, canWrite }: { c: Checkin; otherName: string; canWrite: boolean }) {
  const [text, setText] = useState(c.reply)
  const [editing, setEditing] = useState(!c.reply)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!canWrite) return c.reply ? <Reply text={c.reply} who="Tu respuesta" /> : null
  if (!editing)
    return (
      <div className="flex flex-col gap-2">
        <Reply text={c.reply} who="Tu respuesta" />
        <Button size="sm" variant="ghost" className="self-start" onClick={() => setEditing(true)}>
          Cambiar respuesta
        </Button>
      </div>
    )

  async function send() {
    setBusy(true)
    setError(null)
    try {
      await replyCheckin(db, c.id, text)
      setEditing(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-muted">
        Tu respuesta a {otherName}
        <textarea value={text} maxLength={COACH_LIMITS.reply} rows={3} onChange={(e) => setText(e.target.value)} placeholder="Ajustes para la semana que viene, ánimo, dudas…" className={`${inputClass} resize-y py-3`} />
      </label>
      <div className="flex gap-2">
        <Button size="sm" loading={busy} disabled={!text.trim()} onClick={send}>
          Responder
        </Button>
        {c.reply && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => (setText(c.reply), setEditing(false))}>
            Cancelar
          </Button>
        )}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  )
}
