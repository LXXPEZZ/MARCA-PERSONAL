import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { computeAchievements, nextAchievement } from '../../lib/achievements'
import type { SessionDoc, WithId } from '../../lib/types'

/**
 * En «Hoy»: racha de semanas, récord nuevo del mes y el próximo logro de constancia o fuerza.
 * Solo usa los entrenamientos que «Hoy» ya tiene cargados (sin lecturas extra).
 */
export function StreakCard({ sessions, base }: { sessions: WithId<SessionDoc>[]; base: string }) {
  const a = useMemo(() => computeAchievements({ sessions, measurements: [], tests: [], goals: [] }), [sessions])
  const next = nextAchievement(a.list.filter((x) => x.group === 'constancia' || x.group === 'fuerza'))
  const record = a.records.find((r) => r.recent)
  if (!sessions.some((s) => s.status === 'completed')) return null

  return (
    <Link to={`${base}/progreso?vista=logros`} className="block">
      <Card className="flex items-center gap-4 transition-colors hover:border-accent/60">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Icon name="bolt" size={24} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-display text-lg font-bold">
            {a.streak > 0 ? `Racha de ${a.streak} ${a.streak === 1 ? 'semana' : 'semanas'}` : 'Empieza una racha esta semana'}
          </span>
          <span className="text-sm text-muted">
            {record
              ? `Récord nuevo: ${record.name}, ${record.best}.`
              : next
                ? `Próximo logro: ${next.title} (${Math.round(next.value).toLocaleString('es-ES')} de ${next.target.toLocaleString('es-ES')}).`
                : '¡Tienes todos los logros de constancia y fuerza!'}
          </span>
        </span>
        <Icon name="back" size={18} className="rotate-180 text-faint" />
      </Card>
    </Link>
  )
}
