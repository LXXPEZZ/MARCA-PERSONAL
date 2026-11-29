import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../../lib/firebase'
import type { LibraryExerciseDoc } from '../../lib/library'
import type { WithId } from '../../lib/types'

type Loadable<T> = { data: T; loading: boolean; error: boolean }

/** Biblioteca del entrenador, ordenada por nombre. Una sola consulta que se mantiene en vivo y en la caché del móvil. */
export function useLibrary(trainerId: string): Loadable<WithId<LibraryExerciseDoc>[]> {
  const [state, setState] = useState<Loadable<WithId<LibraryExerciseDoc>[]>>({ data: [], loading: true, error: false })
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'exerciseLibrary'), where('trainerId', '==', trainerId)),
        (snap) => {
          const data = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as LibraryExerciseDoc) }))
            .sort((a, b) => a.name.localeCompare(b.name, 'es'))
          setState({ data, loading: false, error: false })
        },
        () => setState((s) => ({ ...s, loading: false, error: true })),
      ),
    [trainerId],
  )
  return state
}
