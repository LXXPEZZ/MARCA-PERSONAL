import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card, Eyebrow } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { greeting, todayLabel } from '../../lib/dates'
import { useTrainer } from '../auth/AuthProvider'
import { ExportCard } from '../backup/ExportCard'
import { usePendingInvites, useTrainerClients } from '../clients/data'

function Stat({ label, value, loading, hint }: { label: string; value: number; loading: boolean; hint?: string }) {
  return (
    <Card className="flex flex-col gap-2">
      <p className="text-sm text-muted">{label}</p>
      <p className="tabular font-display text-4xl font-extrabold">{loading ? '–' : value}</p>
      {hint && <p className="text-xs text-faint">{hint}</p>}
    </Card>
  )
}

export function TrainerHome() {
  const { user, profile } = useTrainer()
  const clients = useTrainerClients(user.uid)
  const invites = usePendingInvites(user.uid)
  const active = clients.data.filter((c) => c.status === 'active').length
  const disabled = clients.data.filter((c) => c.status === 'disabled').length
  const firstName = profile.displayName.split(' ')[0]

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="text-sm text-faint">{todayLabel()}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {greeting()}, {firstName}
        </h1>
      </header>

      <section className="grid gap-4 sm:grid-cols-3" aria-label="Resumen">
        <Stat label="Clientes activos" value={active} loading={clients.loading} />
        <Stat label="Invitaciones pendientes" value={invites.data.length} loading={invites.loading} hint="Esperando a que creen su cuenta" />
        <Stat label="Accesos desactivados" value={disabled} loading={clients.loading} />
      </section>

      {!clients.loading && clients.data.length === 0 && (
        <Card className="flex flex-col gap-4 border-accent/30 bg-accent-soft sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Eyebrow>Primer paso</Eyebrow>
            <h2 className="mt-2 text-xl font-bold">Invita a tu primer cliente</h2>
            <p className="mt-1 text-sm text-muted">Le enviarás un enlace por WhatsApp para que cree su cuenta en un minuto.</p>
          </div>
          <Link to="/entrenador/clientes?invitar=1">
            <Button>
              <Icon name="plus" size={18} />
              Invitar cliente
            </Button>
          </Link>
        </Card>
      )}

      <ExportCard scope="trainer" uid={user.uid} />
    </div>
  )
}
