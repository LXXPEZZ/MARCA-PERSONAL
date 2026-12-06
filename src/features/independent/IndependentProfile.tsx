import { doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, TextArea } from '../../components/ui/Field'
import { Notice } from '../../components/ui/Notice'
import { Select } from '../../components/ui/Select'
import { ageAt } from '../../lib/bodycomp'
import { formatDate } from '../../lib/dates'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { LEVEL_OPTIONS, SEX_OPTIONS } from '../../lib/intake'
import { todayISO } from '../../lib/measurements'
import type { ClientDoc, ClientLevel } from '../../lib/types'
import { logout, useAuth } from '../auth/AuthProvider'
import { ExportCard } from '../backup/ExportCard'
import { RestoreCard } from '../backup/RestoreCard'
import { MeasurementsPanel } from '../measurements/MeasurementsPanel'

interface Goals {
  displayName: string
  goals: string
  equipment: string
  sex: '' | 'male' | 'female'
  birthDate: string
  level: ClientLevel
}

const toGoals = (c: ClientDoc): Goals => ({
  displayName: c.displayName,
  goals: c.goals,
  equipment: c.equipment,
  sex: c.sex ?? '',
  birthDate: c.birthDate ?? '',
  level: c.level ?? '',
})

/** Perfil de quien entrena por su cuenta: sus datos y objetivos, sus medidas y la descarga de sus datos. */
export function IndependentProfile() {
  const state = useAuth()
  if (state.status !== 'independent') return null
  const { user, profile, client } = state
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Perfil</h1>
      <Card>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
          <dt className="text-faint">Email</dt>
          <dd className="break-all">{profile.email}</dd>
          <dt className="text-faint">Modalidad</dt>
          <dd>Entrenamiento independiente</dd>
          <dt className="text-faint">Desde</dt>
          <dd>{formatDate(client?.startDate)}</dd>
        </dl>
      </Card>
      {client ? (
        <>
          <GoalsCard uid={user.uid} client={client} />
          <MeasurementsPanel client={{ ...client, id: user.uid }} trainerId={user.uid} as="self" />
        </>
      ) : (
        <Notice tone="error">No se ha podido cargar tu ficha. Revisa tu conexión.</Notice>
      )}
      <ExportCard scope="independent" uid={user.uid} />
      <RestoreCard scope="independent" uid={user.uid} />
      <Button variant="secondary" size="lg" block onClick={() => logout()}>
        Cerrar sesión
      </Button>
    </div>
  )
}

function GoalsCard({ uid, client }: { uid: string; client: ClientDoc }) {
  const original = toGoals(client)
  const [f, setF] = useState<Goals>(original)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const dirty = (Object.keys(f) as (keyof Goals)[]).some((k) => f[k] !== original[k])
  const age = f.birthDate ? ageAt(f.birthDate, todayISO()) : null
  const set = <K extends keyof Goals>(k: K, v: Goals[K]) => setF((x) => ({ ...x, [k]: v }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!f.displayName.trim()) return
    setBusy(true)
    setMessage(null)
    try {
      await updateDoc(doc(db, 'clients', uid), {
        displayName: f.displayName.trim(),
        goals: f.goals.trim(),
        equipment: f.equipment.trim(),
        sex: f.sex,
        birthDate: f.birthDate,
        level: f.level,
        updatedAt: serverTimestamp(),
      })
      setMessage({ tone: 'success', text: 'Guardado.' })
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-bold">Mis datos y objetivos</h2>
          <p className="mt-1 text-sm text-muted">Te sirven para seguir tus objetivos y para calcular el % de grasa de tus medidas.</p>
        </div>
        <Field label="Nombre y apellidos" value={f.displayName} maxLength={80} onChange={(e) => set('displayName', e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label="Fecha de nacimiento"
            type="date"
            min="1900-01-01"
            max={todayISO()}
            value={f.birthDate}
            hint={age != null ? `${age} años` : undefined}
            onChange={(e) => set('birthDate', e.target.value)}
          />
          <Select label="Sexo" value={f.sex} onChange={(v) => set('sex', v as Goals['sex'])} options={SEX_OPTIONS} />
          <Select label="Nivel" value={f.level} onChange={(v) => set('level', v as ClientLevel)} options={LEVEL_OPTIONS} />
        </div>
        <TextArea label="Objetivos" value={f.goals} maxLength={2000} placeholder="Qué quieres conseguir y para cuándo" onChange={(e) => set('goals', e.target.value)} />
        <TextArea label="Material disponible" value={f.equipment} maxLength={1000} placeholder="Gimnasio completo, mancuernas en casa…" onChange={(e) => set('equipment', e.target.value)} />
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <div>
          <Button type="submit" loading={busy} disabled={!dirty || !f.displayName.trim()}>
            Guardar
          </Button>
        </div>
      </form>
    </Card>
  )
}
