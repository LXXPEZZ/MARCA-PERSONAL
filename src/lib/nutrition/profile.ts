import { collection, doc, serverTimestamp, writeBatch, type Firestore } from 'firebase/firestore'
import type { Sex } from '../bodycomp'
import { EMPTY_SKINFOLDS, parseNumber, todayISO } from '../measurements'
import type { BodyMeasurementDoc, ClientDoc, ClientIntakeDoc, ClientLevel, WithId } from '../types'
import type {
  ActivityCalendarDoc,
  Allergy,
  Competition,
  DailyActivity,
  Intolerance,
  NutritionBase,
  NutritionConsentDoc,
  NutritionGoal,
  NutritionHealthDoc,
  NutritionOrganization,
  NutritionProfileDoc,
  TrainingTime,
  WeekDay,
  WeightTrend,
} from './types'

/** Versión del texto de consentimiento. Si cambia el texto, se sube la versión y se vuelve a pedir. */
export const HEALTH_CONSENT_VERSION = 'nutricion-v1'

/** Límites que también comprueban las reglas de Firestore. */
export const NUTRITION_LIMITS = {
  tags: 30,
  tagLength: 60,
  allergies: 20,
  intolerances: 20,
  restrictions: 10,
  supplements: 20,
  competitions: 60,
  text: 1000,
  shortText: 300,
  minAge: 14,
}

export const QUESTIONNAIRE_STEPS = [
  { key: 'personal', letter: 'A', title: 'Información personal' },
  { key: 'goals', letter: 'B', title: 'Objetivos' },
  { key: 'activity', letter: 'C', title: 'Actividad física' },
  { key: 'food', letter: 'D', title: 'Alimentación' },
  { key: 'organization', letter: 'E', title: 'Organización' },
  { key: 'habits', letter: 'F', title: 'Hábitos' },
] as const

/** Quién responde y dónde viven sus datos de base. */
export interface NutritionOwner {
  uid: string
  role: 'trainer' | 'client' | 'independent'
  /** Quien ve sus medidas corporales: su entrenador, o él mismo. */
  coachId: string
  intake: ClientIntakeDoc | null
  client: ClientDoc | null
}

/** Lo que se edita en el cuestionario. Los números van como texto mientras se escriben. */
export interface QuestionnaireForm {
  birthDate: string
  sex: Sex | ''
  heightCm: string
  weightKg: string
  weightTrend: WeightTrend
  hasTarget: boolean
  targetWeightKg: string

  goals: NutritionGoal[]

  sport: string
  level: ClientLevel
  week: WeekDay[]
  sessionMinutes: string
  trainingTime: TrainingTime
  competes: boolean | null
  competitions: Competition[]
  dailyActivity: DailyActivity

  mealsPerDay: string
  mealTimes: string
  favorites: string[]
  dislikes: string[]
  preferences: string[]
  allergies: Allergy[]
  intolerances: Intolerance[]
  restrictions: string[]
  restrictionNotes: string
  excluded: string[]

  organization: NutritionOrganization

  sleepHours: string
  waterLiters: string
  hunger: number | null
  satiety: number | null
  usesSupplements: boolean | null
  supplements: string[]
  clinical: boolean | null
  otherHabits: string
}

export const EMPTY_WEEK: WeekDay[] = Array.from({ length: 7 }, () => ({ type: 'rest', time: '' }))

const numText = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))

/** Último peso y última altura registrados (la medición más reciente que tenga cada uno). */
export function latestBody(measurements: WithId<BodyMeasurementDoc>[]) {
  return {
    weightKg: measurements.find((m) => m.weightKg != null)?.weightKg ?? null,
    heightCm: measurements.find((m) => m.heightCm != null)?.heightCm ?? null,
  }
}

/** Datos de base de su fuente única según la modalidad. */
export function readBase(owner: NutritionOwner, profile: NutritionProfileDoc | null): Required<NutritionBase> {
  const stored = profile?.base ?? {}
  const i = owner.intake
  const c = owner.client
  if (owner.role === 'client')
    return {
      birthDate: i?.birthDate ?? '',
      sex: i?.sex ?? '',
      sport: i?.sport ?? '',
      level: i?.level ?? '',
      sleepHours: i?.sleepHours ?? null,
      dailyActivity: i?.dailyActivity ?? '',
    }
  if (owner.role === 'independent')
    return {
      birthDate: c?.birthDate ?? '',
      sex: c?.sex ?? '',
      level: c?.level ?? '',
      sport: stored.sport ?? '',
      sleepHours: stored.sleepHours ?? null,
      dailyActivity: stored.dailyActivity ?? '',
    }
  return {
    birthDate: stored.birthDate ?? '',
    sex: stored.sex ?? '',
    sport: stored.sport ?? '',
    level: stored.level ?? '',
    sleepHours: stored.sleepHours ?? null,
    dailyActivity: stored.dailyActivity ?? '',
  }
}

export function formFromDocs(
  owner: NutritionOwner,
  profile: NutritionProfileDoc | null,
  health: NutritionHealthDoc | null,
  calendar: ActivityCalendarDoc | null,
  body: { weightKg: number | null; heightCm: number | null },
): QuestionnaireForm {
  const base = readBase(owner, profile)
  return {
    birthDate: base.birthDate,
    sex: base.sex,
    heightCm: numText(body.heightCm),
    weightKg: numText(body.weightKg),
    weightTrend: profile?.weightTrend ?? '',
    hasTarget: profile?.targetWeightKg != null,
    targetWeightKg: numText(profile?.targetWeightKg),

    goals: profile?.goals ?? [],

    sport: base.sport,
    level: base.level,
    week: calendar?.week?.length === 7 ? calendar.week : EMPTY_WEEK,
    sessionMinutes: numText(profile?.activity.sessionMinutes),
    trainingTime: profile?.activity.trainingTime ?? '',
    // Si ha apuntado competiciones en el Calendario, compite aunque el cuestionario dijera otra cosa (así no se borran).
    competes: calendar?.competitions?.length ? true : (profile?.activity.competes ?? null),
    competitions: calendar?.competitions ?? [],
    dailyActivity: base.dailyActivity,

    mealsPerDay: numText(profile?.food.mealsPerDay),
    mealTimes: profile?.food.mealTimes ?? '',
    favorites: profile?.food.favorites ?? [],
    dislikes: profile?.food.dislikes ?? [],
    preferences: profile?.food.preferences ?? [],
    allergies: health?.allergies ?? [],
    intolerances: health?.intolerances ?? [],
    restrictions: health?.restrictions ?? [],
    restrictionNotes: health?.restrictionNotes ?? '',
    excluded: health?.excluded ?? [],

    organization: profile?.organization ?? { cookingTime: '', budget: '', whoCooks: '', eatsOut: '', portable: null },

    sleepHours: numText(base.sleepHours),
    waterLiters: numText(profile?.habits.waterLiters),
    hunger: profile?.habits.hunger ?? null,
    satiety: profile?.habits.satiety ?? null,
    usesSupplements: health?.usesSupplements ?? null,
    supplements: health?.supplements ?? [],
    clinical: health?.clinical ?? null,
    otherHabits: profile?.habits.otherHabits ?? '',
  }
}

/** Edad cumplida en años a partir de AAAA-MM-DD, o null si la fecha no es válida. */
export function ageFrom(birthDate: string, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  let age = now.getFullYear() - y
  if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) age--
  return age
}

function inRange(text: string, min: number, max: number, required: boolean, msg: string): string | undefined {
  if (!text.trim()) return required ? 'Obligatorio.' : undefined
  const n = parseNumber(text)
  return n == null || n < min || n > max ? msg : undefined
}

/** Errores de un paso (clave del campo → mensaje). Vacío si se puede continuar. */
export function validateStep(step: number, f: QuestionnaireForm): Record<string, string> {
  const e: Record<string, string | undefined> = {}
  if (step === 0) {
    const age = ageFrom(f.birthDate)
    if (!f.birthDate) e.birthDate = 'Obligatorio.'
    else if (age == null || age > 100) e.birthDate = 'Fecha no válida.'
    else if (age < NUTRITION_LIMITS.minAge) e.birthDate = `ALM Nutrition es para mayores de ${NUTRITION_LIMITS.minAge} años.`
    e.heightCm = inRange(f.heightCm, 100, 250, true, 'Entre 100 y 250 cm.')
    e.weightKg = inRange(f.weightKg, 20, 300, true, 'Entre 20 y 300 kg.')
    if (f.hasTarget) e.targetWeightKg = inRange(f.targetWeightKg, 20, 300, true, 'Entre 20 y 300 kg.')
  }
  if (step === 1 && f.goals.length === 0) e.goals = 'Elige al menos un objetivo.'
  if (step === 2) {
    e.sessionMinutes = inRange(f.sessionMinutes, 0, 600, false, 'Entre 0 y 600 minutos.')
    if (f.competes)
      f.competitions.forEach((c, i) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(c.date) || !c.name.trim()) e[`competition${i}`] = 'Pon la fecha y el nombre.'
      })
  }
  if (step === 3) {
    e.mealsPerDay = inRange(f.mealsPerDay, 1, 8, false, 'Entre 1 y 8 comidas.')
    f.allergies.forEach((a, i) => {
      if (a.code === 'other' && !a.label.trim()) e[`allergy${i}`] = 'Escribe a qué eres alérgico.'
    })
    f.intolerances.forEach((t, i) => {
      if (t.code === 'other' && !t.label.trim()) e[`intolerance${i}`] = 'Escribe qué intolerancia tienes.'
    })
  }
  if (step === 5) {
    e.sleepHours = inRange(f.sleepHours, 0, 16, false, 'Entre 0 y 16 horas.')
    e.waterLiters = inRange(f.waterLiters, 0, 10, false, 'Entre 0 y 10 litros.')
  }
  return Object.fromEntries(Object.entries(e).filter((x): x is [string, string] => !!x[1]))
}

const clean = (list: string[]) =>
  [...new Set(list.map((s) => s.trim().slice(0, NUTRITION_LIMITS.tagLength)).filter(Boolean))].slice(0, NUTRITION_LIMITS.tags)

/** Valores de base del formulario, en el formato de la ficha. */
function baseValues(f: QuestionnaireForm): Required<NutritionBase> {
  return {
    birthDate: f.birthDate,
    sex: f.sex,
    sport: f.sport.trim().slice(0, 200),
    level: f.level,
    sleepHours: parseNumber(f.sleepHours),
    dailyActivity: f.dailyActivity,
  }
}

/** Lo que va a `base` de nutritionProfiles: solo lo que no tiene otra fuente en su modalidad. */
function storedBase(owner: NutritionOwner, b: Required<NutritionBase>): NutritionBase {
  if (owner.role === 'client') return {}
  if (owner.role === 'independent') return { sport: b.sport, sleepHours: b.sleepHours, dailyActivity: b.dailyActivity }
  return b
}

function profileData(owner: NutritionOwner, f: QuestionnaireForm, step: number, existing: NutritionProfileDoc | null, finished: boolean) {
  return {
    base: storedBase(owner, baseValues(f)),
    weightTrend: f.weightTrend,
    targetWeightKg: f.hasTarget ? parseNumber(f.targetWeightKg) : null,
    goals: f.goals,
    activity: {
      sessionMinutes: parseNumber(f.sessionMinutes),
      trainingTime: f.trainingTime,
      competes: f.competes,
    },
    food: {
      mealsPerDay: parseNumber(f.mealsPerDay),
      mealTimes: f.mealTimes.trim().slice(0, NUTRITION_LIMITS.shortText),
      favorites: clean(f.favorites),
      dislikes: clean(f.dislikes),
      preferences: f.preferences,
    },
    organization: f.organization,
    habits: {
      waterLiters: parseNumber(f.waterLiters),
      hunger: f.hunger,
      satiety: f.satiety,
      otherHabits: f.otherHabits.trim().slice(0, NUTRITION_LIMITS.text),
    },
    step: Math.max(existing?.step ?? 0, step + 1),
    completedAt: existing?.completedAt ?? (finished ? serverTimestamp() : null),
    updatedAt: serverTimestamp(),
  }
}

function healthData(f: QuestionnaireForm) {
  return {
    allergies: f.allergies
      .map((a) => ({ code: a.code, label: a.label.trim().slice(0, NUTRITION_LIMITS.tagLength), severity: a.severity }))
      .slice(0, NUTRITION_LIMITS.allergies),
    intolerances: f.intolerances
      .map((t) => ({ code: t.code, label: t.label.trim().slice(0, NUTRITION_LIMITS.tagLength) }))
      .slice(0, NUTRITION_LIMITS.intolerances),
    restrictions: f.restrictions.slice(0, NUTRITION_LIMITS.restrictions),
    restrictionNotes: f.restrictionNotes.trim().slice(0, NUTRITION_LIMITS.shortText),
    excluded: clean(f.excluded),
    usesSupplements: f.usesSupplements,
    supplements: f.usesSupplements ? clean(f.supplements).slice(0, NUTRITION_LIMITS.supplements) : [],
    clinical: f.clinical,
    updatedAt: serverTimestamp(),
  }
}

/**
 * Guarda un paso del cuestionario. Se escribe todo en una sola operación (o todo o nada):
 * el cuestionario y, según el paso, la ficha de base, una medición nueva, el calendario o los datos de salud.
 */
export async function saveQuestionnaireStep(
  db: Firestore,
  owner: NutritionOwner,
  step: number,
  f: QuestionnaireForm,
  existing: NutritionProfileDoc | null,
  body: { weightKg: number | null; heightCm: number | null },
  finished: boolean,
) {
  const batch = writeBatch(db)
  const b = baseValues(f)
  batch.set(doc(db, 'nutritionProfiles', owner.uid), profileData(owner, f, step, existing, finished))

  // Datos de base en su ficha (cliente: clientProfiles; independiente: clients para fecha, sexo y nivel).
  const keysByStep: Record<number, (keyof NutritionBase)[]> = { 0: ['birthDate', 'sex'], 2: ['sport', 'level', 'dailyActivity'], 5: ['sleepHours'] }
  const keys = keysByStep[step] ?? []
  if (owner.role === 'client' && owner.intake && keys.length) {
    batch.update(doc(db, 'clientProfiles', owner.uid), { ...Object.fromEntries(keys.map((k) => [k, b[k]])), updatedAt: serverTimestamp() })
  }
  if (owner.role === 'independent') {
    const own = keys.filter((k) => k === 'birthDate' || k === 'sex' || k === 'level')
    if (own.length) batch.update(doc(db, 'clients', owner.uid), { ...Object.fromEntries(own.map((k) => [k, b[k]])), updatedAt: serverTimestamp() })
  }

  // Peso y altura: si cambian, se guarda una medición nueva (la misma que se ve en Progreso).
  if (step === 0) {
    const weightKg = parseNumber(f.weightKg)
    const heightCm = parseNumber(f.heightCm)
    const newWeight = weightKg !== body.weightKg ? weightKg : null
    const newHeight = heightCm !== body.heightCm ? heightCm : null
    if (newWeight != null || newHeight != null) {
      batch.set(doc(collection(db, 'bodyMeasurements')), {
        trainerId: owner.coachId,
        clientId: owner.uid,
        date: todayISO(),
        weightKg: newWeight,
        heightCm: newHeight,
        waistCm: null,
        hipCm: null,
        chestCm: null,
        armCm: null,
        thighCm: null,
        skinfolds: EMPTY_SKINFOLDS,
        notes: 'Desde ALM Nutrition',
        createdBy: owner.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    }
  }

  if (step === 2) {
    batch.set(doc(db, 'activityCalendars', owner.uid), {
      week: f.week,
      competitions: f.competes
        ? f.competitions
            .map((c) => ({ date: c.date, name: c.name.trim().slice(0, 80), kind: c.kind, ...(c.time ? { time: c.time } : {}) }))
            .sort((a, z) => a.date.localeCompare(z.date))
            .slice(0, NUTRITION_LIMITS.competitions)
        : [],
      updatedAt: serverTimestamp(),
    })
  }

  if (step === 3 || step === 5) batch.set(doc(db, 'nutritionHealth', owner.uid), healthData(f))

  await batch.commit()
}

/** Registra el consentimiento explícito para tratar datos de salud en ALM Nutrition. */
export function giveHealthConsent(db: Firestore, uid: string, existing: NutritionConsentDoc | null) {
  const batch = writeBatch(db)
  batch.set(doc(db, 'nutritionConsents', uid), {
    healthDataAt: serverTimestamp(),
    healthDataVersion: HEALTH_CONSENT_VERSION,
    aiAt: existing?.aiAt ?? null,
    aiVersion: existing?.aiVersion ?? '',
    updatedAt: serverTimestamp(),
  })
  return batch.commit()
}

export function hasHealthConsent(c: NutritionConsentDoc | null | undefined): boolean {
  return !!c?.healthDataAt && c.healthDataVersion === HEALTH_CONSENT_VERSION
}
