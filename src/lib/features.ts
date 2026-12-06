/**
 * Interruptores de funciones. Apagar una función la oculta de la app, pero NO borra datos ni reglas:
 * para volver a mostrarla basta con poner `true` y publicar.
 *
 * 06/12/2026 (revisión crítica): se ocultan para centrar la app en entrenar y progresar.
 * - nutriAi: chat Nutri AI y plan hecho con IA. Sin probar aún en la app publicada y dependen del nivel gratuito de Gemini.
 * - shopping: lista de la compra. Útil, pero lejos del rendimiento; se puede recuperar cuando lo básico esté pulido.
 */
export const FEATURES = {
  nutriAi: false,
  shopping: false,
} as const

export type Feature = keyof typeof FEATURES
