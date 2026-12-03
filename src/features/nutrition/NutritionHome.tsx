import { Link } from 'react-router-dom'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Icon } from '../../components/ui/Icon'
import { useAuth } from '../auth/AuthProvider'
import { NUTRITION_SECTIONS } from './sections'

/** Inicio de ALM Nutrition: resumen del día y acceso a cada apartado. */
export function NutritionHome() {
  const state = useAuth()
  const others = NUTRITION_SECTIONS.filter((s) => s.path !== '')

  return (
    <div className="flex flex-col gap-6">
      <EmptyState icon="leaf" title="Tu resumen del día aparecerá aquí">
        Cuando completes tu perfil nutricional verás qué tipo de día tienes (entreno, descanso o competición), tus calorías
        y macros orientativos y las comidas de hoy. ALM Nutrition se está construyendo por partes: el perfil llega en la
        siguiente actualización.
      </EmptyState>

      <section aria-labelledby="nutrition-sections" className="flex flex-col gap-3">
        <h2 id="nutrition-sections" className="text-lg font-bold">
          Apartados
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {others.map((s) => (
            <li key={s.path}>
              <Link to={s.path} className="group block h-full rounded-[var(--radius-card)] focus-visible:outline-offset-4">
                <Card className="flex h-full items-start gap-4 transition-colors group-hover:border-faint">
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                    <Icon name={s.icon} size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-display font-bold">{s.title}</span>
                      {!s.ready && (
                        <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-faint">
                          En construcción
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block text-sm text-muted">{s.description}</span>
                  </span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {state.status === 'trainer' && (
        <Card className="flex items-start gap-4">
          <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-raised text-muted">
            <Icon name="users" size={20} />
          </span>
          <div>
            <h2 className="font-display font-bold">Nutrición de tus clientes</h2>
            <p className="mt-1 text-sm text-muted">
              Aquí gestionas tu propia alimentación. De tus clientes solo podrás ver lo que cada uno decida compartir contigo,
              desde su ficha. Alergias, intolerancias y registros privados nunca se comparten sin su permiso.
            </p>
          </div>
        </Card>
      )}
    </div>
  )
}
