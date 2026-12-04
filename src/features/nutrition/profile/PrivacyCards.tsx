import { doc, onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Icon } from '../../../components/ui/Icon'
import { Notice } from '../../../components/ui/Notice'
import { errorMessage } from '../../../lib/errors'
import { db } from '../../../lib/firebase'
import type { NutritionOwner } from '../../../lib/nutrition/profile'
import { deleteNutritionData, saveNutritionShare, type NutritionShare, type NutritionShareDoc } from '../../../lib/nutrition/sharing'

/** Compartir con el entrenador (solo clientes) y borrar los datos de nutrición. */
export function PrivacyCards({ owner, consentDate }: { owner: NutritionOwner; consentDate: string }) {
  return (
    <section aria-labelledby="nutrition-privacy" className="flex flex-col gap-4">
      <h2 id="nutrition-privacy" className="text-xl font-bold">
        Privacidad
      </h2>
      {owner.role === 'client' && owner.coachId && <ShareCard uid={owner.uid} trainerId={owner.coachId} />}
      <DeleteCard uid={owner.uid} consentDate={consentDate} />
    </section>
  )
}

function Toggle({ checked, onChange, title, text, disabled }: { checked: boolean; onChange: (v: boolean) => void; title: string; text: string; disabled?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-4 rounded-xl border border-line p-4">
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        <span className="mt-0.5 block text-sm text-faint">{text}</span>
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden="true"
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent ${checked ? 'bg-accent-strong' : 'bg-raised ring-1 ring-line'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full transition-all ${checked ? 'left-[1.375rem] bg-on-accent' : 'left-0.5 bg-fg'}`} />
      </span>
    </label>
  )
}

const NONE: NutritionShare = { profile: false, health: false, plan: false, log: false }

function ShareCard({ uid, trainerId }: { uid: string; trainerId: string }) {
  const [share, setShare] = useState<NutritionShare | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')

  useEffect(
    () =>
      onSnapshot(
        doc(db, 'nutritionShares', uid),
        (snap) => {
          const d = snap.data() as NutritionShareDoc | undefined
          // Si cambió de entrenador, el permiso antiguo no vale: se muestra como no compartido.
          setShare(d && d.trainerId === trainerId ? { profile: d.profile, health: d.health, plan: d.plan ?? false, log: d.log ?? false } : NONE)
        },
        () => setShare(NONE),
      ),
    [uid, trainerId],
  )

  async function change(next: NutritionShare) {
    setBusy(true)
    setFailure('')
    try {
      await saveNutritionShare(db, uid, trainerId, next)
    } catch (err) {
      setFailure(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Icon name="users" size={20} className="mt-1 shrink-0 text-accent" />
        <div>
          <h3 className="font-display text-lg font-bold">Compartir con tu entrenador</h3>
          <p className="mt-1 text-sm text-muted">
            Tu entrenador no ve nada de tu nutrición salvo lo que actives aquí. Solo podrá leerlo, nunca cambiarlo. Puedes quitarlo cuando quieras
            y deja de verlo al momento.
          </p>
        </div>
      </div>
      {share == null ? (
        <p className="text-sm text-faint">Cargando…</p>
      ) : (
        <div className="flex flex-col gap-3">
          <Toggle
            title="Cuestionario y semana de entrenos"
            text="Objetivos, actividad, competiciones, comidas, gustos, organización y hábitos."
            checked={share.profile}
            disabled={busy}
            onChange={(v) => change({ ...share, profile: v })}
          />
          <Toggle
            title="Alergias y datos de salud"
            text="Alergias, intolerancias, restricciones, alimentos que no quieres, suplementos y patologías."
            checked={share.health}
            disabled={busy}
            onChange={(v) => change({ ...share, health: v })}
          />
          <Toggle
            title="Plan de comidas"
            text="Tu semana de comidas con alimentos y cantidades, y tus calorías y macros orientativos."
            checked={share.plan}
            disabled={busy}
            onChange={(v) => change({ ...share, plan: v })}
          />
          <Toggle
            title="Mi seguimiento"
            text="Lo que registras cada día: cumplimiento del plan, agua, hambre, saciedad, digestión y notas."
            checked={share.log}
            disabled={busy}
            onChange={(v) => change({ ...share, log: v })}
          />
        </div>
      )}
      {failure && <Notice tone="error">{failure}</Notice>}
    </Card>
  )
}

function DeleteCard({ uid, consentDate }: { uid: string; consentDate: string }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')

  async function remove() {
    setBusy(true)
    setFailure('')
    try {
      await deleteNutritionData(db, uid)
      window.scrollTo({ top: 0 })
    } catch (err) {
      setFailure(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <h3 className="font-display text-lg font-bold">Retirar consentimiento y borrar datos</h3>
      <p className="text-sm text-muted">
        Diste tu consentimiento para tratar tus datos de salud el {consentDate}. Si lo retiras, se borran tu cuestionario, tus datos de salud, tu
        plan de comidas, tu seguimiento diario, tu lista de la compra, la conversación con Nutri AI y lo que compartes con tu entrenador. Tu peso y tu
        altura se quedan en Medidas, y tu semana de entrenos y tus competiciones en el Calendario, porque forman parte del resto de la app.
      </p>
      {confirming ? (
        <div className="flex flex-col gap-3 rounded-xl border border-danger/40 p-4">
          <p className="text-sm">¿Seguro? Esta acción no se puede deshacer.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={remove} loading={busy}>
              Sí, borrar mis datos de nutrición
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={busy}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="danger" className="self-start" onClick={() => setConfirming(true)}>
          Retirar y borrar
        </Button>
      )}
      {failure && <Notice tone="error">{failure}</Notice>}
    </Card>
  )
}
