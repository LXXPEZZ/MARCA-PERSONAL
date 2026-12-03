import { Link } from 'react-router-dom'
import { EmptyState } from '../../components/ui/EmptyState'
import { sectionByPath } from './sections'

/**
 * Pantalla de un apartado que todavía no funciona. Lo dice claramente, sin datos ni respuestas simuladas.
 * Cada apartado sustituye a esta pantalla cuando se desarrolla.
 */
export function NutritionSectionPage({ path }: { path: string }) {
  const section = sectionByPath(path)
  if (!section) return null
  return (
    <section aria-labelledby="nutrition-section-title" className="flex flex-col gap-4">
      <h2 id="nutrition-section-title" className="text-xl font-bold">
        {section.title}
      </h2>
      <EmptyState
        icon={section.icon}
        title="En construcción"
        action={
          <Link to=".." relative="path" className="text-sm font-medium text-accent hover:underline">
            Volver al inicio de ALM Nutrition
          </Link>
        }
      >
        {section.description} Este apartado todavía no está disponible.
      </EmptyState>
    </section>
  )
}
