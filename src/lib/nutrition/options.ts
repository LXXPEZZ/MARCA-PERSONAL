import type {
  AllergySeverity,
  DayType,
  NutritionGoal,
  NutritionOrganization,
  TrainingTime,
  WeightTrend,
  Competition,
} from './types'

/** Opciones del cuestionario. Los códigos son los que se guardan y comprueban las reglas; los textos, lo que se ve. */

export const GOAL_OPTIONS: [NutritionGoal, string][] = [
  ['fat_loss', 'Pérdida de grasa'],
  ['muscle_gain', 'Ganancia muscular'],
  ['recomposition', 'Recomposición corporal'],
  ['maintenance', 'Mantenimiento'],
  ['performance', 'Mejorar el rendimiento'],
  ['recovery', 'Mejorar la recuperación'],
  ['habits', 'Mejorar mis hábitos'],
]

export const WEIGHT_TREND_OPTIONS: [WeightTrend, string][] = [
  ['losing', 'Bajando'],
  ['stable', 'Estable'],
  ['gaining', 'Subiendo'],
  ['unknown', 'No lo sé'],
]

export const DAY_TYPE_OPTIONS: [DayType, string][] = [
  ['rest', 'Descanso'],
  ['light', 'Ligero'],
  ['intense', 'Intenso'],
  ['competition', 'Competición'],
]

export const TIME_OPTIONS: [TrainingTime, string][] = [
  ['', 'Sin hora fija'],
  ['morning', 'Mañana'],
  ['midday', 'Mediodía'],
  ['afternoon', 'Tarde'],
  ['evening', 'Noche'],
  ['varies', 'Varía'],
]

export const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

export const COMPETITION_KIND_OPTIONS: [Competition['kind'], string][] = [
  ['match', 'Partido'],
  ['race', 'Carrera o prueba'],
  ['tournament', 'Torneo'],
  ['other', 'Otra'],
]

/** Los 14 alérgenos de declaración obligatoria en la UE (Reglamento 1169/2011). */
export const EU_ALLERGENS: [string, string][] = [
  ['gluten', 'Cereales con gluten'],
  ['crustaceans', 'Crustáceos'],
  ['egg', 'Huevo'],
  ['fish', 'Pescado'],
  ['peanut', 'Cacahuete'],
  ['soy', 'Soja'],
  ['milk', 'Leche'],
  ['nuts', 'Frutos de cáscara'],
  ['celery', 'Apio'],
  ['mustard', 'Mostaza'],
  ['sesame', 'Sésamo'],
  ['sulphites', 'Sulfitos'],
  ['lupin', 'Altramuces'],
  ['molluscs', 'Moluscos'],
]

export const SEVERITY_OPTIONS: [AllergySeverity, string][] = [
  ['', 'No lo sé'],
  ['mild', 'Leve'],
  ['moderate', 'Moderada'],
  ['severe', 'Grave (anafilaxia)'],
]

export const INTOLERANCE_OPTIONS: [string, string][] = [
  ['celiac', 'Celiaquía'],
  ['lactose', 'Lactosa'],
  ['fructose', 'Fructosa'],
  ['sorbitol', 'Sorbitol'],
  ['histamine', 'Histamina'],
  ['non_celiac_gluten', 'Sensibilidad al gluten no celíaca'],
]

export const RESTRICTION_OPTIONS: [string, string][] = [
  ['vegetarian', 'Vegetariana'],
  ['vegan', 'Vegana'],
  ['pescatarian', 'Pescetariana'],
  ['halal', 'Halal'],
  ['kosher', 'Kosher'],
  ['no_pork', 'Sin cerdo'],
  ['no_alcohol', 'Sin alcohol'],
]

export const PREFERENCE_OPTIONS: [string, string][] = [
  ['mediterranean', 'Mediterránea'],
  ['simple', 'Recetas sencillas'],
  ['batch', 'Cocinar por lotes'],
  ['high_protein', 'Rica en proteína'],
  ['plant_based', 'Más vegetal'],
  ['spicy', 'Picante'],
  ['sweet_breakfast', 'Desayuno dulce'],
  ['savory_breakfast', 'Desayuno salado'],
]

export const COOKING_TIME_OPTIONS: [NutritionOrganization['cookingTime'], string][] = [
  ['', 'Sin indicar'],
  ['none', 'Casi nada'],
  ['short', 'Menos de 15 min por comida'],
  ['medium', '15 a 30 min'],
  ['long', 'Más de 30 min'],
]

export const BUDGET_OPTIONS: [NutritionOrganization['budget'], string][] = [
  ['', 'Sin indicar'],
  ['low', 'Ajustado'],
  ['medium', 'Medio'],
  ['high', 'Holgado'],
]

export const WHO_COOKS_OPTIONS: [NutritionOrganization['whoCooks'], string][] = [
  ['', 'Sin indicar'],
  ['me', 'Yo'],
  ['other', 'Otra persona'],
  ['shared', 'Compartido'],
]

export const EATS_OUT_OPTIONS: [NutritionOrganization['eatsOut'], string][] = [
  ['', 'Sin indicar'],
  ['rarely', 'Casi nunca'],
  ['sometimes', 'Alguna vez por semana'],
  ['often', 'Varias veces por semana'],
  ['daily', 'A diario'],
]

export const ACTIVITY_LEVEL_OPTIONS: [string, string][] = [
  ['', 'Sin indicar'],
  ['low', 'Baja (trabajo sentado, poco movimiento)'],
  ['moderate', 'Media (camino o estoy de pie a menudo)'],
  ['high', 'Alta (trabajo físico o muy activo)'],
]

export function label(options: readonly (readonly [string, string])[], code: string): string {
  return options.find(([c]) => c === code)?.[1] ?? code
}
