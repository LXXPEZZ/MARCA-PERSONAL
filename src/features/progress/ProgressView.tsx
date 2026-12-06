import { useMemo, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card } from '../../components/ui/Card'
import { Icon, type IconName } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import type { Sex } from '../../lib/bodycomp'
import { TEST_BY_KEY, formatValue } from '../../lib/performance'
import { PERIODS, evaluationDates, inPeriod, sessionsInPeriod, type PeriodKey } from '../../lib/progress'
import { personalRecords } from '../../lib/achievements'
import { useMeasurements } from '../measurements/data'
import { usePerformanceTests } from '../performance/data'
import { useSessions } from '../workout/data'
import { useGoals } from './data'
import { allPerfSeries, bodyPoints, seriesName, type ProgressContext, type ProgressData } from './derive'
import { GoalsTab, decimalsOf, goalState } from './GoalsTab'
import { PerformanceTab } from './PerformanceTab'
import { AchievementsTab } from './AchievementsTab'
import { PhotosTab } from './PhotosTab'
import { PhysicalTab } from './PhysicalTab'
import { ReportTab } from './ReportTab'
import { TrainingTab } from './TrainingTab'
import { DeltaText, ProgressBar, Segmented, SectionTitle, fmtISO, num, trendOf } from './ui'

type Tab = 'resumen' | 'fisico' | 'fotos' | 'entrenamiento' | 'rendimiento' | 'objetivos' | 'logros' | 'informe'
const TABS: { key: Tab; label: string; icon: IconName }[] = [
  // Orden por uso: lo que se mira cada semana primero; fotos, logros e informe al final.
  { key: 'resumen', label: 'Resumen', icon: 'home' },
  { key: 'entrenamiento', label: 'Entrenamiento', icon: 'calendar' },
  { key: 'rendimiento', label: 'Rendimiento', icon: 'activity' },
  { key: 'fisico', label: 'Físico', icon: 'scale' },
  { key: 'objetivos', label: 'Objetivos', icon: 'target' },
  { key: 'fotos', label: 'Fotos', icon: 'user' },
  { key: 'logros', label: 'Logros', icon: 'bolt' },
  { key: 'informe', label: 'Informe', icon: 'clipboard' },
]
const NEVER: never[] = []

/**
 * MI PROGRESO: dashboard de una persona con sus datos reales (mediciones, entrenamientos, pruebas de RENDIMIENTO y objetivos).
 * Todo se lee en vivo, así que las gráficas se actualizan solas al registrar algo nuevo.
 */
export function ProgressView({
  ctx,
  sex,
  birthDate,
  measurePanel,
  name,
  coach,
}: {
  ctx: ProgressContext
  sex: Sex | null
  birthDate: string
  measurePanel?: ReactNode
  /** Para el informe: de quién es y quién lo entrena. */
  name: string
  coach?: string
}) {
  const [params, setParams] = useSearchParams()
  const tab = (TABS.find((t) => t.key === params.get('vista'))?.key ?? 'resumen') as Tab
  const period = (PERIODS.find((p) => p.key === params.get('periodo'))?.key ?? '3m') as PeriodKey
  const set = (k: string, v: string) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.set(k, v)
        return n
      },
      { replace: true },
    )

  // El entrenador para sí mismo no tiene entrenamientos: no se consultan.
  const sessions = useSessions(ctx.training ? ctx.athleteId : '', ctx.queryTrainerId)
  const measurements = useMeasurements(ctx.athleteId, ctx.queryTrainerId)
  const tests = usePerformanceTests(ctx.athleteId, ctx.queryTrainerId)
  const goals = useGoals(ctx.athleteId, ctx.queryTrainerId)

  const data: ProgressData = useMemo(
    () => ({
      sessions: ctx.training ? sessions.data : NEVER,
      measurements: measurements.data,
      tests: tests.data,
      goals: goals.data,
      sex,
      birthDate,
    }),
    [ctx.training, sessions.data, measurements.data, tests.data, goals.data, sex, birthDate],
  )
  const series = useMemo(() => allPerfSeries(data.tests), [data.tests])

  const loading = (ctx.training && sessions.loading) || measurements.loading || tests.loading || goals.loading
  const error = (ctx.training && sessions.error) || measurements.error || tests.error || goals.error

  return (
    <div className="flex flex-col gap-5">
      <div className="sticky top-0 z-20 -mx-4 flex flex-col gap-3 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <nav className="-mx-1 overflow-x-auto px-1" aria-label="Apartados de progreso">
          <div className="flex w-max gap-1">
            {TABS.map((t) => {
              const active = t.key === tab
              return (
                <button
                  key={t.key}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => set('vista', t.key)}
                  className={`flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                    active ? 'bg-card text-fg ring-1 ring-line' : 'text-muted hover:text-fg'
                  }`}
                >
                  <Icon name={t.icon} size={17} className={active ? 'text-accent' : ''} />
                  {t.label}
                </button>
              )
            })}
          </div>
        </nav>
        {tab !== 'objetivos' && tab !== 'logros' && tab !== 'fotos' && <Segmented label="Periodo" value={period} onChange={(v) => set('periodo', v)} options={PERIODS} size="sm" />}
      </div>

      {error ? (
        <Notice tone="error">No se pudo cargar el progreso. Revisa la conexión y vuelve a intentarlo.</Notice>
      ) : loading ? (
        <div className="py-12 text-accent">
          <Spinner label="Cargando progreso…" />
        </div>
      ) : tab === 'fisico' ? (
        <PhysicalTab data={data} ctx={ctx} period={period} measurePanel={measurePanel} />
      ) : tab === 'entrenamiento' ? (
        <TrainingTab data={data} ctx={ctx} period={period} />
      ) : tab === 'rendimiento' ? (
        <PerformanceTab data={data} ctx={ctx} period={period} />
      ) : tab === 'fotos' ? (
        <PhotosTab ctx={ctx} />
      ) : tab === 'logros' ? (
        <AchievementsTab data={data} ctx={ctx} />
      ) : tab === 'informe' ? (
        <ReportTab data={data} ctx={ctx} period={period} series={series} name={name} coach={coach} />
      ) : tab === 'objetivos' ? (
        <GoalsTab data={data} ctx={ctx} series={series} />
      ) : (
        <Summary data={data} ctx={ctx} period={period} series={series} go={(t) => set('vista', t)} />
      )}
    </div>
  )
}

function Tile({ icon, label, children, onClick, highlight }: { icon: IconName; label: string; children: ReactNode; onClick: () => void; highlight?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex min-h-40 flex-col gap-2 rounded-[var(--radius-card)] border p-4 text-left transition-colors sm:p-5 animate-enter ${
        highlight ? 'border-accent/40 bg-gradient-to-br from-accent/25 via-card to-card hover:border-accent' : 'border-line bg-card hover:border-accent/50'
      }`}
    >
      <span className="flex items-center justify-between gap-2 text-sm font-medium text-muted">
        {label}
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${highlight ? 'bg-accent text-white' : 'bg-accent-soft text-accent'}`}>
          <Icon name={icon} size={16} />
        </span>
      </span>
      {children}
    </button>
  )
}

function Summary({ data, ctx, period, series, go }: { data: ProgressData; ctx: ProgressContext; period: PeriodKey; series: ReturnType<typeof allPerfSeries>; go: (t: Tab) => void }) {
  const periodLabel = PERIODS.find((p) => p.key === period)!.label
  const weight = bodyPoints(data, 'weight')
  const w = weight[weight.length - 1]
  const wPrev = weight[weight.length - 2]
  const s = sessionsInPeriod(data.sessions, period)
  const testsIn = data.tests.filter((t) => inPeriod(t.date, period))
  const dates = evaluationDates(data.tests)
  const lastEval = dates[dates.length - 1]
  const active = data.goals.filter((g) => g.status === 'active')
  const completed = data.goals.filter((g) => g.status === 'completed').length
  const states = active.map((g) => ({ g, ...goalState(g, data, series) }))
  const withProgress = states.filter((x) => x.progress != null)
  const avg = withProgress.length ? withProgress.reduce((a, x) => a + x.progress!, 0) / withProgress.length : null
  const records = personalRecords(data.sessions).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
  const recent = [...data.tests].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
  const big = 'font-display text-3xl font-extrabold tabular-nums'

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile icon="scale" label="Peso actual" onClick={() => go('fisico')} highlight>
          {w ? (
            <>
              <span className={big}>
                {num(w.value, 1)} <span className="text-base font-semibold text-muted">kg</span>
              </span>
              <span className="text-xs text-faint">{fmtISO(w.date)}</span>
              <span className="mt-auto text-xs">
                {wPrev ? (
                  <>
                    <DeltaText diff={w.value - wPrev.value} unit="kg" decimals={1} trend={trendOf(w.value - wPrev.value, null, 1)} showPct={false} />
                    <span className="text-faint"> vs. anterior</span>
                  </>
                ) : (
                  <span className="text-faint">Primer registro</span>
                )}
              </span>
            </>
          ) : (
            <span className="text-sm text-faint">Sin registros de peso</span>
          )}
        </Tile>
        <Tile icon="calendar" label="Entrenamientos" onClick={() => go('entrenamiento')}>
          {ctx.training ? (
            <>
              <span className={big}>{num(s.now)}</span>
              <span className="text-xs text-faint">{period === 'all' ? 'En todo el historial' : `Últimos ${periodLabel}`}</span>
              <span className="mt-auto text-xs">
                {s.before == null ? (
                  <span className="text-faint">Terminados</span>
                ) : (
                  <>
                    <DeltaText diff={s.now - s.before} unit="" decimals={0} trend={trendOf(s.now - s.before, true, 0)} showPct={false} />
                    <span className="text-faint"> vs. periodo anterior ({s.before})</span>
                  </>
                )}
              </span>
            </>
          ) : (
            <span className="text-sm text-faint">No registras entrenamientos en la app</span>
          )}
        </Tile>
        <Tile icon="activity" label="Pruebas de rendimiento" onClick={() => go('rendimiento')}>
          <span className={big}>{num(testsIn.length)}</span>
          <span className="text-xs text-faint">{period === 'all' ? 'En todo el historial' : `Últimos ${periodLabel}`}</span>
          <span className="mt-auto text-xs text-faint">{lastEval ? `Última evaluación: ${fmtISO(lastEval)}` : 'Ninguna evaluación todavía'}</span>
        </Tile>
        <Tile icon="target" label="Objetivos" onClick={() => go('objetivos')}>
          <span className={big}>
            {num(active.length)} <span className="text-base font-semibold text-muted">{active.length === 1 ? 'activo' : 'activos'}</span>
          </span>
          <span className="text-xs text-faint">
            {completed} {completed === 1 ? 'completado' : 'completados'}
          </span>
          <span className="mt-auto flex flex-col gap-1.5 text-xs text-faint">
            {avg != null ? (
              <>
                Progreso medio: {Math.round(avg * 100)} %
                <ProgressBar value={avg} />
              </>
            ) : (
              'Sin objetivos con datos'
            )}
          </span>
        </Tile>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 animate-enter">
          <SectionTitle icon="dumbbell" title="Récords de fuerza" text="Mejor serie de cada ejercicio según su 1RM estimado. Los más recientes primero." />
          {records.length ? (
            <ul className="flex flex-col divide-y divide-line">
              {records.map((r) => (
                <li key={r.name} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{r.name}</span>
                    <span className="block text-xs text-faint tabular-nums">
                      {r.best} · {fmtISO(r.date)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-display font-bold tabular-nums">{num(r.e1rm, 1)} kg</span>
                    <span className="block text-xs text-faint">1RM estimado</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-faint">Aún no hay récords. Aparecen cuando superas tu mejor serie en un ejercicio.</p>
          )}
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-4 animate-enter">
            <SectionTitle icon="target" title="Objetivos activos" />
            {states.length ? (
              <ul className="flex flex-col gap-4">
                {states.slice(0, 4).map(({ g, value, progress, reached }) => (
                  <li key={g.id} className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{g.title}</span>
                      <span className={`shrink-0 tabular-nums ${reached ? 'text-success' : 'text-muted'}`}>
                        {value != null ? `${num(value, decimalsOf(g))} / ${num(g.targetValue, decimalsOf(g))} ${g.unit}` : 'Sin datos'}
                      </span>
                    </div>
                    <ProgressBar value={progress ?? 0} done={reached} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-faint">Sin objetivos activos. Créalos en la pestaña Objetivos.</p>
            )}
          </Card>

          <Card className="flex flex-col gap-3 animate-enter">
            <SectionTitle icon="history" title="Últimas pruebas" />
            {recent.length ? (
              <ul className="flex flex-col divide-y divide-line">
                {recent.map((r) => {
                  const t = TEST_BY_KEY.get(r.test)
                  return (
                    <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{seriesName({ test: r.test, label: t?.label ? r.label : '' })}</span>
                        <span className="text-xs text-faint">{fmtISO(r.date)}</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">
                        {t ? `${formatValue(r.value, t.decimals)} ${t.unit}` : r.value}
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-sm text-faint">Sin pruebas registradas.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
