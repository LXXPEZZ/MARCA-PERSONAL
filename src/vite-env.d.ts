/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string
  readonly VITE_FIREBASE_AUTH_DOMAIN: string
  readonly VITE_FIREBASE_PROJECT_ID: string
  readonly VITE_FIREBASE_APP_ID: string
  readonly VITE_USE_EMULATORS?: string
  /** Google Sheets: ID de cliente OAuth web (público). Vacío = la conexión con Google no se muestra. */
  readonly VITE_GOOGLE_CLIENT_ID?: string
  /** Clave del selector de Google; si falta se usa VITE_FIREBASE_API_KEY. */
  readonly VITE_GOOGLE_PICKER_API_KEY?: string
  /** Número del proyecto de Google Cloud; si falta se saca de VITE_FIREBASE_APP_ID. */
  readonly VITE_GOOGLE_PROJECT_NUMBER?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
