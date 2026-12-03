import { collection, doc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../../lib/firebase'
import type { ClientDoc, ClientIntakeDoc, ClientLevel, ClientPrivateDoc, ClientStatus, InviteDoc, WithId } from '../../lib/types'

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
  phone: string
  level: ClientLevel
  availability: string
  sportsHistory: string
  injuries: string
}

export function clientToEdit(c: ClientDoc): ClientEdit {
  return {
    displayName: c.displayName,
    goals: c.goals,
    equipment: c.equipment,
    timezone: c.timezone,
    sex: c.sex ?? '',
    birthDate: c.birthDate ?? '',
    phone: c.phone ?? '',
    level: c.level ?? '',
    availability: c.availability ?? '',
    sportsHistory: c.sportsHistory ?? '',
    injuries: c.injuries ?? '',
  }
}

export const levelLabel: Record<ClientLevel, string> = {
  '': 'Sin indicar',
  beginner: 'Principiante',
  intermediate: 'Intermedio',
  advanced: 'Avanzado',
  competitive: 'Competición',
}

/** Ficha que rellena el propio cliente (solo lectura para el entrenador). null si aún no la ha completado. */
export function useClientIntake(clientId: string): Loadable<ClientIntakeDoc | null> {
  const [state, setState] = useState<Loadable<ClientIntakeDoc | null>>({ data: null, loading: true, error: false })
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'clientProfiles', clientId),
        (snap) => setState({ data: snap.exists() ? (snap.data() as ClientIntakeDoc) : null, loading: false, error: false }),
        () => setState({ data: null, loading: false, error: true }),
      ),
    [clientId],
  )
  return state
}

/** Notas privadas del entrenador sobre un cliente (el cliente no puede leerlas). */
export function useClientPrivate(clientId: string): Loadable<WithId<ClientPrivateDoc> | null> {
  const [state, setState] = useState<Loadable<WithId<ClientPrivateDoc> | null>>({ data: null, loading: true, error: false })
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'clientPrivate', clientId),
        (snap) =>
          setState({ data: snap.exists() ? { id: snap.id, ...(snap.data() as ClientPrivateDoc) } : null, loading: false, error: false }),
        // Si aún no existe el documento, las reglas pueden negar la lectura: se trata como vacío.
        () => setState({ data: null, loading: false, error: false }),
      ),
    [clientId],
  )
  return state
}

export function saveClientPrivate(clientId: string, trainerId: string, notes: string) {
  return setDoc(doc(db, 'clientPrivate', clientId), { trainerId, notes: notes.trim(), updatedAt: serverTimestamp() })
}

export function saveClient(clientId: string, edit: ClientEdit) {
  return updateDoc(doc(db, 'clients', clientId), {
    displayName: edit.displayName.trim(),
    goals: edit.goals.trim(),
    equipment: edit.equipment.trim(),
    timezone: edit.timezone,
    sex: edit.sex,
    birthDate: edit.birthDate,
    phone: edit.phone.trim(),
    level: edit.level,
    availability: edit.availability.trim(),
    sportsHistory: edit.sportsHistory.trim(),
    injuries: edit.injuries.trim(),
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
