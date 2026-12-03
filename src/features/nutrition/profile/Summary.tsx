import type { ReactNode } from 'react'
import { LEVEL_OPTIONS, SEX_OPTIONS } from '../../../lib/intake'
import {
  ACTIVITY_LEVEL_OPTIONS,
  BUDGET_OPTIONS,
  COOKING_TIME_OPTIONS,
  DAY_TYPE_OPTIONS,
  EATS_OUT_OPTIONS,
  EU_ALLERGENS,
  GOAL_OPTIONS,
  INTOLERANCE_OPTIONS,
  PREFERENCE_OPTIONS,
  RESTRICTION_OPTIONS,
  SEVERITY_OPTIONS,
  TIME_OPTIONS,
  WEEKDAYS,
  WEIGHT_TREND_OPTIONS,
  WHO_COOKS_OPTIONS,
  label,
} from '../../../lib/nutrition/options'
import { ageFrom, type QuestionnaireForm } from '../../../lib/nutrition/profile'

/**
 * Resumen de las respuestas de un apartado del cuestionario.
 * showHealth = false oculta los datos de salud (cuando el entrenador no tiene permiso para verlos).
 */
function Row({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3">
      <dt className="text-faint">{k}</dt>
      <dd className="min-w-0 break-words">{children || <span className="text-faint">Sin indicar</span>}</dd>
    </div>
  )
}

const list = (items: string[]) => items.join(', ')

const allergyText = (f: QuestionnaireForm) =>
  list(
    f.allergies.map((a) => {
      const name = a.code === 'other' ? a.label : label(EU_ALLERGENS, a.code)
      return a.severity ? `${name} (${label(SEVERITY_OPTIONS, a.severity).split(' (')[0].toLowerCase()})` : name
    }),
  )
const intoleranceText = (f: QuestionnaireForm) => list(f.intolerances.map((t) => (t.code === 'other' ? t.label : label(INTOLERANCE_OPTIONS, t.code))))
const restrictionText = (f: QuestionnaireForm) =>
  [list(f.restrictions.map((r) => label(RESTRICTION_OPTIONS, r))), f.restrictionNotes].filter(Boolean).join('. ')
const yes = (v: boolean | null) => (v == null ? '' : v ? 'Sí' : 'No')

export function summary(step: number, f: QuestionnaireForm, showHealth = true): ReactNode {
  switch (step) {
    case 0: {
      const age = ageFrom(f.birthDate)
      return (
        <>
          <Row k="Edad">{age != null ? `${age} años` : ''}</Row>
          <Row k="Sexo">{f.sex ? label(SEX_OPTIONS, f.sex) : ''}</Row>
          <Row k="Altura">{f.heightCm && `${f.heightCm} cm`}</Row>
          <Row k="Peso">{f.weightKg && `${f.weightKg} kg`}</Row>
          <Row k="Peso objetivo">{f.hasTarget && f.targetWeightKg ? `${f.targetWeightKg} kg` : ''}</Row>
          <Row k="Evolución reciente">{f.weightTrend && label(WEIGHT_TREND_OPTIONS, f.weightTrend)}</Row>
        </>
      )
    }
    case 1:
      return <Row k="Objetivos">{list(f.goals.map((g) => label(GOAL_OPTIONS, g)))}</Row>
    case 2: {
      const days = f.week
        .map((d, i) => (d.type === 'rest' ? '' : `${WEEKDAYS[i].slice(0, 3)} ${label(DAY_TYPE_OPTIONS, d.type).toLowerCase()}${d.time ? ` (${label(TIME_OPTIONS, d.time).toLowerCase()})` : ''}`))
        .filter(Boolean)
      return (
        <>
          <Row k="Deporte">{f.sport}</Row>
          <Row k="Nivel">{f.level && label(LEVEL_OPTIONS, f.level)}</Row>
          <Row k="Entrenos">{days.length ? list(days) : 'Todos los días de descanso'}</Row>
          <Row k="Duración">{f.sessionMinutes && `${f.sessionMinutes} min`}</Row>
          <Row k="Actividad diaria">{f.dailyActivity && label(ACTIVITY_LEVEL_OPTIONS, f.dailyActivity).split(' (')[0]}</Row>
          <Row k="Competiciones">{f.competes ? list(f.competitions.map((c) => `${c.name} (${new Date(`${c.date}T12:00`).toLocaleDateString('es-ES')})`)) : yes(f.competes)}</Row>
        </>
      )
    }
    case 3:
      return (
        <>
          <Row k="Comidas al día">{f.mealsPerDay}</Row>
          <Row k="Horarios">{f.mealTimes}</Row>
          {showHealth && (
            <>
              <Row k="Alergias">{allergyText(f) || 'Ninguna'}</Row>
              <Row k="Intolerancias">{intoleranceText(f) || 'Ninguna'}</Row>
              <Row k="Restricciones">{restrictionText(f) || 'Ninguna'}</Row>
              <Row k="No quiero">{list(f.excluded)}</Row>
            </>
          )}
          <Row k="No me gustan">{list(f.dislikes)}</Row>
          <Row k="Favoritos">{list(f.favorites)}</Row>
          <Row k="Preferencias">{list(f.preferences.map((p) => label(PREFERENCE_OPTIONS, p)))}</Row>
        </>
      )
    case 4:
      return (
        <>
          <Row k="Tiempo de cocina">{f.organization.cookingTime && label(COOKING_TIME_OPTIONS, f.organization.cookingTime)}</Row>
          <Row k="Presupuesto">{f.organization.budget && label(BUDGET_OPTIONS, f.organization.budget)}</Row>
          <Row k="Quién cocina">{f.organization.whoCooks && label(WHO_COOKS_OPTIONS, f.organization.whoCooks)}</Row>
          <Row k="Come fuera">{f.organization.eatsOut && label(EATS_OUT_OPTIONS, f.organization.eatsOut)}</Row>
          <Row k="Para llevar">{yes(f.organization.portable)}</Row>
        </>
      )
    default:
      return (
        <>
          <Row k="Sueño">{f.sleepHours && `${f.sleepHours} h`}</Row>
          <Row k="Agua">{f.waterLiters && `${f.waterLiters} l/día`}</Row>
          <Row k="Hambre (1-5)">{f.hunger ?? ''}</Row>
          <Row k="Saciedad (1-5)">{f.satiety ?? ''}</Row>
          {showHealth && (
            <>
              <Row k="Suplementos">{f.usesSupplements ? list(f.supplements) || 'Sí' : yes(f.usesSupplements)}</Row>
              <Row k="Patología">{yes(f.clinical)}</Row>
            </>
          )}
          <Row k="Otros">{f.otherHabits}</Row>
        </>
      )
  }
}

/** Solo los datos de salud (para quien tiene permiso de salud pero no del cuestionario). */
export function healthSummary(f: QuestionnaireForm): ReactNode {
  return (
    <>
      <Row k="Alergias">{allergyText(f) || 'Ninguna'}</Row>
      <Row k="Intolerancias">{intoleranceText(f) || 'Ninguna'}</Row>
      <Row k="Restricciones">{restrictionText(f) || 'Ninguna'}</Row>
      <Row k="No quiero">{list(f.excluded)}</Row>
      <Row k="Suplementos">{f.usesSupplements ? list(f.supplements) || 'Sí' : yes(f.usesSupplements)}</Row>
      <Row k="Patología">{yes(f.clinical)}</Row>
    </>
  )
}
