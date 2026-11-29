import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../../lib/firebase'
import type { ExerciseDoc, WithId } from '../../lib/types'

type Loadable<T> = { data: T; loading: boolean; error: boolean }

/** Biblioteca de ejercicios del entrenador (incluye archivados), en vivo y ordenada por nombre. */
export function useExercises(trainerId: string): Loadable<WithId<ExerciseDoc>[]> {
  const [state, setState] = useState<Loadable<WithId<ExerciseDoc>[]>>({ data: [], loading: true, error: false })
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'exercises'), where('trainerId', '==', trainerId)),
        (snap) => {
          const data = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as ExerciseDoc) }))
            .sort((a, b) => a.name.localeCompare(b.name, 'es'))
          setState({ data, loading: false, error: false })
        },
        () => setState((s) => ({ ...s, loading: false, error: true })),
      ),
    [trainerId],
  )
  return state
}
