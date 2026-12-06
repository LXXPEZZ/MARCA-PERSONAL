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

/** Fotos de progreso de la propia persona: los datos de cada foto y su imagen (una a una). */
export async function exportOwnPhotos(db: Firestore, uid: string): Promise<Record<string, Record<string, unknown>[]>> {
  const progressPhotos = await collect(db, 'progressPhotos', 'athleteId', uid)
  const images = await Promise.all(progressPhotos.map((p) => getDoc(doc(db, 'progressPhotoImages', p.id)).catch(() => null)))
  const progressPhotoImages = images.filter((s) => s?.exists()).map((s) => ({ id: s!.id, ...(s!.data() as Record<string, unknown>) }))
  return { progressPhotos, progressPhotoImages }
}

/** Los datos de ALM Nutrition de la propia persona (uno por colección, más los días de Mi seguimiento). */
const NUTRITION_DOCS = ['nutritionConsents', 'nutritionProfiles', 'nutritionHealth', 'activityCalendars', 'nutritionPlans', 'nutritionShares', 'nutritionChats', 'shoppingLists', 'aiUsage']

export async function exportOwnNutrition(db: Firestore, uid: string): Promise<Record<string, Record<string, unknown>[]>> {
  const [docs, logs] = await Promise.all([
    Promise.all(NUTRITION_DOCS.map((c) => getDoc(doc(db, c, uid)))),
    getDocs(collection(db, 'nutritionLogs', uid, 'days')),
  ])
  const out: Record<string, Record<string, unknown>[]> = {}
  NUTRITION_DOCS.forEach((c, i) => {
    const snap = docs[i]
    out[c] = snap.exists() ? [{ id: snap.id, ...(toPlain(snap.data()) as Record<string, unknown>) }] : []
  })
  out.nutritionLogs = logs.docs.map((d) => ({ id: d.id, ...(toPlain(d.data()) as Record<string, unknown>) }))
  return out
}

export interface ExportFile {
  app: 'ALM Performance'
  formatVersion: 1
  exportedAt: string
  scope: 'trainer' | 'client' | 'independent'
  ownerId: string
  collections: Record<string, Record<string, unknown>[]>
}

/**
 * Copia de todo lo del entrenador: clientes y sus fichas, invitaciones, biblioteca, rutinas, ejercicios, entrenamientos,
 * mediciones y rendimiento. La persona independiente usa la misma copia (es su propio entrenador), sin invitaciones.
 */
export async function exportTrainerData(db: Firestore, trainerId: string, independent = false): Promise<ExportFile> {
  // La persona independiente es «su propio entrenador», pero las reglas le dejan leer sus registros como persona (por su uid).
  const person = independent ? 'clientId' : 'trainerId'
  const [clients, invites, clientExercises, sessions, bodyMeasurements, jumpTests, velocityTests, exerciseLibrary, programs, programChanges, performanceTests, goals] = await Promise.all([
    independent
      ? getDoc(doc(db, 'clients', trainerId)).then((snap) => (snap.exists() ? [{ id: snap.id, ...(toPlain(snap.data()) as Record<string, unknown>) }] : []))
      : collect(db, 'clients', 'trainerId', trainerId),
    independent ? Promise.resolve([]) : collect(db, 'invites', 'trainerId', trainerId),
    collect(db, 'clientExercises', person, trainerId),
    collect(db, 'sessions', person, trainerId),
    collect(db, 'bodyMeasurements', person, trainerId),
    collect(db, 'jumpTests', person, trainerId),
    collect(db, 'velocityTests', person, trainerId),
    collect(db, 'exerciseLibrary', 'trainerId', trainerId),
    collect(db, 'programs', 'trainerId', trainerId),
    collect(db, 'programChanges', 'trainerId', trainerId),
    collect(db, 'performanceTests', independent ? 'athleteId' : 'trainerId', trainerId),
    collect(db, 'goals', independent ? 'athleteId' : 'trainerId', trainerId),
  ])
  // Las notas privadas y las fichas de los clientes no se pueden listar (por seguridad): se piden una a una.
  const one = (col: string) =>
    Promise.all(clients.map((c) => getDoc(doc(db, col, c.id)).catch(() => null))).then((snaps) =>
      snaps.filter((snap) => snap?.exists()).map((snap) => ({ id: snap!.id, ...(toPlain(snap!.data()) as Record<string, unknown>) })),
    )
  const [[clientPrivate, clientProfiles, messages, checkins], nutrition, photos] = await Promise.all([
    independent
      ? Promise.resolve([[], [], [], []])
      : Promise.all([one('clientPrivate'), one('clientProfiles'), collect(db, 'messages', 'trainerId', trainerId), collect(db, 'checkins', 'trainerId', trainerId)]),
    // Su propia nutrición y sus fotos (no las de sus clientes, que son de ellos).
    exportOwnNutrition(db, trainerId),
    exportOwnPhotos(db, trainerId),
  ])
  return {
    app: 'ALM Performance',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    scope: independent ? 'independent' : 'trainer',
    ownerId: trainerId,
    collections: {
      clients,
      clientProfiles,
      clientPrivate,
      invites,
      exerciseLibrary,
      programs,
      programChanges,
      clientExercises,
      sessions,
      bodyMeasurements,
      jumpTests,
      velocityTests,
      performanceTests,
      goals,
      messages,
      checkins,
      ...nutrition,
      ...photos,
    },
  }
}

/** Copia de los datos del propio cliente (derecho de portabilidad del RGPD). */
export async function exportClientData(db: Firestore, clientId: string): Promise<ExportFile> {
  const [user, client, intake, clientExercises, sessions, bodyMeasurements, jumpTests, velocityTests, performanceTests, goals, programs] = await Promise.all([
    getDoc(doc(db, 'users', clientId)),
    getDoc(doc(db, 'clients', clientId)),
    getDoc(doc(db, 'clientProfiles', clientId)),
    collect(db, 'clientExercises', 'clientId', clientId),
    collect(db, 'sessions', 'clientId', clientId),
    collect(db, 'bodyMeasurements', 'clientId', clientId),
    collect(db, 'jumpTests', 'clientId', clientId),
    collect(db, 'velocityTests', 'clientId', clientId),
    collect(db, 'performanceTests', 'athleteId', clientId),
    collect(db, 'goals', 'athleteId', clientId),
    // Las reglas solo dejan al cliente leer sus rutinas activas.
    getDocs(query(collection(db, 'programs'), where('clientId', '==', clientId), where('status', '==', 'active'))).then((snap) =>
      snap.docs.map((d) => ({ id: d.id, ...(toPlain(d.data()) as Record<string, unknown>) })),
    ),
  ])
  const [nutrition, photos, messages, checkins] = await Promise.all([
    exportOwnNutrition(db, clientId),
    exportOwnPhotos(db, clientId),
    collect(db, 'messages', 'clientId', clientId),
    collect(db, 'checkins', 'clientId', clientId),
  ])
  const one = (s: typeof user) => (s.exists() ? [{ id: s.id, ...(toPlain(s.data()) as Record<string, unknown>) }] : [])
  return {
    app: 'ALM Performance',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    scope: 'client',
    ownerId: clientId,
    collections: {
      users: one(user),
      clients: one(client),
      clientProfiles: one(intake),
      programs,
      clientExercises,
      sessions,
      bodyMeasurements,
      jumpTests,
      velocityTests,
      performanceTests,
      goals,
      messages,
      checkins,
      ...nutrition,
      ...photos,
    },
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
