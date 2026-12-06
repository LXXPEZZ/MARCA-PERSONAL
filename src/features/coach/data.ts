import { collection, doc, limit, onSnapshot, orderBy, query, where, type Query } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { COACH_LIMITS, readId, type CheckinDoc, type MessageDoc, type MessageReadDoc } from '../../lib/coach'
import { db } from '../../lib/firebase'
import type { WithId } from '../../lib/types'

type Loadable<T> = { data: T; loading: boolean; error: boolean }

/** Escucha una consulta en vivo. `key` identifica la consulta; vacía = no consultar. */
function useLiveQuery<T>(key: string, make: () => Query): Loadable<WithId<T>[]> {
  const [state, setState] = useState<Loadable<WithId<T>[]> & { key: string }>({ key: '', data: [], loading: true, error: false })
  useEffect(() => {
    if (!key) return
    return onSnapshot(
      make(),
      (snap) => setState({ key, data: snap.docs.map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as T) })), loading: false, error: false }),
      () => setState({ key, data: [], loading: false, error: true }),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  if (!key) return { data: [], loading: false, error: false }
  return state.key === key ? state : { data: [], loading: true, error: false }
}

/** Últimos mensajes de la conversación de un cliente con su entrenador (del más nuevo al más antiguo). */
export function useMessages(clientId: string, trainerId: string) {
  return useLiveQuery<MessageDoc>(clientId && trainerId ? `m|${clientId}|${trainerId}` : '', () =>
    query(collection(db, 'messages'), where('clientId', '==', clientId), where('trainerId', '==', trainerId), orderBy('createdAt', 'desc'), limit(COACH_LIMITS.history)),
  )
}

/** Mensajes recientes de todos los clientes del entrenador (para avisar de los que no ha leído). */
export function useTrainerMessages(trainerId: string) {
  return useLiveQuery<MessageDoc>(`tm|${trainerId}`, () => query(collection(db, 'messages'), where('trainerId', '==', trainerId), orderBy('createdAt', 'desc'), limit(100)))
}

/** Hasta cuándo ha leído `readerId` la conversación de `clientId`. */
export function useReadAt(readerId: string, clientId: string) {
  const key = readerId && clientId ? readId(readerId, clientId) : ''
  const [state, setState] = useState<{ key: string; value: MessageReadDoc | null | undefined }>({ key: '', value: undefined })
  useEffect(() => {
    if (!key) return
    return onSnapshot(
      doc(db, 'messageReads', key),
      (snap) => setState({ key, value: snap.exists() ? (snap.data({ serverTimestamps: 'estimate' }) as MessageReadDoc) : null }),
      () => setState({ key, value: null }),
    )
  }, [key])
  return state.key === key ? state.value : undefined
}

/** Todas las lecturas del entrenador (una por cliente). */
export function useMyReads(readerId: string) {
  return useLiveQuery<MessageReadDoc>(`r|${readerId}`, () => query(collection(db, 'messageReads'), where('readerId', '==', readerId)))
}

/** Check-ins de un cliente, del más reciente al más antiguo. */
export function useCheckins(clientId: string, trainerId: string) {
  return useLiveQuery<CheckinDoc>(clientId && trainerId ? `c|${clientId}|${trainerId}` : '', () =>
    query(collection(db, 'checkins'), where('clientId', '==', clientId), where('trainerId', '==', trainerId), orderBy('week', 'desc'), limit(26)),
  )
}

/** Check-ins recientes de todos los clientes del entrenador. */
export function useTrainerCheckins(trainerId: string) {
  return useLiveQuery<CheckinDoc>(`tc|${trainerId}`, () => query(collection(db, 'checkins'), where('trainerId', '==', trainerId), orderBy('week', 'desc'), limit(100)))
}
