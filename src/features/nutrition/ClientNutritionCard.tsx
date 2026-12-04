import { Card } from '../../components/ui/Card'
import { Icon } from '../../components/ui/Icon'
import { Spinner } from '../../components/ui/Spinner'
import { formFromDocs, latestBody, QUESTIONNAIRE_STEPS } from '../../lib/nutrition/profile'
import type { NutritionPlanDoc } from '../../lib/nutrition/plan'
import type { NutritionShareDoc } from '../../lib/nutrition/sharing'
import type { ActivityCalendarDoc, NutritionHealthDoc, NutritionProfileDoc } from '../../lib/nutrition/types'
import type { ClientDoc, ClientIntakeDoc } from '../../lib/types'
import { useMeasurements } from '../measurements/data'
import { useDocLive, useNutritionLogs } from './data'
import { PlanWeekView } from './plan/PlanWeekView'
import { TrackingSummary } from './tracking/TrackingSummary'
import { healthSummary, summary } from './profile/Summary'

/**
 * Nutrición de un cliente vista por su entrenador: solo lo que el cliente ha decidido compartir, y solo para leer.
 * Las reglas de Firestore impiden leer el resto aunque se intentara desde otra pantalla.
 */
export function ClientNutritionCard({
  clientId,
  trainerId,
  client,
  intake,
}: {
  clientId: string
  trainerId: string
  client: ClientDoc
  intake: ClientIntakeDoc | null
}) {
  const share = useDocLive<NutritionShareDoc>('nutritionShares', clientId)
  const s = share.data && share.data.trainerId === trainerId ? share.data : null
  const profile = useDocLive<NutritionProfileDoc>('nutritionProfiles', clientId, !!s?.profile)
  const calendar = useDocLive<ActivityCalendarDoc>('activityCalendars', clientId, !!s?.profile)
  const health = useDocLive<NutritionHealthDoc>('nutritionHealth', clientId, !!s?.health)
  const plan = useDocLive<NutritionPlanDoc>('nutritionPlans', clientId, !!s?.plan)
  const logs = useNutritionLogs(clientId, !!s?.log)
  const measurements = useMeasurements(clientId, trainerId)
  const firstName = client.displayName.split(' ')[0]
  const loading = share.loading || profile.loading || calendar.loading || health.loading || plan.loading || logs.loading

  const f = formFromDocs(
    { uid: clientId, role: 'client', coachId: trainerId, intake, client },
    profile.data,
    health.data,
    calendar.data,
    latestBody(measurements.data),
  )

  return (
    <Card className="theme-nutrition flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          <Icon name="leaf" size={22} />
        </span>
        <div>
          <h2 className="text-lg font-bold">Nutrición</h2>
          <p className="mt-0.5 text-sm text-muted">Solo ves lo que {firstName} decide compartir contigo, y no puedes cambiarlo.</p>
        </div>
      </div>

      {loading ? (
        <Spinner label="Cargando…" />
      ) : !s || (!s.profile && !s.health && !s.plan && !s.log) ? (
        <p className="rounded-xl border border-dashed border-line p-4 text-sm text-faint">
          {firstName} no comparte su nutrición contigo. Puede activarlo desde ALM Nutrition, en su perfil nutricional.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {s.profile &&
            (profile.data ? (
              QUESTIONNAIRE_STEPS.map((step, i) => (
                <section key={step.key} className="rounded-xl border border-line p-4">
                  <h3 className="mb-2 text-sm font-semibold">
                    <span className="text-accent">{step.letter}.</span> {step.title}
                  </h3>
                  <dl className="grid gap-2 text-sm">{summary(i, f, s.health)}</dl>
                </section>
              ))
            ) : (
              <p className="text-sm text-faint">Todavía no ha rellenado su cuestionario nutricional.</p>
            ))}
          {!s.profile && s.health && (
            <section className="rounded-xl border border-line p-4">
              <h3 className="mb-2 text-sm font-semibold">Alergias y datos de salud</h3>
              {health.data ? <dl className="grid gap-2 text-sm">{healthSummary(f)}</dl> : <p className="text-sm text-faint">Sin datos todavía.</p>}
            </section>
          )}
          {s.plan && (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">Plan de comidas</h3>
              {plan.data ? <PlanWeekView week={plan.data.week} /> : <p className="text-sm text-faint">Todavía no ha montado su plan.</p>}
            </section>
          )}
          {s.log && (
            <section className="flex flex-col gap-3 rounded-xl border border-line p-4">
              <h3 className="text-sm font-semibold">Su seguimiento</h3>
              {logs.error ? <p className="text-sm text-danger">No se ha podido cargar.</p> : <TrackingSummary logs={logs.data} />}
            </section>
          )}
          {(s.profile || s.plan || s.log) && !s.health && <p className="text-xs text-faint">No comparte sus alergias ni otros datos de salud.</p>}
        </div>
      )}
    </Card>
  )
}
