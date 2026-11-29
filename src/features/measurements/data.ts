import { collection, onSnapshot, query, where, type QueryConstraint } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../../lib/firebase'
import type { BodyMeasurementDoc, WithId } from '../../lib/types'

type Loadable<T> = { data: T; loading: boolean; error: boolean }

/** Mediciones de un cliente, de la más reciente a la más antigua. El entrenador pasa su uid (lo exigen las reglas). */
export function useMeasurements(clientId: string, trainerId?: string): Loadable<WithId<BodyMeasurementDoc>[]> {
  const [state, setState] = useState<Loadable<WithId<BodyMeasurementDoc>[]>>({ data: [], loading: true, error: false })
  useEffect(() => {
    const filters: QueryConstraint[] = [where('clientId', '==', clientId)]
    if (trainerId) filters.push(where('trainerId', '==', trainerId))
    return onSnapshot(
      query(collection(db, 'bodyMeasurements'), ...filters),
      (snap) => {
        const data = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as BodyMeasurementDoc) }))
          .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
        setState({ data, loading: false, error: false })
      },
      () => setState((s) => ({ ...s, loading: false, error: true })),
    )
  }, [clientId, trainerId])
  return state
}
