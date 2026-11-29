import { Timestamp, collection, doc, getDoc, getDocs, query, where, type Firestore } from 'firebase/firestore'

/** Convierte las fechas de Firestore en texto ISO para que el archivo se pueda leer con cualquier programa. */
export function toPlain(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate().toISOString()
  if (Array.isArray(value)) return value.map(toPlain)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, toPlain(v)]))
  }
  return value
}

async function collect(db: Firestore, name: string, field: string, value: string) {
  const snap = await getDocs(query(collection(db, name), where(field, '==', value)))
  return snap.docs.map((d) => ({ id: d.id, ...(toPlain(d.data()) as Record<string, unknown>) }))
}

export interface ExportFile {
  app: 'ALM Performance'
  formatVersion: 1
  exportedAt: string
  scope: 'trainer' | 'client'
  ownerId: string
  collections: Record<string, Record<string, unknown>[]>
}

/** Copia de todo lo del entrenador: clientes, invitaciones, biblioteca, rutinas, ejercicios, entrenamientos y mediciones. */
export async function exportTrainerData(db: Firestore, trainerId: string): Promise<ExportFile> {
  const [clients, invites, clientExercises, sessions, bodyMeasurements, jumpTests, velocityTests, exerciseLibrary, programs, programChanges] = await Promise.all([
    collect(db, 'clients', 'trainerId', trainerId),
    collect(db, 'invites', 'trainerId', trainerId),
    collect(db, 'clientExercises', 'trainerId', trainerId),
    collect(db, 'sessions', 'trainerId', trainerId),
    collect(db, 'bodyMeasurements', 'trainerId', trainerId),
    collect(db, 'jumpTests', 'trainerId', trainerId),
    collect(db, 'velocityTests', 'trainerId', trainerId),
    collect(db, 'exerciseLibrary', 'trainerId', trainerId),
    collect(db, 'programs', 'trainerId', trainerId),
    collect(db, 'programChanges', 'trainerId', trainerId),
  ])
  // Las notas privadas no se pueden listar (por seguridad): se piden una a una por cliente.
  const privateSnaps = await Promise.all(clients.map((c) => getDoc(doc(db, 'clientPrivate', c.id)).catch(() => null)))
  const clientPrivate = privateSnaps
    .filter((snap) => snap?.exists())
    .map((snap) => ({ id: snap!.id, ...(toPlain(snap!.data()) as Record<string, unknown>) }))
  return {
    app: 'ALM Performance',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    scope: 'trainer',
    ownerId: trainerId,
    collections: { clients, clientPrivate, invites, exerciseLibrary, programs, programChanges, clientExercises, sessions, bodyMeasurements, jumpTests, velocityTests },
  }
}

/** Copia de los datos del propio cliente (derecho de portabilidad del RGPD). */
export async function exportClientData(db: Firestore, clientId: string): Promise<ExportFile> {
  const [user, client, clientExercises, sessions, bodyMeasurements, jumpTests, velocityTests, programs] = await Promise.all([
    getDoc(doc(db, 'users', clientId)),
    getDoc(doc(db, 'clients', clientId)),
    collect(db, 'clientExercises', 'clientId', clientId),
    collect(db, 'sessions', 'clientId', clientId),
    collect(db, 'bodyMeasurements', 'clientId', clientId),
    collect(db, 'jumpTests', 'clientId', clientId),
    collect(db, 'velocityTests', 'clientId', clientId),
    // Las reglas solo dejan al cliente leer sus rutinas activas.
    getDocs(query(collection(db, 'programs'), where('clientId', '==', clientId), where('status', '==', 'active'))).then((snap) =>
      snap.docs.map((d) => ({ id: d.id, ...(toPlain(d.data()) as Record<string, unknown>) })),
    ),
  ])
  const one = (s: typeof user) => (s.exists() ? [{ id: s.id, ...(toPlain(s.data()) as Record<string, unknown>) }] : [])
  return {
    app: 'ALM Performance',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    scope: 'client',
    ownerId: clientId,
    collections: { users: one(user), clients: one(client), programs, clientExercises, sessions, bodyMeasurements, jumpTests, velocityTests },
  }
}

export function countRecords(file: ExportFile): number {
  return Object.values(file.collections).reduce((n, list) => n + list.length, 0)
}

/** Descarga el archivo en el dispositivo. */
export function downloadJson(file: ExportFile, filename: string) {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
