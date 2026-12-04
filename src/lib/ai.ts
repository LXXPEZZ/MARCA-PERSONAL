import { FirebaseError } from 'firebase/app'
import type { GenerativeModel, ObjectSchema } from 'firebase/ai'
import { app, usingEmulators } from './firebase'

/**
 * Capa de IA de ALM Nutrition: Firebase AI Logic con la Gemini Developer API (nivel gratuito, plan Spark).
 *
 * - La clave de Gemini nunca llega al navegador: la app habla con Firebase y Firebase con Gemini.
 * - App Check (reCAPTCHA Enterprise) demuestra que la petición sale de esta app. Firebase lo exige para AI Logic.
 * - Los SDK de IA y de App Check se cargan solo cuando alguien usa la IA, para no hacer más pesada la app.
 * - Para cambiar de modelo o de proveedor basta con tocar este archivo.
 */

/** Modelo rápido y sin facturación de la Gemini Developer API. */
export const AI_MODEL = 'gemini-3.5-flash-lite'

/** Tiempo máximo de espera de una respuesta. */
const AI_TIMEOUT_MS = 90_000

const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY

/** ¿Está la IA configurada en esta versión de la app? (En el emulador local no lo está.) */
export function aiConfigured(): boolean {
  return !usingEmulators && !!siteKey
}

let ready: Promise<typeof import('firebase/ai')> | null = null

function loadAi() {
  ready ??= (async () => {
    const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import('firebase/app-check')
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey!), isTokenAutoRefreshEnabled: true })
    return import('firebase/ai')
  })()
  return ready
}

export class AiUnavailableError extends Error {}

/** Pide a Gemini una respuesta en JSON con la forma de `schema`. */
export async function generateJson<T>(prompt: string, buildSchema: (s: typeof import('firebase/ai').Schema) => ObjectSchema, maxOutputTokens: number): Promise<T> {
  if (!aiConfigured()) throw new AiUnavailableError('Nutri AI no está disponible en esta versión de la app.')
  const ai = await loadAi()
  const model: GenerativeModel = ai.getGenerativeModel(
    ai.getAI(app, { backend: new ai.GoogleAIBackend() }),
    {
      model: AI_MODEL,
      generationConfig: { responseMimeType: 'application/json', responseSchema: buildSchema(ai.Schema), temperature: 0.7, maxOutputTokens },
    },
    { timeout: AI_TIMEOUT_MS },
  )
  // Tope total (incluye App Check): si algo se queda colgado, la persona recibe un mensaje en vez de esperar sin fin.
  let timer: ReturnType<typeof setTimeout> | undefined
  const tooLong = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('La IA está tardando demasiado. Vuelve a intentarlo en unos minutos.')), AI_TIMEOUT_MS)
  })
  const result = await Promise.race([model.generateContent(prompt), tooLong]).finally(() => clearTimeout(timer))
  const text = result.response.text()
  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error('La IA ha devuelto una respuesta incompleta. Vuelve a intentarlo.')
  }
}

/** Mensaje claro para cada fallo de la IA. */
export function aiErrorMessage(err: unknown): string {
  if (err instanceof AiUnavailableError) return err.message
  if (err instanceof FirebaseError) {
    const status = (err as FirebaseError & { customErrorData?: { status?: number } }).customErrorData?.status
    if (status === 429 || /quota|exhausted/i.test(err.message)) return 'La IA ha llegado a su límite gratuito por ahora. Vuelve a probar más tarde o mañana.'
    if (err.code.includes('api-not-enabled')) return 'La IA todavía no está activada en Firebase (AI Logic).'
    if (status === 401 || status === 403 || /app.?check/i.test(err.message)) return 'La IA no ha aceptado la petición: falta terminar la configuración de App Check.'
    if (err.code.includes('fetch-error')) return 'No hay conexión con la IA. Comprueba tu cobertura y vuelve a intentarlo.'
  }
  if (err instanceof Error && err.message.startsWith('La IA')) return err.message
  return 'La IA no ha podido responder. Vuelve a intentarlo en unos minutos.'
}
