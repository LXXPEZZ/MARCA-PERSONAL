import { collection, doc, getDoc, serverTimestamp, updateDoc, writeBatch, type Firestore, type Timestamp } from 'firebase/firestore'

/**
 * FOTOS DE PROGRESO, gratis en el plan Spark: Cloud Storage pide el plan Blaze, así que cada foto se reduce y comprime
 * en el móvil (JPEG, lado mayor 1080 px, menos de ~350 KB) y se guarda en Firestore, partida en dos documentos:
 * - progressPhotos/{id}: datos pequeños para listar (fecha, postura, notas, si la ve su entrenador).
 * - progressPhotoImages/{id}: la imagen, que solo se descarga al verla.
 * Al dibujarla de nuevo en el navegador se pierden los datos ocultos del archivo (EXIF), como la ubicación GPS.
 */

export type Pose = 'front' | 'side' | 'back' | 'other'

export const POSES: [Pose, string][] = [
  ['front', 'De frente'],
  ['side', 'De lado'],
  ['back', 'De espaldas'],
  ['other', 'Otra'],
]

export interface ProgressPhotoDoc {
  athleteId: string
  trainerId: string
  /** AAAA-MM-DD */
  date: string
  pose: Pose
  notes: string
  /** Si su entrenador puede verla. */
  shared: boolean
  width: number
  height: number
  /** Tamaño de la imagen guardada (caracteres del data URL). */
  bytes: number
  createdAt: Timestamp
}

/** Máximo de fotos por persona: el plan gratis da 1 GiB para toda la app (≈ 3.000 fotos en total). */
export const PHOTOS_PER_PERSON = 60

export const PHOTO_LIMITS = { maxSide: 1080, maxChars: 750_000, target: 350_000, notes: 300, inputBytes: 25 * 1024 * 1024 }

/** Tamaño final manteniendo la proporción y sin pasar de `max` por el lado mayor. */
export function fitSize(w: number, h: number, max: number): { width: number; height: number } {
  if (w <= max && h <= max) return { width: Math.round(w), height: Math.round(h) }
  const k = max / Math.max(w, h)
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) }
}

/** Calidades que se prueban, de mejor a peor, hasta que la foto cabe. */
export const QUALITIES = [0.82, 0.72, 0.62, 0.52, 0.42]

export interface Compressed {
  dataUrl: string
  width: number
  height: number
}

/** Reduce y comprime una foto en el navegador. Falla si no es una imagen o si no hay forma de que quepa. */
export async function compressPhoto(file: File): Promise<Compressed> {
  if (!file.type.startsWith('image/')) throw new Error('Ese archivo no es una foto.')
  if (file.size > PHOTO_LIMITS.inputBytes) throw new Error('La foto es demasiado grande (máximo 25 MB).')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('No se puede abrir esta foto. Prueba con otra en JPG o PNG.')
  }
  try {
    for (const max of [PHOTO_LIMITS.maxSide, 900, 720]) {
      const { width, height } = fitSize(bitmap.width, bitmap.height, max)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Tu navegador no puede preparar la foto.')
      ctx.drawImage(bitmap, 0, 0, width, height)
      for (const q of QUALITIES) {
        const dataUrl = canvas.toDataURL('image/jpeg', q)
        if (dataUrl.startsWith('data:image/jpeg;base64,') && dataUrl.length <= PHOTO_LIMITS.target) return { dataUrl, width, height }
      }
    }
  } finally {
    bitmap.close()
  }
  throw new Error('No se ha podido reducir la foto lo suficiente. Prueba con otra.')
}

/** Guarda la foto y su imagen a la vez (las reglas exigen las dos con el mismo id). */
export async function addProgressPhoto(
  db: Firestore,
  who: { athleteId: string; trainerId: string },
  meta: { date: string; pose: Pose; notes: string; shared: boolean },
  img: Compressed,
): Promise<string> {
  const ref = doc(collection(db, 'progressPhotos'))
  const batch = writeBatch(db)
  batch.set(doc(db, 'progressPhotoImages', ref.id), { athleteId: who.athleteId, data: img.dataUrl })
  batch.set(ref, {
    athleteId: who.athleteId,
    trainerId: who.trainerId,
    date: meta.date,
    pose: meta.pose,
    notes: meta.notes.trim().slice(0, PHOTO_LIMITS.notes),
    shared: meta.shared,
    width: img.width,
    height: img.height,
    bytes: img.dataUrl.length,
    createdAt: serverTimestamp(),
  })
  await batch.commit()
  return ref.id
}

export function updateProgressPhoto(db: Firestore, id: string, patch: Partial<Pick<ProgressPhotoDoc, 'date' | 'pose' | 'notes' | 'shared'>>) {
  return updateDoc(doc(db, 'progressPhotos', id), patch)
}

export async function deleteProgressPhoto(db: Firestore, id: string) {
  const batch = writeBatch(db)
  batch.delete(doc(db, 'progressPhotoImages', id))
  batch.delete(doc(db, 'progressPhotos', id))
  await batch.commit()
}

/** Descarga la imagen (solo cuando se va a ver). */
export async function loadPhotoImage(db: Firestore, id: string): Promise<string | null> {
  const snap = await getDoc(doc(db, 'progressPhotoImages', id))
  return snap.exists() ? (snap.data().data as string) : null
}

/** Fotos agrupadas por fecha, de la más reciente a la más antigua. */
export function groupByDate<T extends { date: string; pose: Pose }>(list: T[]): { date: string; photos: T[] }[] {
  const order: Record<Pose, number> = { front: 0, side: 1, back: 2, other: 3 }
  const map = new Map<string, T[]>()
  for (const p of list) map.set(p.date, [...(map.get(p.date) ?? []), p])
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([date, photos]) => ({ date, photos: photos.sort((a, b) => order[a.pose] - order[b.pose]) }))
}

/** Para comparar: la foto más parecida (misma postura) de otra fecha. */
export function matchPose<T extends { pose: Pose }>(photos: T[], pose: Pose): T | null {
  return photos.find((p) => p.pose === pose) ?? photos[0] ?? null
}

