import { collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../../lib/firebase'
import type { ClientDoc, ClientStatus, InviteDoc, WithId } from '../../lib/types'

type Loadable<T> = { data: T; loading: boolean; error: boolean }

/** Clientes del entrenador, en vivo. */
export function useTrainerClients(trainerId: string): Loadable<WithId<ClientDoc>[]> {
  const [state, setState] = useState<Loadable<WithId<ClientDoc>[]>>({ data: [], loading: true, error: false })
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'clients'), where('trainerId', '==', trainerId)),
        (snap) => {
          const data = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as ClientDoc) }))
            .sort((a, b) => a.displayName.localeCompare(b.displayName, 'es'))
          setState({ data, loading: false, error: false })
        },
        () => setState((s) => ({ ...s, loading: false, error: true })),
      ),
    [trainerId],
  )
  return state
}

/** Invitaciones pendientes del entrenador, en vivo. */
export function usePendingInvites(trainerId: string): Loadable<WithId<InviteDoc>[]> {
  const [state, setState] = useState<Loadable<WithId<InviteDoc>[]>>({ data: [], loading: true, error: false })
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'invites'), where('trainerId', '==', trainerId), where('status', '==', 'pending')),
        (snap) => {
          const data = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as InviteDoc) }))
            .sort((a, b) => b.createdAt?.toMillis() - a.createdAt?.toMillis())
          setState({ data, loading: false, error: false })
        },
        () => setState((s) => ({ ...s, loading: false, error: true })),
      ),
    [trainerId],
  )
  return state
}

export function useClientDoc(clientId: string): Loadable<WithId<ClientDoc> | null> {
  const [state, setState] = useState<Loadable<WithId<ClientDoc> | null>>({ data: null, loading: true, error: false })
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'clients', clientId),
        (snap) =>
          setState({ data: snap.exists() ? { id: snap.id, ...(snap.data() as ClientDoc) } : null, loading: false, error: false }),
        () => setState({ data: null, loading: false, error: true }),
      ),
    [clientId],
  )
  return state
}

export interface ClientEdit {
  displayName: string
  goals: string
  equipment: string
  timezone: string
  sex: '' | 'male' | 'female'
  birthDate: string
}

export function saveClient(clientId: string, edit: ClientEdit) {
  return updateDoc(doc(db, 'clients', clientId), {
    displayName: edit.displayName.trim(),
    goals: edit.goals.trim(),
    equipment: edit.equipment.trim(),
    timezone: edit.timezone,
    sex: edit.sex,
    birthDate: edit.birthDate,
    updatedAt: serverTimestamp(),
  })
}

export function setClientStatus(clientId: string, status: ClientStatus) {
  return updateDoc(doc(db, 'clients', clientId), { status, updatedAt: serverTimestamp() })
}

export const statusLabel: Record<ClientStatus, string> = {
  active: 'Activo',
  disabled: 'Acceso desactivado',
  archived: 'Archivado',
}

export const statusTone: Record<ClientStatus, string> = {
  active: 'bg-success/12 text-success',
  disabled: 'bg-warning/12 text-warning',
  archived: 'bg-raised text-faint',
}
