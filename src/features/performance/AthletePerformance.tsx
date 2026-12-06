import { useMemo, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import { db } from '../../lib/firebase'
import {
  CATEGORIES,
  TEST_BY_KEY,
  addPerformanceTest,
  asymmetry,
  change,
  chronological,
  formatValue,
  removePerformanceTest,
  statsOf,
  testsOf,
  updatePerformanceTest,
  type CategoryKey,
  type PerfTest,
} from '../../lib/performance'
import type { PerformanceTestDoc, WithId } from '../../lib/types'
import { JumpSection } from '../jump/JumpSection'
import { VelocitySection } from '../jump/VelocitySection'
import { formatISODate } from '../measurements/MeasurementCard'
import { usePerformanceTests } from './data'
import { LineChart } from '../../components/charts/LineChart'
import { PerformanceForm } from './PerformanceForm'
import { PerformanceCompare } from './PerformanceCompare'

type Result = WithId<PerformanceTestDoc>

function Change({ test, from, to }: { test: PerfTest; from: number; to: number }) {
  const c = change(test, from, to)
  if (c.same) return <span className="text-faint">=</span>
  return (
    <span className={`inline-flex items-center gap-0.5 tabular-nums ${c.better ? 'text-success' : 'text-danger'}`}>
      <Icon name={c.diff > 0 ? 'up' : 'down'} size={14} />
      {formatValue(Math.abs(c.diff), test.decimals)}
      {c.pct != null && <span className="text-faint"> ({formatValue(Math.abs(c.pct), 1)} %)</span>}
      <span className="sr-only">{c.better ? 'mejora' : 'empeora'}</span>
    </span>
  )
}

/** Clave de agrupación: en fuerza, cada ejercicio es una serie distinta (no se mezcla sentadilla con press banca). */
const groupKey = (test: PerfTest, r: Result) => (test.label?.required ? r.label.trim().toLowerCase() : '')

/**
 * Rendimiento de una persona: resumen, categorías, evolución, comparativas e historial.
 * La usan el cliente y el independiente (sus propios datos) y el entrenador (los de un cliente vinculado, o los suyos).
 */
export function AthletePerformance({
  athleteId,
  trainerId,
  viewerId,
  queryTrainerId,
  camera,
  athleteName,
}: {
  athleteId: string
  /** Quién más verá lo que se registre: su entrenador, o él mismo. */
  trainerId: string
  viewerId: string
  /** El entrenador que mira a un cliente pasa su uid (lo exigen las reglas). */
  queryTrainerId?: string
  /** Mediciones con cámara (saltos y velocidad de la barra). null si no aplican (el entrenador para sí mismo). */
  camera: 'trainer' | 'client' | 'self' | null
  athleteName: string
}) {
  const list = usePerformanceTests(athleteId, queryTrainerId)
  const [category, setCategory] = useState<CategoryKey>('strength')
  const [openTest, setOpenTest] = useState<string | null>(null)
  const [adding, setAdding] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const byTest = useMemo(() => {
    const m = new Map<string, Result[]>()
    for (const r of list.data) m.set(r.test, [...(m.get(r.test) ?? []), r])
    return m
  }, [list.data])

  const summary = useMemo(() => {
    let improved = 0
    let compared = 0
    for (const [key, rs] of byTest) {
      const test = TEST_BY_KEY.get(key)
      if (!test) continue
      const groups = new Map<string, Result[]>()
      for (const r of rs) groups.set(groupKey(test, r), [...(groups.get(groupKey(test, r)) ?? []), r])
      for (const g of groups.values()) {
        const s = statsOf(test, g)
        if (s?.previous) {
          compared++
          if (change(test, s.previous.value, s.last.value).better) improved++
        }
      }
    }
    const last = list.data.reduce<string>((d, r) => (r.date > d ? r.date : d), '')
    return { total: list.data.length, tests: byTest.size, last, improved, compared }
  }, [byTest, list.data])

  async function save(input: Parameters<typeof addPerformanceTest>[2]) {
    await addPerformanceTest(db, { athleteId, trainerId, createdBy: viewerId }, input)
    setAdding(null)
    setOpenTest(input.test.key)
    setCategory(input.test.category)
    setMessage(`Resultado de ${input.test.name} guardado.`)
  }

  if (list.loading) {
    return (
      <div className="py-8 text-accent">
        <Spinner label="Cargando rendimiento…" />
      </div>
    )
  }
  if (list.error) return <Notice tone="error">No se han podido cargar las pruebas de rendimiento. Revisa tu conexión.</Notice>

  const tests = testsOf(category)
  const open = openTest ? TEST_BY_KEY.get(openTest) : undefined

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Resumen de rendimiento">
        <Stat label="Resultados" value={summary.total} />
        <Stat label="Pruebas distintas" value={summary.tests} />
        <Stat label="Última evaluación" value={summary.last ? formatISODate(summary.last) : '—'} small />
        <Stat label="Mejoran respecto a la anterior" value={summary.compared ? `${summary.improved}/${summary.compared}` : '—'} />
      </section>

      {message && <Notice tone="success">{message}</Notice>}

      {adding ? (
        <Card className="flex flex-col gap-4 border-accent/40">
          <h2 className="text-lg font-bold">Registrar resultado{athleteName ? ` · ${athleteName}` : ''}</h2>
          <PerformanceForm initialTest={adding} onSubmit={save} onCancel={() => setAdding(null)} />
        </Card>
      ) : (
        <div>
          <Button
            onClick={() => {
              setMessage(null)
              setAdding(open?.key ?? tests[0].key)
            }}
          >
            <Icon name="plus" size={18} />
            Registrar prueba
          </Button>
        </div>
      )}

      <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0" role="tablist" aria-label="Categorías">
        <div className="flex w-max gap-2">
          {CATEGORIES.map((c) => {
            const count = list.data.filter((r) => r.category === c.key).length
            const active = c.key === category
            return (
              <button
                key={c.key}
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setCategory(c.key)
                  setOpenTest(null)
                }}
                className={`flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${active ? 'border-accent bg-accent-soft text-fg' : 'border-line text-muted hover:text-fg'}`}
              >
                {c.name}
                {count > 0 && <span className="rounded-full bg-raised px-1.5 text-xs tabular-nums text-muted">{count}</span>}
              </button>
            )
          })}
        </div>
      </div>

      <p className="-mt-3 text-sm text-faint">{CATEGORIES.find((c) => c.key === category)!.text}</p>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tests.map((t) => {
          const rs = byTest.get(t.key) ?? []
          const s = statsOf(t, rs)
          const isOpen = openTest === t.key
          return (
            <li key={t.key}>
              <button
                onClick={() => setOpenTest(isOpen ? null : t.key)}
                aria-expanded={isOpen}
                className={`flex h-full w-full flex-col gap-2 rounded-[var(--radius-card)] border bg-card p-4 text-left transition-colors ${isOpen ? 'border-accent' : 'border-line hover:border-faint'}`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{t.name}</span>
                  <span className="text-xs text-faint">{t.better === 'lower' ? 'menos es mejor' : ''}</span>
                </span>
                {s ? (
                  <>
                    <span className="font-display text-2xl font-extrabold tabular-nums">
                      {formatValue(s.last.value, t.decimals)} <span className="text-sm font-medium text-muted">{t.unit}</span>
                    </span>
                    <span className="flex flex-wrap gap-x-3 text-xs text-muted">
                      <span>{formatISODate(s.last.date)}</span>
                      {s.previous && groupKey(t, s.previous) === groupKey(t, s.last) && <Change test={t} from={s.previous.value} to={s.last.value} />}
                      <span>
                        {s.count} {s.count === 1 ? 'registro' : 'registros'}
                      </span>
                    </span>
                  </>
                ) : (
                  <span className="text-sm text-faint">Sin resultados</span>
                )}
              </button>
            </li>
          )
        })}
      </ul>

      {open && (
        <TestDetail
          key={open.key}
          test={open}
          results={byTest.get(open.key) ?? []}
          viewerId={viewerId}
          canDeleteAll={!!queryTrainerId}
          athleteId={athleteId}
          onAdd={() => {
            setMessage(null)
            setAdding(open.key)
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        />
      )}

      {camera && category === 'power' && (
        <JumpSection clientId={athleteId} trainerId={trainerId} viewerId={viewerId} role={camera} clientName={athleteName.split(' ')[0]} />
      )}
      {camera && category === 'strength' && <VelocitySection clientId={athleteId} trainerId={trainerId} viewerId={viewerId} role={camera} />}

      {/* Comparar evaluaciones y qué ha mejorado: antes estaba en Progreso; ahora todo el rendimiento vive aquí. */}
      {list.data.length > 1 && <PerformanceCompare tests={list.data} />}
    </div>
  )
}

function Stat({ label, value, small }: { label: string; value: number | string; small?: boolean }) {
  return (
    <Card className="flex flex-col gap-1.5 p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className={`font-display font-extrabold tabular-nums ${small ? 'text-xl' : 'text-3xl'}`}>{value}</p>
    </Card>
  )
}

function TestDetail({
  test,
  results,
  viewerId,
  canDeleteAll,
  athleteId,
  onAdd,
}: {
  test: PerfTest
  results: Result[]
  viewerId: string
  canDeleteAll: boolean
  athleteId: string
  onAdd: () => void
}) {
  const all = chronological(results)
  const groups = [...new Set(all.map((r) => groupKey(test, r)))]
  const [group, setGroup] = useState(groups.length ? groupKey(test, all[all.length - 1]) : '')
  const list = all.filter((r) => groupKey(test, r) === group)
  const [a, setA] = useState<string>('')
  const [b, setB] = useState<string>('')
  const [editing, setEditing] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fmt = (v: number) => formatValue(v, test.decimals)

  const from = list.find((r) => r.id === a) ?? list[0]
  const to = list.find((r) => r.id === b) ?? list[list.length - 1]
  const s = statsOf(test, list)

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{test.name}</h2>
          <p className="mt-1 max-w-prose text-sm text-muted">{test.how}</p>
        </div>
        <Button variant="secondary" onClick={onAdd}>
          <Icon name="plus" size={18} />
          Añadir resultado
        </Button>
      </div>

      {groups.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={test.label?.name}>
          {groups.map((g) => {
            const name = all.find((r) => groupKey(test, r) === g)!.label
            return (
              <button
                key={g}
                onClick={() => {
                  setGroup(g)
                  setA('')
                  setB('')
                }}
                aria-pressed={g === group}
                className={`h-9 rounded-full border px-3 text-sm ${g === group ? 'border-accent bg-accent-soft' : 'border-line text-muted hover:text-fg'}`}
              >
                {name}
              </button>
            )
          })}
        </div>
      )}

      {list.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
          Todavía no hay resultados. Registra el primero para empezar a ver la evolución.
        </p>
      ) : (
        <>
          {s && (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <MiniStat label="Último" value={`${fmt(s.last.value)} ${test.unit}`} />
              <MiniStat label="Mejor" value={`${fmt(s.best.value)} ${test.unit}`} />
              <MiniStat label="Primero" value={`${fmt(s.first.value)} ${test.unit}`} />
              <div className="flex flex-col gap-1 rounded-xl border border-line px-3 py-2.5">
                <dt className="text-xs text-faint">Desde el primero</dt>
                <dd className="text-sm font-semibold">{s.count > 1 ? <Change test={test} from={s.first.value} to={s.last.value} /> : '—'}</dd>
              </div>
            </dl>
          )}

          {list.length > 1 && (
            <LineChart
              title={`Evolución${group ? ` · ${list[0].label}` : ''} (${test.unit}${test.better === 'lower' ? ', menos es mejor' : ''})`}
              unit={test.unit}
              format={fmt}
              points={list.map((r) => ({ id: r.id, date: r.date, value: r.value, label: r.notes }))}
            />
          )}

          {list.length > 1 && from && to && (
            <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4" aria-label="Comparar evaluaciones">
              <h3 className="text-sm font-semibold">Comparar dos evaluaciones</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <Select label="Desde" value={from.id} onChange={setA} options={list.map((r) => [r.id, `${formatISODate(r.date)} · ${fmt(r.value)} ${test.unit}`])} />
                <Select label="Hasta" value={to.id} onChange={setB} options={list.map((r) => [r.id, `${formatISODate(r.date)} · ${fmt(r.value)} ${test.unit}`])} />
              </div>
              <p className="text-sm">
                {fmt(from.value)} → <span className="font-semibold">{fmt(to.value)} {test.unit}</span>: <Change test={test} from={from.value} to={to.value} />
              </p>
            </section>
          )}

          {error && <Notice tone="error">{error}</Notice>}

          <section className="flex flex-col gap-2" aria-label="Historial">
            <h3 className="text-sm font-semibold text-muted">Historial</h3>
            <ul className="flex flex-col gap-2">
              {[...list].reverse().map((r) => {
                const derived = test.derived ? test.derived(r.value, r.extra ?? {}, test) : []
                const asym = asymmetry(test, r.extra ?? {})
                const mine = r.createdBy === viewerId
                if (editing === r.id)
                  return (
                    <li key={r.id} className="rounded-xl border border-accent/40 bg-surface p-4">
                      <PerformanceForm
                        initialTest={test.key}
                        existing={r}
                        onCancel={() => setEditing(null)}
                        onSubmit={async (input) => {
                          await updatePerformanceTest(db, r.id, input)
                          setEditing(null)
                        }}
                      />
                    </li>
                  )
                return (
                  <li key={r.id} className="flex items-start gap-3 rounded-xl border border-line bg-card px-4 py-3">
                    <span className="w-24 shrink-0 text-lg font-bold tabular-nums">
                      {fmt(r.value)}
                      <span className="ml-0.5 text-xs font-medium text-muted">{test.unit}</span>
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
                      <span>
                        {formatISODate(r.date)}
                        {r.label && <span className="text-muted"> · {r.label}</span>}
                      </span>
                      <span className="text-xs text-faint">
                        {[
                          test.sides && r.extra?.left != null ? `Izq. ${fmt(r.extra.left)} · Der. ${fmt(r.extra.right)}` : '',
                          asym != null ? `asimetría ${formatValue(asym, 1)} %` : '',
                          r.extra?.load != null && r.extra?.reps != null ? `${formatValue(r.extra.load, 1)} kg × ${r.extra.reps}` : '',
                          r.extra?.contact != null ? `contacto ${r.extra.contact} ms` : '',
                          ...derived.map((d) => `${d.label.toLowerCase()} ${formatValue(d.value, d.decimals)} ${d.unit}`),
                          r.createdBy === athleteId && r.createdBy !== viewerId ? 'registrado por el cliente' : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      {r.notes && <span className="whitespace-pre-line text-muted">{r.notes}</span>}
                    </span>
                    {removing === r.id ? (
                      <span className="flex shrink-0 gap-1">
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            removePerformanceTest(db, r.id)
                              .catch(() => setError('No se ha podido borrar.'))
                              .finally(() => setRemoving(null))
                          }
                        >
                          Borrar
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setRemoving(null)}>
                          No
                        </Button>
                      </span>
                    ) : (
                      <span className="flex shrink-0">
                        {mine && (
                          <button className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg" onClick={() => setEditing(r.id)} aria-label="Editar resultado">
                            <Icon name="edit" size={18} />
                          </button>
                        )}
                        {(mine || canDeleteAll) && (
                          <button className="rounded-lg p-2 text-muted hover:bg-raised hover:text-fg" onClick={() => setRemoving(r.id)} aria-label="Borrar resultado">
                            <Icon name="trash" size={18} />
                          </button>
                        )}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}
    </Card>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line px-3 py-2.5">
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="text-sm font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
