import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Logo } from '../../components/ui/Logo'
import type { PeriodKey, PerfSeries } from '../../lib/progress'
import { buildReport, downloadCSV, fileSlug, measurementsCSV, sessionsCSV, testsCSV, type Change, type Report } from '../../lib/report'
import type { GoalDoc, WithId } from '../../lib/types'
import type { PerfRow as PerfDoc, ProgressContext, ProgressData } from './derive'
import { decimalsOf, goalState } from './GoalsTab'
import { fmtISO, num } from './ui'

const NOTES_MAX = 1500

/**
 * INFORME del periodo elegido: se ve como una hoja en pantalla y se imprime o se guarda en PDF con el diálogo de impresión
 * del navegador (sin servidor ni servicios de pago). Además, descarga de los datos en CSV para Excel.
 * Las notas del informe no se guardan: solo salen en lo que imprimes.
 */
export function ReportTab({
  data,
  ctx,
  period,
  series,
  name,
  coach,
}: {
  data: ProgressData
  ctx: ProgressContext
  period: PeriodKey
  series: PerfSeries<PerfDoc>[]
  name: string
  coach?: string
}) {
  const report = useMemo(() => buildReport(data, period), [data, period])
  const [notes, setNotes] = useState('')
  const [printing, setPrinting] = useState(false)
  const goals = data.goals.filter((g) => g.status === 'active' || (g.completedAt && (!report.from || isoMs(g.completedAt.toMillis()) >= report.from)))
  const slug = (what: string) => fileSlug(what, name || 'progreso', report.to)

  useEffect(() => {
    const after = () => {
      document.documentElement.classList.remove('printing')
      setPrinting(false)
    }
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('afterprint', after)
      document.documentElement.classList.remove('printing')
    }
  }, [])

  useEffect(() => {
    if (!printing) return
    // Espera a que el informe esté montado fuera de la app para imprimir solo eso.
    const id = requestAnimationFrame(() => {
      document.documentElement.classList.add('printing')
      window.print()
    })
    return () => cancelAnimationFrame(id)
  }, [printing])

  const sheet = <ReportSheet report={report} data={data} ctx={ctx} goals={goals} series={series} name={name} coach={coach} notes={notes} />

  return (
    <div className="flex flex-col gap-5">
      <Card className="flex flex-col gap-4">
        <div>
          <h2 className="font-display text-lg font-bold">Informe de {report.periodLabel.toLowerCase()}</h2>
          <p className="text-sm text-muted">
            Cambia el periodo arriba. «Guardar en PDF» abre la impresión: elige <span className="font-medium text-fg">Guardar como PDF</span> como impresora.
          </p>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Notas para el informe (opcional)</span>
          <textarea
            value={notes}
            maxLength={NOTES_MAX}
            rows={3}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={ctx.you ? 'Ej.: cómo te has sentido este mes, qué quieres mejorar…' : 'Ej.: valoración del mes y próximos objetivos…'}
            className="rounded-xl border border-line bg-surface px-3 py-2 text-base text-fg placeholder:text-faint focus:border-accent focus:outline-none"
          />
          <span className="text-xs text-faint">No se guardan en la app: solo salen en el PDF.</span>
        </label>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setPrinting(true)}>
            <Icon name="share" size={16} /> Guardar en PDF o imprimir
          </Button>
        </div>
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <p className="text-sm font-medium">Descargar los datos del periodo (CSV para Excel)</p>
          <div className="flex flex-wrap gap-2">
            {ctx.training && (
              <Button variant="secondary" size="sm" onClick={() => downloadCSV(sessionsCSV(data.sessions, report.from, report.to), `${slug('entrenamientos')}.csv`)}>
                Entrenamientos
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => downloadCSV(measurementsCSV(data, report.from, report.to), `${slug('medidas')}.csv`)}>
              Medidas
            </Button>
            <Button variant="secondary" size="sm" onClick={() => downloadCSV(testsCSV(data.tests, report.from, report.to), `${slug('rendimiento')}.csv`)}>
              Rendimiento
            </Button>
          </div>
        </div>
      </Card>

      <div className="overflow-x-auto rounded-[var(--radius-card)]">{sheet}</div>
      {printing && createPortal(<div className="print-only">{sheet}</div>, document.body)}
    </div>
  )
}

const isoMs = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const longDate = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

/** Hoja del informe: colores fijos de papel (fondo blanco) para que se vea igual en pantalla, impreso y en PDF. */
function ReportSheet({
  report: r,
  data,
  ctx,
  goals,
  series,
  name,
  coach,
  notes,
}: {
  report: Report
  data: ProgressData
  ctx: ProgressContext
  goals: WithId<GoalDoc>[]
  series: PerfSeries<PerfDoc>[]
  name: string
  coach?: string
  notes: string
}) {
  const t = r.training
  const firstSession = data.sessions.filter((s) => s.status === 'completed').map((s) => s.startedAt?.toMillis?.() ?? 0).filter(Boolean)
  const from = r.from ?? (firstSession.length ? isoMs(Math.min(...firstSession)) : null)
  const empty = !t.sessions && !r.body.length && !r.performance.length && !goals.length

  return (
    <article id="print-report" className="report-sheet mx-auto flex w-full min-w-[20rem] max-w-[52rem] flex-col gap-7 bg-white p-6 text-[13px] leading-relaxed text-neutral-900 sm:p-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#4f7cff] pb-4">
        <div>
          <Logo className="h-6 w-auto invert" />
          <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight">Informe de progreso</h1>
          <p className="text-base font-semibold">{name || 'Deportista'}</p>
        </div>
        <dl className="text-right text-xs text-neutral-600">
          <div>
            <dt className="inline">Periodo: </dt>
            <dd className="inline font-semibold text-neutral-900">{from ? `${longDate(from)} – ${longDate(r.to)}` : `Hasta el ${longDate(r.to)}`}</dd>
          </div>
          {coach && (
            <div>
              <dt className="inline">Entrenador: </dt>
              <dd className="inline font-semibold text-neutral-900">{coach}</dd>
            </div>
          )}
          <div>
            <dt className="inline">Generado: </dt>
            <dd className="inline">{longDate(r.to)}</dd>
          </div>
        </dl>
      </header>

      {empty && <p className="rounded-lg bg-neutral-100 p-4 text-neutral-600">No hay entrenamientos, medidas, pruebas ni objetivos en este periodo. Prueba con un periodo más largo.</p>}

      {ctx.training && (
        <Section title="Entrenamiento">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Entrenamientos" value={num(t.sessions)} note={t.prevSessions != null ? `${signed(t.sessions - t.prevSessions, 0)} vs. periodo anterior` : undefined} />
            <Stat label="Semanas con entreno" value={`${t.activeWeeks} de ${t.weeks}`} note={`${num((t.sessions / t.weeks) || 0, 1)} por semana`} />
            <Stat label="Tiempo entrenando" value={t.minutes >= 60 ? `${num(t.minutes / 60, 1)} h` : `${t.minutes} min`} note={`${num(t.sets)} series`} />
            <Stat
              label="Volumen (kg × reps)"
              value={num(Math.round(t.volume))}
              note={t.prevVolume ? `${signed(((t.volume - t.prevVolume) / t.prevVolume) * 100, 0)} % vs. anterior` : undefined}
            />
          </div>
          {r.exercises.length > 0 && (
            <Table
              caption="Fuerza en los ejercicios más trabajados (mejor 1RM estimado del día)"
              head={['Ejercicio', 'Días', 'Inicio', 'Final', 'Cambio']}
              rows={r.exercises.map((e) => [e.name, String(e.days), `${num(e.start, 1)} kg`, `${num(e.end, 1)} kg`, <Delta key="d" c={e} unit="kg" decimals={1} good={e.diff > 0} />])}
            />
          )}
          {r.wellness.some((w) => w.value != null) && (
            <Table
              caption="Cómo se ha sentido al entrenar (media de 1 a 5)"
              head={r.wellness.map((w) => w.label)}
              rows={[r.wellness.map((w) => (w.value == null ? '—' : num(w.value, 1)))]}
            />
          )}
        </Section>
      )}

      {r.body.length > 0 && (
        <Section title="Composición corporal">
          <Table
            head={['Medida', 'Inicio', 'Final', 'Cambio']}
            rows={r.body.map((b) => [
              b.metric.label,
              <Val key="s" v={b.start} unit={b.metric.unit} d={b.metric.decimals} date={b.startDate} />,
              <Val key="e" v={b.end} unit={b.metric.unit} d={b.metric.decimals} date={b.endDate} />,
              <Delta key="c" c={b} unit={b.metric.unit} decimals={b.metric.decimals} good={b.metric.goodIsHigh == null || b.startDate === b.endDate ? null : (b.diff > 0) === b.metric.goodIsHigh} />,
            ])}
          />
        </Section>
      )}

      {r.performance.length > 0 && (
        <Section title="Rendimiento">
          <Table
            head={['Prueba', 'Inicio', 'Final', 'Cambio']}
            rows={r.performance.map((p) => [
              p.name,
              <Val key="s" v={p.start} unit={p.unit} d={p.decimals} date={p.startDate} />,
              <Val key="e" v={p.end} unit={p.unit} d={p.decimals} date={p.endDate} />,
              <Delta key="c" c={p} unit={p.unit} decimals={p.decimals} good={p.improved} />,
            ])}
          />
          <p className="text-xs text-neutral-500">El inicio es el último resultado anterior al periodo, o el primero dentro si no lo hay.</p>
        </Section>
      )}

      {goals.length > 0 && (
        <Section title="Objetivos">
          <Table
            head={['Objetivo', 'Ahora', 'Meta', 'Progreso']}
            rows={goals.map((g) => {
              const s = goalState(g, data, series)
              const d = decimalsOf(g)
              const done = g.status === 'completed' || s.reached
              return [
                g.title,
                s.value == null ? '—' : `${num(s.value, d)} ${g.unit}`.trim(),
                `${num(g.targetValue, d)} ${g.unit}`.trim() + (g.dueDate ? ` (${fmtISO(g.dueDate)})` : ''),
                done ? <span key="p" className="font-semibold text-emerald-700">Conseguido</span> : s.progress == null ? '—' : `${Math.round(s.progress * 100)} %`,
              ]
            })}
          />
        </Section>
      )}

      {notes.trim() && (
        <Section title="Notas">
          <p className="whitespace-pre-wrap">{notes.trim()}</p>
        </Section>
      )}

      <footer className="mt-auto border-t border-neutral-200 pt-3 text-[11px] text-neutral-500">
        Datos registrados en ALM Performance. Las estimaciones (1RM, % de grasa) son orientativas. Uso personal: contiene datos de salud, no lo compartas sin permiso.
      </footer>
    </article>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="report-section flex flex-col gap-3">
      <h2 className="font-display text-base font-bold uppercase tracking-[0.12em] text-[#2f5be0]">{title}</h2>
      {children}
    </section>
  )
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-neutral-200 p-3">
      <p className="text-[11px] text-neutral-500">{label}</p>
      <p className="font-display text-xl font-extrabold tabular-nums">{value}</p>
      {note && <p className="text-[11px] text-neutral-500">{note}</p>}
    </div>
  )
}

function Table({ caption, head, rows }: { caption?: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <table className="w-full border-collapse text-left">
      {caption && <caption className="mb-1 text-left text-xs font-semibold text-neutral-600">{caption}</caption>}
      <thead>
        <tr className="border-b border-neutral-300 text-[11px] uppercase tracking-wide text-neutral-500">
          {head.map((h) => (
            <th key={h} scope="col" className="py-1.5 pr-3 font-semibold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-neutral-100 align-top">
            {r.map((c, j) => (
              <td key={j} className={`py-1.5 pr-3 ${j === 0 ? 'font-medium' : 'tabular-nums'}`}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Val({ v, unit, d, date }: { v: number; unit: string; d: number; date: string }) {
  return (
    <>
      {`${num(v, d)} ${unit}`.trim()}
      <span className="block text-[10px] text-neutral-500">{fmtISO(date)}</span>
    </>
  )
}

const signed = (v: number, d: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), d)}`

/** Cambio con color: verde si mejora, rojo si empeora, gris si no se puede valorar. */
function Delta({ c, unit, decimals, good }: { c: Change; unit: string; decimals: number; good: boolean | null }) {
  if (c.startDate === c.endDate) return <span className="text-neutral-500">Un solo registro</span>
  const color = c.diff === 0 || good == null ? 'text-neutral-700' : good ? 'text-emerald-700' : 'text-red-700'
  return (
    <span className={`font-semibold ${color}`}>
      {signed(c.diff, decimals)} {unit}
      {c.pct != null && Math.abs(c.pct) >= 0.05 && <span className="font-normal"> ({signed(c.pct, 1)} %)</span>}
    </span>
  )
}
