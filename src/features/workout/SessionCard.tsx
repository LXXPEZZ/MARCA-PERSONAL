import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Notice } from '../../components/ui/Notice'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { canCorrectSession, correctSession, deleteSession, sessionSummary } from '../../lib/sessions'
import { WellnessSummary } from './Wellness'
import { sessionCompliance } from '../../lib/compliance'
import type { SessionDoc, SessionExercise, WithId } from '../../lib/types'
import { useAuth } from '../auth/AuthProvider'
import { SESSION_RPE_LABELS } from './SessionRpe'

const dateFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const timeFmt = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' })
const num = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 })

/** Resumen de un entrenamiento terminado, con todas las series y observaciones del cliente. */
export function SessionCard({ session, defaultOpen = false }: { session: WithId<SessionDoc>; defaultOpen?: boolean }) {
  const auth = useAuth()
  const uid = 'user' in auth && auth.user ? auth.user.uid : ''
  const canFix = Boolean(uid) && canCorrectSession(session, uid, auth.status === 'trainer')
  const [editing, setEditing] = useState(false)
  const s = sessionSummary(session)
  const plan = sessionCompliance(session)
  const start = session.startedAt?.toDate()
  const end = session.finishedAt?.toDate()
  const minutes = start && end ? Math.max(1, Math.round((end.getTime() - start.getTime()) / 60000)) : null
  const noteCount =
    (session.notes ? 1 : 0) + session.exercises.reduce((n, e) => n + (e.notes ? 1 : 0) + e.sets.filter((x) => x.notes).length, 0)

  return (
    <details open={defaultOpen} className="group rounded-[var(--radius-card)] border border-line bg-card">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="font-semibold first-letter:uppercase">{start ? dateFmt.format(start) : 'Sin fecha'}</p>
          {session.title && <p className="text-sm text-fg/90">{session.title}</p>}
          <p className="mt-0.5 text-sm text-muted">
            {s.doneSets}/{s.totalSets} series
            {s.volume > 0 && ` · ${s.volume.toLocaleString('es-ES')} kg`}
            {minutes && ` · ${minutes} min`}
            {start && ` · ${timeFmt.format(start)}`}
            {session.sessionRpe ? ` · esfuerzo ${session.sessionRpe}/10` : ''}
          </p>
          {session.editedAt && <p className="text-xs text-faint">Corregido después de terminar</p>}
        </div>
        {noteCount > 0 && (
          <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-fg">
            {noteCount} {noteCount === 1 ? 'observación' : 'observaciones'}
          </span>
        )}
      </summary>
      {editing ? (
        <SessionEditor session={session} onClose={() => setEditing(false)} />
      ) : (
      <div className="flex flex-col gap-4 border-t border-line p-4">
        {plan.deviations.length > 0 && (
          <div className="flex flex-col gap-1 rounded-xl border border-warning/40 px-3 py-2 text-sm">
            <p className="font-semibold text-warning">Diferencias con el plan</p>
            <ul className="list-disc pl-5 text-muted">
              {plan.deviations.map((d, i) => (
                <li key={i}>{d.text}</li>
              ))}
            </ul>
          </div>
        )}
        {session.notes && (
          <p className="whitespace-pre-line rounded-xl bg-accent-soft px-3 py-2 text-sm">
            <span className="font-semibold">General: </span>
            {session.notes}
          </p>
        )}
        <WellnessSummary value={session.wellness} />
        {session.exercises.map((e, i) => {
          const rir = Boolean(e.planned.rir) || e.sets.some((x) => x.rir != null)
          return (
          <div key={i} className="flex flex-col gap-2">
            <p className="font-medium">
              {/^[A-Z]\d{0,2}\.\s/.test(e.name) ? e.name : `${i + 1}. ${e.name}`}
              {(e.planned.sets || e.planned.reps) && (
                <span className="ml-2 text-xs font-normal text-faint">
                  plan: {[e.planned.sets, e.planned.reps].filter(Boolean).join(' × ')}
                  {e.planned.rir && ` · RIR ${e.planned.rir}`}
                </span>
              )}
            </p>
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="text-left text-xs text-faint">
                  <th className="w-8 font-medium">#</th>
                  <th className="font-medium">Kg</th>
                  <th className="font-medium">{e.planned.unit === 's' ? 'Seg.' : e.planned.unit === 'm' ? 'Metros' : 'Reps'}</th>
                  <th className="font-medium">{rir ? 'RIR' : 'RPE'}</th>
                  <th className="font-medium">Observación</th>
                </tr>
              </thead>
              <tbody>
                {e.sets.map((set, j) => (
                  <tr key={j} className={set.done ? '' : 'text-faint line-through decoration-faint/50'}>
                    <td className="py-0.5">{j + 1}</td>
                    <td>{set.weightKg != null ? num(set.weightKg) : '—'}</td>
                    <td>{set.reps ?? '—'}</td>
                    <td>{rir ? (set.rir != null ? set.rir : '—') : set.rpe != null ? num(set.rpe) : '—'}</td>
                    <td className="text-muted no-underline">{set.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {e.notes && <p className="whitespace-pre-line rounded-xl bg-surface px-3 py-2 text-sm text-muted">{e.notes}</p>}
          </div>
          )
        })}
        <p className="text-xs text-faint">Las series tachadas no se marcaron como hechas.</p>
        {canFix && (
          <Button variant="secondary" onClick={() => setEditing(true)} className="self-start">
            Corregir o borrar
          </Button>
        )}
      </div>
      )}
    </details>
  )
}

const cell =
  'h-10 w-full min-w-0 rounded-lg border border-line bg-surface px-2 text-center text-base tabular-nums text-fg focus:border-accent focus:outline-none'

function parseNum(text: string, max: number): number | null {
  const t = text.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n * 100) / 100, max) : null
}

/** Corregir un entrenamiento terminado: pesos, repeticiones, series hechas y esfuerzo; o borrarlo entero. */
function SessionEditor({ session, onClose }: { session: WithId<SessionDoc>; onClose: () => void }) {
  const [exercises, setExercises] = useState<SessionExercise[]>(() => structuredClone(session.exercises))
  const [rpe, setRpe] = useState<number | null>(session.sessionRpe ?? null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function setField(ei: number, si: number, patch: Partial<SessionExercise['sets'][number]>) {
    setExercises((list) => list.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.map((x, j) => (j === si ? { ...x, ...patch } : x)) })))
  }

  async function onSave() {
    setBusy(true)
    setError(null)
    try {
      await correctSession(db, session.id, { exercises, notes: session.notes, wellness: session.wellness ?? null, sessionRpe: rpe })
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  async function onDelete() {
    setBusy(true)
    setError(null)
    try {
      await deleteSession(db, session.id)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 border-t border-line p-4">
      <Notice>Corrige lo que esté mal escrito. Los récords y las gráficas se recalculan solos.</Notice>
      {exercises.map((e, ei) => (
        <div key={ei} className="flex flex-col gap-2">
          <p className="font-medium">
            {ei + 1}. {e.name}
          </p>
          <div className="grid grid-cols-[1.5rem_1fr_1fr_3.5rem] gap-2 text-center text-[11px] font-medium uppercase tracking-wide text-faint">
            <span>#</span>
            <span>Kg</span>
            <span>{e.planned.unit === 's' ? 'Seg.' : e.planned.unit === 'm' ? 'Metros' : 'Reps'}</span>
            <span>Hecha</span>
          </div>
          {e.sets.map((x, si) => (
            <div key={si} className="grid grid-cols-[1.5rem_1fr_1fr_3.5rem] items-center gap-2">
              <span className="text-center text-sm text-faint">{si + 1}</span>
              <input
                inputMode="decimal"
                aria-label={`${e.name}, peso serie ${si + 1}`}
                defaultValue={x.weightKg == null ? '' : String(x.weightKg).replace('.', ',')}
                onChange={(ev) => setField(ei, si, { weightKg: parseNum(ev.target.value, 1000) })}
                className={cell}
              />
              <input
                inputMode="numeric"
                aria-label={`${e.name}, repeticiones serie ${si + 1}`}
                defaultValue={x.reps ?? ''}
                onChange={(ev) => {
                  const v = parseNum(ev.target.value, e.planned.unit ? 100000 : 500)
                  setField(ei, si, { reps: v == null ? null : Math.round(v) })
                }}
                className={cell}
              />
              <input
                type="checkbox"
                aria-label={`${e.name}, serie ${si + 1} hecha`}
                checked={x.done}
                onChange={(ev) => setField(ei, si, { done: ev.target.checked })}
                className="mx-auto h-5 w-5 accent-[var(--color-accent)]"
              />
            </div>
          ))}
        </div>
      ))}
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-muted">Esfuerzo de la sesión (1-10)</span>
        <select value={rpe ?? ''} onChange={(ev) => setRpe(ev.target.value ? Number(ev.target.value) : null)} className={`${cell} text-left`}>
          <option value="">Sin indicar</option>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n} · {SESSION_RPE_LABELS[n]}
            </option>
          ))}
        </select>
      </label>
      {error && <Notice tone="error">{error}</Notice>}
      {confirmDelete ? (
        <div className="flex flex-col gap-2 rounded-xl border border-danger/40 p-3">
          <p className="text-sm">Se borrará este entrenamiento del historial, con sus series y observaciones. No se puede deshacer.</p>
          <div className="flex gap-2">
            <Button variant="danger" onClick={onDelete} loading={busy}>
              Sí, borrar
            </Button>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button onClick={onSave} loading={busy}>
            Guardar corrección
          </Button>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button variant="ghost" onClick={() => setConfirmDelete(true)} disabled={busy} className="ml-auto text-danger">
            Borrar entreno
          </Button>
        </div>
      )}
    </div>
  )
}
