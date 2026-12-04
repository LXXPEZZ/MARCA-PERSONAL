import { doc, onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../../lib/firebase'
import type { NutritionPlanDoc } from '../../lib/nutrition/plan'
import type { NutritionOwner } from '../../lib/nutrition/profile'
import type { ActivityCalendarDoc, NutritionConsentDoc, NutritionHealthDoc, NutritionProfileDoc } from '../../lib/nutrition/types'
import { useAuth } from '../auth/AuthProvider'
import { useMeasurements } from '../measurements/data'

type Loadable<T> = { data: T; loading: boolean; error: boolean }

/** Escucha un documento en vivo. `data` es null si no existe. Con enabled = false no lee nada. */
export function useDocLive<T>(collection: string, id: string, enabled = true): Loadable<T | null> {
  const [state, setState] = useState<Loadable<T | null> & { key: string }>({ key: '', data: null, loading: true, error: false })
  const key = `${collection}/${id}`
  useEffect(() => {
    if (!enabled) return
    return onSnapshot(
      doc(db, collection, id),
      (snap) => setState({ key, data: snap.exists() ? (snap.data() as T) : null, loading: false, error: false }),
      () => setState({ key, data: null, loading: false, error: true }),
    )
  }, [collection, id, key, enabled])
  if (!enabled) return { data: null, loading: false, error: false }
  return state.key === key ? state : { data: null, loading: true, error: false }
}

/** Quién usa ALM Nutrition y dónde están sus datos de base (lo mismo para las tres modalidades). */
export function useNutritionOwner(): NutritionOwner | null {
  const state = useAuth()
  if (state.status === 'trainer') return { uid: state.user.uid, role: 'trainer', coachId: state.user.uid, intake: null, client: null }
  if (state.status === 'client')
    return { uid: state.user.uid, role: 'client', coachId: state.client?.trainerId ?? '', intake: state.intake, client: state.client }
  if (state.status === 'independent')
    return { uid: state.user.uid, role: 'independent', coachId: state.user.uid, intake: null, client: state.client }
  return null
}

/** Todo lo que necesita el perfil nutricional de una persona, leído en vivo. */
export function useNutritionData(uid: string) {
  const consent = useDocLive<NutritionConsentDoc>('nutritionConsents', uid)
  const profile = useDocLive<NutritionProfileDoc>('nutritionProfiles', uid)
  const health = useDocLive<NutritionHealthDoc>('nutritionHealth', uid)
  const calendar = useDocLive<ActivityCalendarDoc>('activityCalendars', uid)
  const plan = useDocLive<NutritionPlanDoc>('nutritionPlans', uid)
  const measurements = useMeasurements(uid)
  const parts = [consent, profile, health, calendar, plan, measurements]
  return {
    consent: consent.data,
    profile: profile.data,
    health: health.data,
    calendar: calendar.data,
    plan: plan.data,
    measurements: measurements.data,
    loading: parts.some((p) => p.loading),
    error: parts.some((p) => p.error),
  }
}
