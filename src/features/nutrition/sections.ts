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
    ready: false,
  },
  {
    path: 'plan',
    label: 'Plan',
    title: 'Plan de alimentación',
    description: 'Tu semana de comidas con ingredientes en gramos, macros, preparación y alternativas.',
    icon: 'plate',
    ready: false,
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
    ready: false,
  },
]

export function sectionByPath(path: string): NutritionSection | undefined {
  return NUTRITION_SECTIONS.find((s) => s.path === path)
}
