import type { IconName } from '../../components/ui/Icon'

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
    ready: false,
  },
  {
    path: 'seguimiento',
    label: 'Seguimiento',
    title: 'Mi seguimiento',
    description: 'Peso, cumplimiento, agua, hambre, saciedad y digestión, con gráficas.',
    icon: 'chart',
    ready: false,
  },
  {
    path: 'compra',
    label: 'Compra',
    title: 'Lista de la compra',
    description: 'Se crea sola con tu plan, agrupada por categorías. Marca, edita o añade productos.',
    icon: 'cart',
    ready: false,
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

export function sectionByPath(path: string): NutritionSection | undefined {
  return NUTRITION_SECTIONS.find((s) => s.path === path)
}
