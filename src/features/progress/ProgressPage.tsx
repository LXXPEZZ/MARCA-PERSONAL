import { Link, useParams } from 'react-router-dom'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { useAuth, useTrainer } from '../auth/AuthProvider'
import { useClientDoc, useClientIntake } from '../clients/data'
import { ProgressView } from './ProgressView'

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header>
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">Seguimiento</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-2 max-w-prose text-muted">{subtitle}</p>
    </header>
  )
}

/** Sección PROGRESO del cliente y del independiente: sus propios datos. */
export function ProgressPage() {
  const state = useAuth()
  if (state.status === 'client') {
    const sex = state.intake?.sex || state.client?.sex || null
    const birthDate = state.intake?.birthDate || state.client?.birthDate || ''
    return (
      <div className="flex flex-col gap-6">
        <Header title="Mi progreso" subtitle="Tu constancia, tu carga de entrenamiento, tu fuerza y tus medidas a lo largo del tiempo. Tu entrenador ve lo mismo." />
        <ProgressView athleteId={state.user.uid} sex={sex} birthDate={birthDate} measureHint="Puedes apuntarlas en Perfil, o te las tomará tu entrenador." />
      </div>
    )
  }
  if (state.status === 'independent') {
    return (
      <div className="flex flex-col gap-6">
        <Header title="Mi progreso" subtitle="Tu constancia, tu carga de entrenamiento, tu fuerza y tus medidas a lo largo del tiempo. Solo lo ves tú." />
        <ProgressView
          athleteId={state.user.uid}
          sex={state.client?.sex || null}
          birthDate={state.client?.birthDate || ''}
          measureHint="Puedes apuntarlas en Perfil."
        />
      </div>
    )
  }
  return null
}

/** El entrenador mira el progreso de uno de sus clientes. */
export function ClientProgressPage() {
  const { clientId = '' } = useParams()
  const { user } = useTrainer()
  const { data: client, loading, error } = useClientDoc(clientId)
  const intake = useClientIntake(clientId)

  if (loading || intake.loading) {
    return (
      <div className="py-10 text-accent">
        <Spinner label="Cargando…" />
      </div>
    )
  }
  if (error || !client || client.trainerId !== user.uid) return <Notice tone="error">No encontramos esta ficha o no tienes acceso a ella.</Notice>

  return (
    <div className="flex flex-col gap-6">
      <Link to={`/entrenador/clientes/${client.id}`} className="inline-flex items-center gap-1 self-start text-sm text-muted hover:text-fg">
        <Icon name="back" size={18} />
        {client.displayName}
      </Link>
      <Header title={`Progreso de ${client.displayName.split(' ')[0]}`} subtitle="Constancia, carga semanal, fuerza por ejercicio, medidas y sensaciones, a partir de sus entrenamientos y medidas." />
      <ProgressView
        athleteId={client.id}
        trainerId={user.uid}
        sex={intake.data?.sex || client.sex || null}
        birthDate={intake.data?.birthDate || client.birthDate || ''}
        measureHint="Puedes apuntarlas desde su ficha."
      />
    </div>
  )
}
