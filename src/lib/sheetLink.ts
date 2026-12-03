import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc, type Firestore, type Timestamp } from 'firebase/firestore'

/**
 * sheetLinks/{uid}: qué hoja de Google tiene vinculada cada persona y cómo va la sincronización.
 * Solo la lee y la escribe su dueño. Aquí NO se guardan tokens ni credenciales de Google:
 * solo el identificador de la hoja (que no da acceso por sí solo).
 */
export type SheetLinkStatus = 'connected' | 'error'

export interface SheetLinkDoc {
  spreadsheetId: string
  /** Nombre de la hoja en Google Drive, para enseñarlo. */
  name: string
  /** Identificador de este vínculo; también va en la pestaña CONFIGURACIÓN. */
  syncId: string
  templateVersion: number
  status: SheetLinkStatus
  /** Último error que ver el usuario (vacío si todo va bien). */
  lastError: string
  lastSyncAt: Timestamp | null
  connectedAt: Timestamp
  updatedAt: Timestamp
}

export interface SheetLinkInput {
  spreadsheetId: string
  name: string
  syncId: string
  templateVersion: number
}

/** Vincula (o cambia) la hoja. Empieza sin sincronizar y sin errores. */
export function saveSheetLink(db: Firestore, uid: string, input: SheetLinkInput) {
  return setDoc(doc(db, 'sheetLinks', uid), {
    spreadsheetId: input.spreadsheetId,
    name: input.name.trim().slice(0, 200) || 'Hoja de ALM',
    syncId: input.syncId,
    templateVersion: input.templateVersion,
    status: 'connected',
    lastError: '',
    lastSyncAt: null,
    connectedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

/** Apunta un error (o lo borra con '') sin tocar el resto. */
export function setSheetLinkError(db: Firestore, uid: string, message: string) {
  return updateDoc(doc(db, 'sheetLinks', uid), {
    status: message ? 'error' : 'connected',
    lastError: message.slice(0, 500),
    updatedAt: serverTimestamp(),
  })
}

/** Desconecta: borra el vínculo. La hoja sigue en Google Drive del usuario. */
export function removeSheetLink(db: Firestore, uid: string) {
  return deleteDoc(doc(db, 'sheetLinks', uid))
}
