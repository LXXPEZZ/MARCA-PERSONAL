import { Timestamp, collection, doc, onSnapshot, query, where, type QueryConstraint } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../../lib/firebase'
import type { SessionDoc, WithId } from '../../lib/types'

type Loadable<T> = { data: T; loading: boolean; error: boolean }

/** Una sesión en vivo. `pending` indica que hay cambios guardados en el móvil que aún no han llegado al servidor. */
export function useSession(id: string): Loadable<WithId<SessionDoc> | null> & { pending: boolean } {
  const [state, setState] = useState<Loadable<WithId<SessionDoc> | null> & { pending: boolean }>({
    data: null,
    loading: true,
    error: false,
    pending: false,
  })
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'sessions', id),
        { includeMetadataChanges: true },
        (snap) =>
          setState({
            data: snap.exists() ? { id: snap.id, ...(snap.data({ serverTimestamps: 'estimate' }) as SessionDoc) } : null,
            loading: false,
            error: false,
            pending: snap.metadata.hasPendingWrites,
          }),
        () => setState({ data: null, loading: false, error: true, pending: false }),
      ),
    [id],
  )
  return state
}

/** Sesiones de un cliente, de la más reciente a la más antigua. El entrenador pasa su uid (lo exigen las reglas). */
export function useSessions(clientId: string, trainerId?: string): Loadable<WithId<SessionDoc>[]> {
  const [state, setState] = useState<Loadable<WithId<SessionDoc>[]>>({ data: [], loading: true, error: false })
  useEffect(() => {
    // Sin persona (p. ej. el entrenador para sí mismo, que no registra entrenos): no se consulta nada.
    if (!clientId) {
      setState({ data: [], loading: false, error: false })
      return
    }
    const filters: QueryConstraint[] = [where('clientId', '==', clientId)]
    if (trainerId) filters.push(where('trainerId', '==', trainerId))
    return onSnapshot(
      query(collection(db, 'sessions'), ...filters),
      (snap) => {
        const data = snap.docs
          .map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as SessionDoc) }))
          .sort((a, b) => (b.startedAt?.toMillis() ?? 0) - (a.startedAt?.toMillis() ?? 0))
        setState({ data, loading: false, error: false })
      },
      () => setState((s) => ({ ...s, loading: false, error: true })),
    )
  }, [clientId, trainerId])
  return state
}

/**
 * Sesiones de todos los clientes del entrenador desde hace `days` días (para el panel).
 * Necesita el índice compuesto sessions(trainerId, startedAt) de firestore.indexes.json.
 */
export function useRecentTrainerSessions(trainerId: string, days: number): Loadable<WithId<SessionDoc>[]> {
  const [state, setState] = useState<Loadable<WithId<SessionDoc>[]>>({ data: [], loading: true, error: false })
  // Se redondea al día para no rehacer la consulta en cada render.
  const today = new Date()
  const since = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days).getTime()
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'sessions'), where('trainerId', '==', trainerId), where('startedAt', '>=', Timestamp.fromMillis(since))),
        (snap) => {
          const data = snap.docs.map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as SessionDoc) }))
          setState({ data, loading: false, error: false })
        },
        () => setState((s) => ({ ...s, loading: false, error: true })),
      ),
    [trainerId, since],
  )
  return state
}
