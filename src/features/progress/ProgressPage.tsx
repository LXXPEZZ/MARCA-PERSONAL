import { useSearchParams } from 'react-router-dom'
import { Select } from '../../components/ui/Select'
import type { ClientDoc, WithId } from '../../lib/types'
import { useAuth } from '../auth/AuthProvider'
import { useClientIntake, useTrainerClients } from '../clients/data'
import { MeasurementsPanel } from '../measurements/MeasurementsPanel'
import { ProgressView } from './ProgressView'

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header>
      <p className="text-[11px] font-semibold tracking-[0.2em] text-accent uppercase">Seguimiento</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-2 max-w-prose text-muted">{subtitle}</p>
    </header>
  )
}

/** MI PROGRESO para las tres modalidades. Cada una ve sus datos; el entrenador, además, los de sus clientes vinculados. */
export function ProgressPage() {
  const state = useAuth()
  if (state.status === 'client') {
    const sex = state.intake?.sex || state.client?.sex || null
    const birthDate = state.intake?.birthDate || state.client?.birthDate || ''
    return (
      <div className="flex flex-col gap-6">
        <Header title="Mi progreso" subtitle="Tu evolución física, tu actividad y tu rendimiento con tus datos reales. Tu entrenador ve lo mismo." />
        <ProgressView
          name={state.profile.displayName}
          sex={sex}
          birthDate={birthDate}
          ctx={{
            athleteId: state.user.uid,
            coachId: state.client?.trainerId ?? '',
            viewerId: state.user.uid,
            training: true,
            measureLink: '/cliente/perfil',
            perfLink: '/cliente/rendimiento',
            you: true,
          }}
        />
      </div>
    )
  }
  if (state.status === 'independent') {
    return (
      <div className="flex flex-col gap-6">
        <Header title="Mi progreso" subtitle="Tu evolución física, tu actividad y tu rendimiento con tus datos reales. Solo lo ves tú." />
        <ProgressView
          name={state.profile.displayName}
          sex={state.client?.sex || null}
          birthDate={state.client?.birthDate || ''}
          ctx={{
            athleteId: state.user.uid,
            coachId: state.user.uid,
            viewerId: state.user.uid,
            training: true,
            measureLink: '/independiente/perfil',
            perfLink: '/independiente/rendimiento',
            you: true,
          }}
        />
      </div>
    )
  }
  if (state.status === 'trainer') return <TrainerProgress uid={state.user.uid} name={state.profile.displayName} />
  return null
}

function TrainerProgress({ uid, name }: { uid: string; name: string }) {
  const clients = useTrainerClients(uid)
  const [params, setParams] = useSearchParams()
  const linked = clients.data.filter((c) => c.status !== 'archived')
  const client = linked.find((c) => c.id === params.get('cliente'))

  return (
    <div className="flex flex-col gap-6">
      <Header
        title={client ? `Progreso de ${client.displayName.split(' ')[0]}` : 'Mi progreso'}
        subtitle={client ? 'Su evolución física, su actividad y su rendimiento, con sus datos reales.' : 'Tu progreso personal (medidas, rendimiento y objetivos) o el de tus clientes vinculados.'}
      />
      <Select
        label="De quién"
        value={client ? client.id : ''}
        onChange={(v) =>
          setParams(
            (p) => {
              const n = new URLSearchParams(p)
              if (v) n.set('cliente', v)
              else n.delete('cliente')
              return n
            },
            { replace: true },
          )
        }
        options={[['', `Yo (${name})`], ...linked.map((c) => [c.id, c.displayName] as [string, string])]}
        className="max-w-sm"
      />
      {client ? <ClientProgress key={client.id} client={client} trainerId={uid} coach={name} /> : <SelfProgress key="me" uid={uid} name={name} />}
    </div>
  )
}

function ClientProgress({ client, trainerId, coach }: { client: WithId<ClientDoc>; trainerId: string; coach: string }) {
  const intake = useClientIntake(client.id)
  return (
    <ProgressView
      name={client.displayName}
      coach={coach}
      sex={intake.data?.sex || client.sex || null}
      birthDate={intake.data?.birthDate || client.birthDate || ''}
      ctx={{
        athleteId: client.id,
        coachId: trainerId,
        viewerId: trainerId,
        queryTrainerId: trainerId,
        training: true,
        measureLink: `/entrenador/clientes/${client.id}`,
        perfLink: `/entrenador/rendimiento?cliente=${client.id}`,
        you: false,
      }}
    />
  )
}

/** El entrenador para sí mismo: no tiene ficha de cliente, así que sus medidas se registran aquí mismo. */
function SelfProgress({ uid, name }: { uid: string; name: string }) {
  const me = { id: uid, trainerId: uid, displayName: name, sex: '', birthDate: '' } as unknown as WithId<ClientDoc>
  return (
    <ProgressView
      name={name}
      sex={null}
      birthDate=""
      measurePanel={
        <MeasurementsPanel
          client={me}
          trainerId={uid}
          as="self"
          viewerId={uid}
          fatHint="El % de grasa con pliegues necesita sexo y edad, que no se piden a los entrenadores. Puedes apuntar el de una báscula de bioimpedancia."
        />
      }
      ctx={{ athleteId: uid, coachId: uid, viewerId: uid, training: false, perfLink: '/entrenador/rendimiento', you: true }}
    />
  )
}
