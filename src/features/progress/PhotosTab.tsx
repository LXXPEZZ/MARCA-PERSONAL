import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { todayISO } from '../../lib/measurements'
import { POSES, PHOTO_LIMITS, addProgressPhoto, compressPhoto, deleteProgressPhoto, groupByDate, loadPhotoImage, matchPose, updateProgressPhoto, type Pose, type ProgressPhotoDoc, PHOTOS_PER_PERSON } from '../../lib/photos'
import type { WithId } from '../../lib/types'
import type { ProgressContext } from './derive'
import { fmtISO } from './ui'

type Photo = WithId<ProgressPhotoDoc>

/** Fotos de una persona, en vivo. El entrenador solo recibe las que su cliente le comparte (lo exigen las reglas). */
function usePhotos(athleteId: string, trainerId?: string) {
  const key = `${athleteId}|${trainerId ?? ''}`
  const [state, setState] = useState<{ key: string; data: Photo[]; loading: boolean; error: boolean }>({ key: '', data: [], loading: true, error: false })
  useEffect(() => {
    const q = trainerId
      ? query(collection(db, 'progressPhotos'), where('athleteId', '==', athleteId), where('trainerId', '==', trainerId), where('shared', '==', true))
      : query(collection(db, 'progressPhotos'), where('athleteId', '==', athleteId))
    return onSnapshot(
      q,
      (snap) => setState({ key, data: snap.docs.map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as ProgressPhotoDoc) })), loading: false, error: false }),
      () => setState({ key, data: [], loading: false, error: true }),
    )
  }, [athleteId, trainerId, key])
  return state.key === key ? state : { data: [] as Photo[], loading: true, error: false }
}

/** Imagen que se descarga solo cuando se muestra (y se recuerda mientras la pantalla está abierta). */
const cache = new Map<string, Promise<string | null>>()
function PhotoImage({ id, alt, className = '' }: { id: string; alt: string; className?: string }) {
  const [src, setSrc] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    if (!cache.has(id)) cache.set(id, loadPhotoImage(db, id).catch(() => null))
    void cache.get(id)!.then((s) => live && setSrc(s))
    return () => {
      live = false
    }
  }, [id])
  if (src === undefined) return <div className={`grid place-items-center bg-raised text-accent ${className}`}><Spinner /></div>
  if (src === null) return <div className={`grid place-items-center bg-raised p-3 text-center text-xs text-faint ${className}`}>No se puede cargar</div>
  return <img src={src} alt={alt} className={`bg-raised object-cover ${className}`} draggable={false} />
}

const poseLabel = (p: Pose) => POSES.find(([k]) => k === p)?.[1] ?? 'Foto'

/**
 * FOTOS DE PROGRESO: subir (solo la propia persona), ver por fechas y comparar un antes y un después.
 * El entrenador ve, sin poder cambiarlas, las que su cliente le comparte.
 */
export function PhotosTab({ ctx }: { ctx: ProgressContext }) {
  const own = ctx.athleteId === ctx.viewerId
  const photos = usePhotos(ctx.athleteId, own ? undefined : ctx.viewerId)
  const groups = useMemo(() => groupByDate(photos.data), [photos.data])
  const [open, setOpen] = useState<string | null>(null)
  const [compare, setCompare] = useState<{ a: string; b: string } | null>(null)
  const shown = open ?? groups[0]?.date ?? null

  if (photos.error) return <Notice tone="error">No se han podido cargar las fotos. Revisa la conexión y vuelve a intentarlo.</Notice>
  if (photos.loading)
    return (
      <div className="py-12 text-accent">
        <Spinner label="Cargando fotos…" />
      </div>
    )

  return (
    <div className="flex flex-col gap-6">
      {own &&
        (photos.data.length >= PHOTOS_PER_PERSON ? (
          <Notice tone="info">
            Tienes {photos.data.length} fotos, el máximo de la app. Borra alguna antigua (por ejemplo, las intermedias) para subir otra nueva.
          </Notice>
        ) : (
          <UploadCard ctx={ctx} />
        ))}

      {groups.length === 0 ? (
        <Card className="text-sm text-muted">
          {own ? 'Aún no tienes fotos. Hazte una de frente, de lado y de espaldas con la misma luz y ropa, y repítelas cada 2 a 4 semanas.' : 'Tu cliente no te ha compartido ninguna foto todavía. Cada foto la comparte él desde su app.'}
        </Card>
      ) : (
        <>
          {groups.length >= 2 && <CompareCard groups={groups} value={compare} onChange={setCompare} />}
          <section className="flex flex-col gap-3" aria-label="Fotos por fecha">
            {groups.map((g) => (
              <Card key={g.date} className="flex flex-col gap-3">
                <button type="button" className="flex items-center justify-between gap-3 text-left" aria-expanded={shown === g.date} onClick={() => setOpen(shown === g.date ? '' : g.date)}>
                  <span>
                    <span className="block font-display text-lg font-bold first-letter:uppercase">{fmtISO(g.date)}</span>
                    <span className="block text-xs text-faint">{g.photos.map((p) => poseLabel(p.pose)).join(' · ')}</span>
                  </span>
                  <Icon name="down" size={18} className={`text-faint transition-transform ${shown === g.date ? 'rotate-180' : ''}`} />
                </button>
                {shown === g.date && (
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {g.photos.map((p) => (
                      <PhotoItem key={p.id} photo={p} own={own} />
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </section>
        </>
      )}

      <p className="text-xs text-faint">
        {own
          ? 'Tus fotos se guardan comprimidas en tu cuenta (Firebase, servidores de la UE). Solo las ves tú, salvo las que compartas con tu entrenador. Se borran del todo al eliminarlas.'
          : 'Solo ves las fotos que tu cliente ha decidido compartir contigo. Puede dejar de compartirlas en cualquier momento.'}
      </p>
    </div>
  )
}

function PhotoItem({ photo: p, own }: { photo: Photo; own: boolean }) {
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <li className="flex flex-col gap-2">
      <PhotoImage id={p.id} alt={`${poseLabel(p.pose)}, ${fmtISO(p.date)}`} className="aspect-[3/4] w-full rounded-xl" />
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium">{poseLabel(p.pose)}</span>
        {own && (
          <span className={`rounded-full px-2 py-0.5 ${p.shared ? 'bg-accent-soft text-accent' : 'bg-raised text-faint'}`}>{p.shared ? 'La ve tu entrenador' : 'Solo tú'}</span>
        )}
      </div>
      {p.notes && <p className="text-xs text-muted">{p.notes}</p>}
      {own && (
        <div className="flex flex-wrap gap-1">
          {p.trainerId !== p.athleteId && (
            <Button size="sm" variant="ghost" loading={busy} onClick={() => run(() => updateProgressPhoto(db, p.id, { shared: !p.shared }))}>
              {p.shared ? 'Dejar de compartir' : 'Compartir'}
            </Button>
          )}
          {confirm ? (
            <Button size="sm" variant="danger" loading={busy} onClick={() => run(() => deleteProgressPhoto(db, p.id))}>
              Sí, borrar
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirm(true)} aria-label="Borrar foto">
              <Icon name="trash" size={14} />
            </Button>
          )}
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </li>
  )
}

function UploadCard({ ctx }: { ctx: ProgressContext }) {
  const hasCoach = ctx.coachId !== ctx.athleteId
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [date, setDate] = useState(todayISO())
  const [pose, setPose] = useState<Pose>('front')
  const [notes, setNotes] = useState('')
  const [shared, setShared] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  // La vista previa se libera al cambiar de foto o al salir.
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])
  const choose = (f: File | null) => {
    setFile(f)
    setPreview(f ? URL.createObjectURL(f) : null)
  }

  async function save() {
    if (!file) return
    setBusy(true)
    setMessage(null)
    try {
      const img = await compressPhoto(file)
      await addProgressPhoto(db, { athleteId: ctx.athleteId, trainerId: ctx.coachId }, { date, pose, notes, shared: hasCoach && shared }, img)
      choose(null)
      setNotes('')
      // Compartir se decide foto a foto: vuelve a quedar sin marcar.
      setShared(false)
      setMessage({ tone: 'success', text: `Foto guardada (${Math.round(img.dataUrl.length / 1024)} KB).` })
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error && !('code' in err) ? err.message : errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="font-display text-lg font-bold">Añadir una foto</h2>
        <p className="text-sm text-muted">Usa siempre la misma luz, distancia y ropa para que se puedan comparar.</p>
      </div>
      <input
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Elegir o hacer una foto"
        onChange={(e) => {
          setMessage(null)
          choose(e.target.files?.[0] ?? null)
          e.target.value = ''
        }}
        className="text-sm text-muted file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-raised file:px-4 file:font-medium file:text-fg"
      />
      {preview && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <img src={preview} alt="Vista previa" className="aspect-[3/4] w-40 rounded-xl bg-raised object-cover" />
          <div className="flex flex-1 flex-col gap-3">
            <div className="flex flex-wrap gap-3">
              <label className="flex flex-col gap-1 text-xs text-faint">
                Fecha
                <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-fg" />
              </label>
              <label className="flex flex-col gap-1 text-xs text-faint">
                Postura
                <select value={pose} onChange={(e) => setPose(e.target.value as Pose)} className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-fg">
                  {POSES.map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1 text-xs text-faint">
              Nota (opcional)
              <input value={notes} maxLength={PHOTO_LIMITS.notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej.: en ayunas, después de la descarga…" className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-fg placeholder:text-faint" />
            </label>
            {hasCoach && (
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--color-accent)]" />
                <span>Compartir esta foto con mi entrenador</span>
              </label>
            )}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--color-accent)]" />
              <span className="text-muted">
                Entiendo que las fotos de mi cuerpo son datos personales. Se guardan en mi cuenta y las puedo borrar cuando quiera.
              </span>
            </label>
            <div className="flex gap-2">
              <Button loading={busy} disabled={!accepted || !date} onClick={save}>
                Guardar foto
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => choose(null)}>
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </Card>
  )
}

function CompareCard({ groups, value, onChange }: { groups: { date: string; photos: Photo[] }[]; value: { a: string; b: string } | null; onChange: (v: { a: string; b: string } | null) => void }) {
  const dates = groups.map((g) => g.date)
  const cur = value ?? { a: dates[dates.length - 1], b: dates[0] }
  const [pose, setPose] = useState<Pose>('front')
  const pick = (d: string) => matchPose(groups.find((g) => g.date === d)?.photos ?? [], pose)
  const A = pick(cur.a)
  const B = pick(cur.b)
  const select = (k: 'a' | 'b', label: string) => (
    <label className="flex flex-1 flex-col gap-1 text-xs text-faint">
      {label}
      <select value={cur[k]} onChange={(e) => onChange({ ...cur, [k]: e.target.value })} className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-fg">
        {dates.map((d) => (
          <option key={d} value={d}>
            {fmtISO(d)}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="font-display text-lg font-bold">Antes y después</h2>
      <div className="flex flex-wrap gap-3">
        {select('a', 'Antes')}
        {select('b', 'Después')}
        <label className="flex flex-col gap-1 text-xs text-faint">
          Postura
          <select value={pose} onChange={(e) => setPose(e.target.value as Pose)} className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-fg">
            {POSES.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[A, B].map((p, i) => (
          <figure key={i} className="flex flex-col gap-1">
            {p ? <PhotoImage id={p.id} alt={`${i ? 'Después' : 'Antes'}: ${fmtISO(p.date)}`} className="aspect-[3/4] w-full rounded-xl" /> : <div className="aspect-[3/4] rounded-xl bg-raised" />}
            <figcaption className="text-center text-xs text-faint">
              {i ? 'Después' : 'Antes'} · {p ? `${fmtISO(p.date)}${p.pose !== pose ? ` (${poseLabel(p.pose).toLowerCase()})` : ''}` : '—'}
            </figcaption>
          </figure>
        ))}
      </div>
    </Card>
  )
}
