import { collection, onSnapshot, query, where, type QueryConstraint } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../../lib/firebase'
import type { GoalDoc, WithId } from '../../lib/types'

type Loadable<T> = { data: T; loading: boolean; error: boolean }

/**
 * Objetivos de una persona, en vivo.
 * Un entrenador que mira a un cliente pasa su uid como trainerId (lo exigen las reglas).
 */
export function useGoals(athleteId: string, trainerId?: string): Loadable<WithId<GoalDoc>[]> {
  const [state, setState] = useState<Loadable<WithId<GoalDoc>[]> & { key: string }>({ key: '', data: [], loading: true, error: false })
  const key = `${athleteId}|${trainerId ?? ''}`
  useEffect(() => {
    const filters: QueryConstraint[] = [where('athleteId', '==', athleteId)]
    if (trainerId) filters.push(where('trainerId', '==', trainerId))
    return onSnapshot(
      query(collection(db, 'goals'), ...filters),
      (snap) =>
        setState({
          key,
          data: snap.docs.map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as GoalDoc) })),
          loading: false,
          error: false,
        }),
      () => setState({ key, data: [], loading: false, error: true }),
    )
  }, [athleteId, trainerId, key])
  return state.key === key ? state : { data: [], loading: true, error: false }
}
