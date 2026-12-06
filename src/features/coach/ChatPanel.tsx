import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { COACH_LIMITS, markRead, sendMessage } from '../../lib/coach'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { useMessages, useReadAt } from './data'

const dayFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const timeFmt = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' })

/**
 * Conversación del cliente con su entrenador. Se ve igual desde los dos lados; `me` es quien la está viendo.
 * Al abrirla (y al llegar mensajes nuevos) se marca como leída.
 */
export function ChatPanel({ clientId, trainerId, me, otherName, canWrite, closedNote }: { clientId: string; trainerId: string; me: string; otherName: string; canWrite: boolean; closedNote?: string }) {
  const messages = useMessages(clientId, trainerId)
  const readAt = useReadAt(me, clientId)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  // Del más antiguo al más nuevo, marcando dónde empieza cada día.
  const list = useMemo(
    () =>
      [...messages.data].reverse().map((m, i, all) => {
        const date = m.createdAt?.toDate() ?? new Date()
        const day = dayFmt.format(date)
        const prev = all[i - 1]
        return { m, date, day, showDay: !prev || dayFmt.format(prev.createdAt?.toDate() ?? new Date()) !== day }
      }),
    [messages.data],
  )
  const last = messages.data[0]

  // Marca como leído cuando hay un mensaje del otro más nuevo que la última lectura.
  const lastFromOther = messages.data.find((m) => m.from !== me)
  const lastOtherMs = lastFromOther?.createdAt?.toMillis() ?? 0
  useEffect(() => {
    if (readAt === undefined || !lastOtherMs) return
    if ((readAt?.readAt?.toMillis() ?? 0) >= lastOtherMs) return
    void markRead(db, me, clientId).catch(() => undefined)
  }, [readAt, lastOtherMs, me, clientId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [last?.id])

  async function send() {
    setBusy(true)
    setError(null)
    try {
      await sendMessage(db, { clientId, trainerId, from: me }, text)
      setText('')
    } catch (err) {
      setError(err instanceof Error && !('code' in err) ? err.message : errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      {messages.loading ? (
        <div className="py-10 text-accent">
          <Spinner label="Cargando mensajes…" />
        </div>
      ) : messages.error ? (
        <Notice tone="error">No se han podido cargar los mensajes. Revisa la conexión y vuelve a intentarlo.</Notice>
      ) : list.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Aún no hay mensajes. Escribe a {otherName} para empezar.</p>
      ) : (
        <ol className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto pr-1" aria-label="Mensajes">
          {messages.data.length >= COACH_LIMITS.history && <li className="text-center text-xs text-faint">Se muestran los últimos {COACH_LIMITS.history} mensajes.</li>}
          {list.map(({ m, date: d, day, showDay }) => {
            const mine = m.from === me
            return (
              <li key={m.id} className="flex flex-col gap-2">
                {showDay && <p className="mt-2 text-center text-[11px] font-semibold uppercase tracking-wide text-faint first-letter:uppercase">{day}</p>}
                <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${mine ? 'rounded-br-md bg-accent text-white' : 'rounded-bl-md bg-raised text-fg'}`}>
                    <span className="sr-only">{mine ? 'Tú' : otherName}: </span>
                    <p className="whitespace-pre-wrap break-words">{m.text}</p>
                    <p className={`mt-1 text-right text-[10px] ${mine ? 'text-white/70' : 'text-faint'}`}>{timeFmt.format(d)}</p>
                  </div>
                </div>
              </li>
            )
          })}
          <div ref={endRef} />
        </ol>
      )}

      {canWrite ? (
        <form
          className="flex flex-col gap-2 border-t border-line pt-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy && text.trim()) void send()
          }}
        >
          <label className="sr-only" htmlFor="chat-text">
            Mensaje para {otherName}
          </label>
          <textarea
            id="chat-text"
            value={text}
            maxLength={COACH_LIMITS.message}
            rows={2}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                if (!busy && text.trim()) void send()
              }
            }}
            placeholder={`Escribe a ${otherName}…`}
            className="w-full resize-none rounded-xl border border-line bg-surface px-4 py-3 text-base text-fg placeholder:text-faint focus:border-accent focus:outline-none"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-faint">{text.length > COACH_LIMITS.message - 100 ? `${text.length}/${COACH_LIMITS.message}` : 'Intro para enviar, Mayús+Intro para otra línea'}</span>
            <Button type="submit" loading={busy} disabled={!text.trim()}>
              Enviar
            </Button>
          </div>
          {error && <Notice tone="error">{error}</Notice>}
        </form>
      ) : (
        closedNote && <p className="border-t border-line pt-4 text-sm text-faint">{closedNote}</p>
      )}
    </Card>
  )
}
