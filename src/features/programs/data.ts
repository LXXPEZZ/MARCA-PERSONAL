import { collection, doc, onSnapshot, query, where, type QueryConstraint } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../../lib/firebase'
import type { ProgramChangeDoc, ProgramDoc } from '../../lib/programs'
import type { WithId } from '../../lib/types'

type Loadable<T> = { data: T; loading: boolean; error: boolean }

function byUpdated(a: WithId<ProgramDoc>, b: WithId<ProgramDoc>) {
  return (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0)
}

function useProgramQuery(filters: QueryConstraint[], key: string): Loadable<WithId<ProgramDoc>[]> {
  const [state, setState] = useState<Loadable<WithId<ProgramDoc>[]>>({ data: [], loading: true, error: false })
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'programs'), ...filters),
        (snap) => {
          const data = snap.docs.map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as ProgramDoc) })).sort(byUpdated)
          setState({ data, loading: false, error: false })
        },
        () => setState((s) => ({ ...s, loading: false, error: true })),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  )
  return state
}

/** Todas las rutinas y plantillas del entrenador. */
export function usePrograms(trainerId: string) {
  return useProgramQuery([where('trainerId', '==', trainerId)], `t:${trainerId}`)
}

/** Rutinas de un cliente, vistas por su entrenador. */
export function useClientPrograms(trainerId: string, clientId: string) {
  return useProgramQuery([where('trainerId', '==', trainerId), where('clientId', '==', clientId)], `tc:${trainerId}:${clientId}`)
}

/** Rutinas activas del propio cliente (las reglas solo le dejan ver estas). */
export function useMyPrograms(clientId: string) {
  return useProgramQuery([where('clientId', '==', clientId), where('status', '==', 'active')], `c:${clientId}`)
}

export function useProgram(id: string): Loadable<WithId<ProgramDoc> | null> {
  const [state, setState] = useState<Loadable<WithId<ProgramDoc> | null>>({ data: null, loading: true, error: false })
  useEffect(() => {
    if (!id) {
      setState({ data: null, loading: false, error: false })
      return
    }
    return onSnapshot(
      doc(db, 'programs', id),
      (snap) =>
        setState({
          data: snap.exists() ? { id: snap.id, ...(snap.data({ serverTimestamps: 'estimate' }) as ProgramDoc) } : null,
          loading: false,
          error: false,
        }),
      () => setState({ data: null, loading: false, error: true }),
    )
  }, [id])
  return state
}

/** Historial de cambios de una rutina, del más reciente al más antiguo. */
export function useProgramChanges(trainerId: string, programId: string, enabled: boolean): Loadable<WithId<ProgramChangeDoc>[]> {
  const [state, setState] = useState<Loadable<WithId<ProgramChangeDoc>[]>>({ data: [], loading: true, error: false })
  useEffect(() => {
    if (!enabled || !programId) return
    return onSnapshot(
      query(collection(db, 'programChanges'), where('trainerId', '==', trainerId), where('programId', '==', programId)),
      (snap) => {
        const data = snap.docs
          .map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as ProgramChangeDoc) }))
          .sort((a, b) => (b.at?.toMillis() ?? 0) - (a.at?.toMillis() ?? 0))
        setState({ data, loading: false, error: false })
      },
      () => setState((s) => ({ ...s, loading: false, error: true })),
    )
  }, [trainerId, programId, enabled])
  return state
}
