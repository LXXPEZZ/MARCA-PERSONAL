import { sessionSummary } from '../../lib/sessions'
import { WellnessSummary } from './Wellness'
import type { SessionDoc } from '../../lib/types'

const dateFmt = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const timeFmt = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' })
const num = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 })

/** Resumen de un entrenamiento terminado, con todas las series y observaciones del cliente. */
export function SessionCard({ session, defaultOpen = false }: { session: SessionDoc; defaultOpen?: boolean }) {
  const s = sessionSummary(session)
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
          </p>
        </div>
        {noteCount > 0 && (
          <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-fg">
            {noteCount} {noteCount === 1 ? 'observación' : 'observaciones'}
          </span>
        )}
      </summary>
      <div className="flex flex-col gap-4 border-t border-line p-4">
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
              {i + 1}. {e.name}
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
                  <th className="font-medium">Reps</th>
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
      </div>
    </details>
  )
}
