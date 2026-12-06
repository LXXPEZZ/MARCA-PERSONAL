import type { IconName } from '../../components/ui/Icon'
import { FEATURES, type Feature } from '../../lib/features'

/**
 * Apartados de ALM Nutrition. Cada uno es una ruta hija de `<base>/nutricion`.
 * `ready` indica si ya funciona; mientras no, su pantalla lo dice claramente (nunca se simula).
 */
export interface NutritionSection {
  /** Ruta relativa dentro de ALM Nutrition ('' = inicio). */
  path: string
  label: string
  title: string
  description: string
  icon: IconName
  ready: boolean
  /** Si depende de un interruptor de `lib/features.ts`, solo se ve cuando está encendido. */
  feature?: Feature
}

export const NUTRITION_SECTIONS: NutritionSection[] = [
  {
    path: '',
    label: 'Hoy',
    title: 'Resumen del día',
    description: 'Tipo de día, calorías y macros orientativos, comidas de hoy y agua.',
    icon: 'home',
    ready: true,
  },
  {
    path: 'plan',
    label: 'Plan',
    title: 'Plan de alimentación',
    description: 'Tus calorías y macros orientativos por tipo de día y tu semana de comidas en gramos, con alternativas.',
    icon: 'plate',
    ready: true,
  },
  {
    path: 'nutri-ai',
    label: 'Nutri AI',
    title: 'Nutri AI',
    description: 'Asistente de nutrición deportiva que conoce tu perfil y tu plan.',
    icon: 'chat',
    ready: true,
    feature: 'nutriAi',
  },
  {
    path: 'seguimiento',
    label: 'Seguimiento',
    title: 'Mi seguimiento',
    description: 'Peso, cumplimiento, agua, hambre, saciedad y digestión, con gráficas.',
    icon: 'chart',
    ready: true,
  },
  {
    path: 'compra',
    label: 'Compra',
    title: 'Lista de la compra',
    description: 'Se crea sola con tu plan, agrupada por categorías. Marca, edita o añade productos.',
    icon: 'cart',
    ready: true,
    feature: 'shopping',
  },
  {
    path: 'perfil',
    label: 'Perfil',
    title: 'Mi perfil nutricional',
    description: 'Cuestionario, semana de entrenos y competiciones, privacidad y qué compartes.',
    icon: 'user',
    ready: true,
  },
]

/** Apartados que se ven ahora (los apagados en `lib/features.ts` no salen). */
export const VISIBLE_SECTIONS = NUTRITION_SECTIONS.filter((s) => !s.feature || FEATURES[s.feature])

export function sectionByPath(path: string): NutritionSection | undefined {
  return NUTRITION_SECTIONS.find((s) => s.path === path)
}
