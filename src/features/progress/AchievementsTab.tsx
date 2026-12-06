import { useMemo } from 'react'
import { Card } from '../../components/ui/Card'
import { Icon, type IconName } from '../../components/ui/Icon'
import { GROUPS, computeAchievements, type Achievement, type AchievementGroup, type Tier } from '../../lib/achievements'
import type { ProgressContext, ProgressData } from './derive'
import { ProgressBar, fmtISO, num } from './ui'

const TIER: Record<Tier, { label: string; ring: string; fill: string }> = {
  bronze: { label: 'Bronce', ring: 'ring-[#c98a55]/70', fill: 'bg-[#c98a55]/20 text-[#e0a676]' },
  silver: { label: 'Plata', ring: 'ring-[#c9d1dc]/70', fill: 'bg-[#c9d1dc]/15 text-[#dbe2ea]' },
  gold: { label: 'Oro', ring: 'ring-[#f2c14e]/80', fill: 'bg-[#f2c14e]/20 text-[#f5cf6e]' },
}

const GROUP_ICON: Record<AchievementGroup, IconName> = {
  constancia: 'calendar',
  fuerza: 'dumbbell',
  rendimiento: 'activity',
  cuerpo: 'scale',
  objetivos: 'target',
}

/** LOGROS: medallas por constancia, fuerza, rendimiento, medidas y objetivos, con racha y récords personales. */
export function AchievementsTab({ data, ctx }: { data: ProgressData; ctx: ProgressContext }) {
  const a = useMemo(() => computeAchievements(data), [data])
  const groups = GROUPS.filter((g) => ctx.training || (g.key !== 'constancia' && g.key !== 'fuerza'))
  const visible = a.list.filter((x) => groups.some((g) => g.key === x.group))
  const unlocked = visible.filter((x) => x.unlocked).length
  const you = ctx.you

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Resumen de logros" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon="target" label="Logros conseguidos" value={`${unlocked} de ${visible.length}`} />
        {ctx.training && (
          <>
            <Stat icon="bolt" label="Racha actual" value={`${a.streak} ${a.streak === 1 ? 'semana' : 'semanas'}`} note="seguidas entrenando" highlight={a.streak > 0} />
            <Stat icon="calendar" label="Mejor racha" value={`${a.bestStreak} ${a.bestStreak === 1 ? 'semana' : 'semanas'}`} />
            <Stat icon="dumbbell" label="Récords personales" value={num(a.records.length)} note={a.records.some((r) => r.recent) ? 'con alguno nuevo este mes' : 'ejercicios con marca'} />
          </>
        )}
      </section>

      {ctx.training && a.records.length > 0 && (
        <Card className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-bold">Récords personales</h2>
          <p className="-mt-2 text-sm text-muted">Mejor serie de cada ejercicio, según su 1RM estimado. Se actualizan solos al entrenar.</p>
          <ul className="flex flex-col divide-y divide-line">
            {a.records.slice(0, 10).map((r) => (
              <li key={r.name} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-medium">
                    {r.name}
                    {r.recent && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">Nuevo</span>}
                  </span>
                  <span className="block text-xs text-faint">
                    {r.best} · {fmtISO(r.date)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-lg font-bold tabular-nums">{num(r.e1rm, 1)} kg</span>
                  <span className="block text-[11px] text-faint">1RM estimado</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {groups.map((g) => (
        <section key={g.key} className="flex flex-col gap-3" aria-labelledby={`logros-${g.key}`}>
          <h2 id={`logros-${g.key}`} className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.12em] text-muted">
            <Icon name={GROUP_ICON[g.key]} size={16} className="text-accent" /> {g.label}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible
              .filter((x) => x.group === g.key)
              .map((x) => (
                <Medal key={x.key} a={x} icon={GROUP_ICON[g.key]} />
              ))}
          </ul>
        </section>
      ))}

      <p className="text-xs text-faint">
        {you ? 'Tus logros' : 'Sus logros'} se calculan con los datos registrados en la app. Si se borra un entrenamiento o una medida, se recalculan.
      </p>
    </div>
  )
}

function Stat({ icon, label, value, note, highlight }: { icon: IconName; label: string; value: string; note?: string; highlight?: boolean }) {
  return (
    <div className={`flex flex-col gap-1 rounded-[var(--radius-card)] border p-4 ${highlight ? 'border-accent/40 bg-gradient-to-br from-accent/20 via-card to-card' : 'border-line bg-card'}`}>
      <span className="flex items-center justify-between text-sm text-muted">
        {label}
        <Icon name={icon} size={16} className="text-accent" />
      </span>
      <span className="font-display text-2xl font-extrabold tabular-nums">{value}</span>
      {note && <span className="text-xs text-faint">{note}</span>}
    </div>
  )
}

function Medal({ a, icon }: { a: Achievement; icon: IconName }) {
  const t = TIER[a.tier]
  return (
    <li className={`flex items-center gap-3 rounded-[var(--radius-card)] border p-4 ${a.unlocked ? 'border-line bg-card' : 'border-dashed border-line bg-transparent'}`}>
      <span
        className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ring-2 ${a.unlocked ? `${t.ring} ${t.fill}` : 'bg-raised text-faint ring-line'}`}
        aria-hidden="true"
      >
        <Icon name={a.unlocked ? icon : 'target'} size={22} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={`font-semibold ${a.unlocked ? '' : 'text-muted'}`}>{a.title}</span>
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-faint">{t.label}</span>
        </span>
        {a.unlocked ? (
          <span className="text-xs text-faint">{a.date ? `Conseguido el ${fmtISO(a.date)}` : 'Conseguido'}</span>
        ) : (
          <>
            <span className="text-xs text-faint">{a.how}</span>
            <ProgressBar value={a.value / a.target} />
            <span className="sr-only">
              {num(a.value)} de {num(a.target)}
            </span>
          </>
        )}
      </span>
    </li>
  )
}
