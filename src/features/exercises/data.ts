import { collection, onSnapshot, query, where, type QueryConstraint } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../../lib/firebase'
import type { ClientExerciseDoc, WithId } from '../../lib/types'

type Loadable<T> = { data: T; loading: boolean; error: boolean }

/**
 * Ejercicios de un cliente, en vivo y en orden.
 * El entrenador debe pasar su uid: las reglas solo le dejan listar los ejercicios que él creó.
 */
export function useClientExercises(clientId: string, trainerId?: string): Loadable<WithId<ClientExerciseDoc>[]> {
  const [state, setState] = useState<Loadable<WithId<ClientExerciseDoc>[]>>({ data: [], loading: true, error: false })
  useEffect(() => {
    const filters: QueryConstraint[] = [where('clientId', '==', clientId)]
    if (trainerId) filters.push(where('trainerId', '==', trainerId))
    return onSnapshot(
      query(collection(db, 'clientExercises'), ...filters),
      (snap) => {
        const data = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as ClientExerciseDoc) }))
          .sort((a, b) => a.order - b.order)
        setState({ data, loading: false, error: false })
      },
      () => setState((s) => ({ ...s, loading: false, error: true })),
    )
  }, [clientId, trainerId])
  return state
}

/** "4 × 8-10 · descanso 90 s" a partir de lo que haya escrito el entrenador. */
export function prescription(e: Pick<ClientExerciseDoc, 'sets' | 'reps' | 'rest'>): string {
  const main = e.sets && e.reps ? `${e.sets} × ${e.reps}` : e.sets ? `${e.sets} series` : e.reps ? `${e.reps} reps` : ''
  const rest = e.rest ? `descanso ${e.rest}` : ''
  return [main, rest].filter(Boolean).join(' · ')
}
