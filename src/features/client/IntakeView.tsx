import { ageAt } from '../../lib/bodycomp'
import { formatDate } from '../../lib/dates'
import { ACTIVITY_OPTIONS, LEVEL_OPTIONS, SEX_OPTIONS, type IntakeFields } from '../../lib/intake'
import { todayISO } from '../../lib/measurements'
import type { ClientIntakeDoc } from '../../lib/types'
import { formatISODate } from '../measurements/MeasurementCard'

const label = (opts: readonly (readonly [string, string])[], v: string) => (v ? (opts.find(([k]) => k === v)?.[1] ?? v) : '')
const nf = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 })

function Row({ term, value }: { term: string; value: string | null | undefined }) {
  if (!value) return null
  return (
    <div className="flex flex-col gap-0.5 sm:grid sm:grid-cols-[11rem_1fr] sm:gap-4">
      <dt className="text-sm text-faint">{term}</dt>
      <dd className="whitespace-pre-line text-sm">{value}</dd>
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-4 first:border-0 first:pt-0">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">{title}</h3>
      <dl className="flex flex-col gap-3">{children}</dl>
    </section>
  )
}

/** Ficha del cliente en solo lectura (la ve su entrenador, y el cliente en su perfil). Solo muestra lo que tiene datos. */
export function IntakeView({ data, doc }: { data: IntakeFields; doc?: ClientIntakeDoc | null }) {
  const age = data.birthDate ? ageAt(data.birthDate, todayISO()) : null
  const health = [data.pastInjuries, data.currentInjuries, data.limitations, data.pain, data.avoidExercises, data.otherNotes].some(Boolean)
  return (
    <div className="flex flex-col gap-4">
      <Group title="Datos personales">
        <Row term="Nombre" value={data.fullName} />
        <Row term="Nacimiento" value={data.birthDate ? `${formatISODate(data.birthDate)}${age != null ? ` · ${age} años` : ''}` : ''} />
        <Row term="Sexo" value={data.sex ? label(SEX_OPTIONS, data.sex) : ''} />
        <Row term="Altura" value={data.heightCm != null ? `${nf.format(data.heightCm)} cm` : ''} />
        <Row term="Peso" value={data.weightKg != null ? `${nf.format(data.weightKg)} kg` : ''} />
        <Row term="Teléfono" value={data.phone} />
      </Group>
      <Group title="Información deportiva">
        <Row term="Deporte" value={data.sport} />
        <Row term="Nivel" value={label(LEVEL_OPTIONS, data.level)} />
        <Row term="Experiencia" value={data.experience} />
        <Row term="Objetivos" value={data.goals} />
        <Row term="Frecuencia" value={data.frequency} />
        <Row term="Disponibilidad" value={data.availability} />
      </Group>
      <Group title="Salud y entrenamiento">
        {health ? (
          <>
            <Row term="Lesiones anteriores" value={data.pastInjuries} />
            <Row term="Lesiones actuales" value={data.currentInjuries} />
            <Row term="Limitaciones" value={data.limitations} />
            <Row term="Molestias o dolores" value={data.pain} />
            <Row term="No puede hacer" value={data.avoidExercises} />
            <Row term="Observaciones" value={data.otherNotes} />
          </>
        ) : (
          <p className="text-sm text-muted">Sin lesiones ni limitaciones indicadas.</p>
        )}
      </Group>
      <Group title="Hábitos y preferencias">
        <Row term="Sueño" value={data.sleepHours != null ? `${nf.format(data.sleepHours)} h` : ''} />
        <Row term="Actividad diaria" value={label(ACTIVITY_OPTIONS, data.dailyActivity)} />
        <Row term="Preferencias" value={data.preferences} />
        <Row term="Material" value={data.equipment} />
      </Group>
      {doc?.updatedAt && <p className="text-xs text-faint">Última actualización del cliente: {formatDate(doc.updatedAt)}</p>}
    </div>
  )
}
