import { useSearchParams } from 'react-router-dom'
import { Select } from '../../components/ui/Select'
import { useAuth } from '../auth/AuthProvider'
import { useTrainerClients } from '../clients/data'
import { AthletePerformance } from './AthletePerformance'

function Header({ subtitle }: { subtitle: string }) {
  return (
    <header>
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">Rendimiento</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Rendimiento deportivo</h1>
      <p className="mt-2 max-w-prose text-muted">{subtitle}</p>
    </header>
  )
}

/** Sección RENDIMIENTO: la misma pantalla para las tres modalidades, cada una con sus permisos. */
export function PerformancePage() {
  const state = useAuth()
  if (state.status === 'trainer') return <TrainerPerformance uid={state.user.uid} name={state.profile.displayName} />
  if (state.status === 'client')
    return (
      <div className="theme-performance flex flex-col gap-6">
        <Header subtitle="Registra tus pruebas y mira cómo evolucionas. Tu entrenador ve tus resultados." />
        <AthletePerformance
          athleteId={state.user.uid}
          trainerId={state.client?.trainerId ?? ''}
          viewerId={state.user.uid}
          camera="client"
          athleteName={state.profile.displayName}
        />
      </div>
    )
  if (state.status === 'independent')
    return (
      <div className="theme-performance flex flex-col gap-6">
        <Header subtitle="Registra tus pruebas y mira cómo evolucionas. Tus resultados solo los ves tú." />
        <AthletePerformance athleteId={state.user.uid} trainerId={state.user.uid} viewerId={state.user.uid} camera="self" athleteName={state.profile.displayName} />
      </div>
    )
  return null
}

function TrainerPerformance({ uid, name }: { uid: string; name: string }) {
  const clients = useTrainerClients(uid)
  const [params, setParams] = useSearchParams()
  const linked = clients.data.filter((c) => c.status !== 'archived')
  const selected = params.get('cliente') ?? ''
  const client = linked.find((c) => c.id === selected)

  return (
    <div className="theme-performance flex flex-col gap-6">
      <Header subtitle="Evalúa a tus clientes vinculados o registra tus propias pruebas. Cada persona tiene sus datos por separado." />
      <Select
        label="De quién"
        value={client ? client.id : ''}
        onChange={(v) => setParams(v ? { cliente: v } : {}, { replace: true })}
        options={[['', `Yo (${name})`], ...linked.map((c) => [c.id, c.displayName] as [string, string])]}
        className="max-w-sm"
      />
      {client ? (
        <AthletePerformance
          key={client.id}
          athleteId={client.id}
          trainerId={uid}
          viewerId={uid}
          queryTrainerId={uid}
          camera="trainer"
          athleteName={client.displayName}
        />
      ) : (
        <AthletePerformance key="me" athleteId={uid} trainerId={uid} viewerId={uid} camera={null} athleteName="" />
      )}
    </div>
  )
}
