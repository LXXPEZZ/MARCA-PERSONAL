/**
 * Conexión con Google Sheets desde el navegador (opción A: la app hace de motor, sin servidor).
 *
 * - Permiso único: drive.file. Solo da acceso a las hojas que crea ALM o que el usuario elige
 *   con el selector de Google; no ve el resto de su Drive.
 * - El permiso (token) dura una hora y vive solo en la memoria de esta pestaña. No se guarda
 *   en Firebase, ni en el navegador, ni en la hoja.
 * - El ID de cliente OAuth y la clave del selector son públicos por diseño (como la configuración
 *   de Firebase). No hay secretos en el código.
 */
import type { Role } from './types'
import {
  TABS,
  TEMPLATE_VERSION,
  a1,
  checkCompatible,
  configRows,
  templateCreateBody,
  templateFormatRequests,
  type CompatResult,
  type ConfigValues,
} from './sheetsTemplate'

const env = import.meta.env

export const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file'

const CLIENT_ID: string = env.VITE_GOOGLE_CLIENT_ID ?? ''
/** Clave para el selector de Google. Si no se indica otra, se usa la de Firebase (hay que permitirle la Picker API). */
const PICKER_KEY: string = env.VITE_GOOGLE_PICKER_API_KEY || env.VITE_FIREBASE_API_KEY || ''
/** Número del proyecto de Google Cloud: va dentro del appId de Firebase (1:NÚMERO:web:…). */
const PROJECT_NUMBER: string = env.VITE_GOOGLE_PROJECT_NUMBER || String(env.VITE_FIREBASE_APP_ID ?? '').split(':')[1] || ''

/** ¿Está configurada la conexión con Google en esta instalación? */
export function googleConfigured(): boolean {
  return Boolean(CLIENT_ID)
}

export type GoogleSheetsErrorCode = 'not_configured' | 'cancelled' | 'needs_auth' | 'not_found' | 'forbidden' | 'quota' | 'network' | 'incompatible' | 'unknown'

export class GoogleSheetsError extends Error {
  readonly code: GoogleSheetsErrorCode
  constructor(message: string, code: GoogleSheetsErrorCode) {
    super(message)
    this.code = code
  }
}

// ---------- Carga de las librerías de Google ----------

/* Tipos mínimos de lo que usamos de las librerías de Google (se cargan desde sus servidores). */
interface TokenResponse {
  access_token?: string
  expires_in?: number
  scope?: string
  error?: string
  error_description?: string
}
interface TokenClient {
  requestAccessToken(overrides?: { prompt?: string; login_hint?: string }): void
}
interface GoogleGlobal {
  accounts: {
    oauth2: {
      initTokenClient(config: {
        client_id: string
        scope: string
        callback: (r: TokenResponse) => void
        error_callback?: (e: { type: string }) => void
      }): TokenClient
      revoke(token: string, done?: () => void): void
      hasGrantedAllScopes(r: TokenResponse, ...scopes: string[]): boolean
    }
  }
  picker?: PickerNamespace
}
interface PickerNamespace {
  PickerBuilder: new () => PickerBuilder
  DocsView: new (viewId: string) => DocsView
  ViewId: { SPREADSHEETS: string }
  Action: { PICKED: string; CANCEL: string }
  Response: { ACTION: string; DOCUMENTS: string }
  Document: { ID: string; NAME: string }
}
interface DocsView {
  setMimeTypes(m: string): DocsView
  setMode(m: unknown): DocsView
  setIncludeFolders(b: boolean): DocsView
}
interface PickerBuilder {
  addView(v: DocsView): PickerBuilder
  setOAuthToken(t: string): PickerBuilder
  setDeveloperKey(k: string): PickerBuilder
  setAppId(id: string): PickerBuilder
  setLocale(l: string): PickerBuilder
  setTitle(t: string): PickerBuilder
  setCallback(cb: (data: Record<string, unknown>) => void): PickerBuilder
  build(): { setVisible(v: boolean): void }
}
declare global {
  interface Window {
    google?: GoogleGlobal
    gapi?: { load(name: string, cb: { callback: () => void; onerror: () => void }): void }
  }
}

const scripts = new Map<string, Promise<void>>()
function loadScript(src: string): Promise<void> {
  let p = scripts.get(src)
  if (!p) {
    p = new Promise<void>((resolve, reject) => {
      const s = document.createElement('script')
      s.src = src
      s.async = true
      s.onload = () => resolve()
      s.onerror = () => {
        scripts.delete(src)
        reject(new GoogleSheetsError('No se ha podido cargar Google. Revisa tu conexión.', 'network'))
      }
      document.head.appendChild(s)
    })
    scripts.set(src, p)
  }
  return p
}

/**
 * Carga por adelantado la librería de acceso de Google. Hay que llamarla al mostrar el panel:
 * así, al pulsar «Conectar», la ventana de Google se abre en el mismo toque y el navegador no la bloquea.
 */
export function preloadGoogle(): Promise<void> {
  if (!googleConfigured()) return Promise.resolve()
  return loadScript('https://accounts.google.com/gsi/client')
}

// ---------- Permiso (token) ----------

let tokenClient: TokenClient | null = null
let current: { token: string; expiresAt: number } | null = null
let pending: { resolve: (t: string) => void; reject: (e: Error) => void } | null = null

/** ¿Hay permiso de Google válido en esta pestaña (al menos 2 minutos más)? */
export function hasValidToken(): boolean {
  return !!current && current.expiresAt - Date.now() > 120_000
}

function ensureTokenClient(): TokenClient {
  const g = window.google
  if (!g?.accounts?.oauth2) throw new GoogleSheetsError('Google aún se está cargando. Vuelve a pulsar en un segundo.', 'network')
  if (!tokenClient) {
    tokenClient = g.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: DRIVE_FILE_SCOPE,
      callback: (r) => {
        const p = pending
        pending = null
        if (!p) return
        if (r.error || !r.access_token) {
          p.reject(new GoogleSheetsError('Google no ha dado permiso. Vuelve a intentarlo.', r.error === 'access_denied' ? 'cancelled' : 'needs_auth'))
          return
        }
        if (!g.accounts.oauth2.hasGrantedAllScopes(r, DRIVE_FILE_SCOPE)) {
          p.reject(new GoogleSheetsError('Hace falta marcar el permiso para ver y editar las hojas de ALM.', 'cancelled'))
          return
        }
        current = { token: r.access_token, expiresAt: Date.now() + (r.expires_in ?? 3600) * 1000 }
        p.resolve(r.access_token)
      },
      error_callback: (e) => {
        const p = pending
        pending = null
        p?.reject(
          e.type === 'popup_closed'
            ? new GoogleSheetsError('Has cerrado la ventana de Google.', 'cancelled')
            : e.type === 'popup_failed_to_open'
              ? new GoogleSheetsError('El navegador ha bloqueado la ventana de Google. Permite ventanas emergentes para esta web.', 'needs_auth')
              : new GoogleSheetsError('No se ha podido conectar con Google.', 'needs_auth'),
        )
      },
    })
  }
  return tokenClient
}

/**
 * Pide (o reutiliza) el permiso de Google. Llamar DENTRO del toque del usuario y sin esperar
 * nada antes: si no, el navegador bloquea la ventana de Google.
 * `consent` fuerza la pantalla de permisos (primera conexión).
 */
export function requestToken(opts: { consent?: boolean; hint?: string } = {}): Promise<string> {
  if (!googleConfigured()) return Promise.reject(new GoogleSheetsError('La conexión con Google aún no está configurada en esta app.', 'not_configured'))
  if (hasValidToken() && !opts.consent) return Promise.resolve(current!.token)
  let client: TokenClient
  try {
    client = ensureTokenClient()
  } catch (e) {
    return Promise.reject(e)
  }
  pending?.reject(new GoogleSheetsError('Se ha cancelado la petición anterior.', 'cancelled'))
  return new Promise<string>((resolve, reject) => {
    pending = { resolve, reject }
    client.requestAccessToken({ prompt: opts.consent ? 'consent' : '', login_hint: opts.hint })
  })
}

/** Token válido sin abrir ventanas (para tareas automáticas). Si no hay, error needs_auth. */
export function tokenOrThrow(): string {
  if (!hasValidToken()) throw new GoogleSheetsError('Pulsa «Reconectar» para volver a dar permiso a Google.', 'needs_auth')
  return current!.token
}

/** Quita el permiso de ALM en la cuenta de Google (al desconectar). */
export function revokeGoogle(): Promise<void> {
  const token = current?.token
  current = null
  const g = window.google
  if (!token || !g?.accounts?.oauth2) return Promise.resolve()
  return new Promise((resolve) => g.accounts.oauth2.revoke(token, () => resolve()))
}

// ---------- Llamadas a la API de Sheets ----------

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets'

async function call<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    })
  } catch {
    throw new GoogleSheetsError('No hay conexión con Google. Los cambios siguen guardados en ALM.', 'network')
  }
  if (res.ok) return (await res.json()) as T
  if (res.status === 401) {
    current = null
    throw new GoogleSheetsError('El permiso de Google ha caducado. Pulsa «Reconectar».', 'needs_auth')
  }
  if (res.status === 403) throw new GoogleSheetsError('ALM no tiene permiso para esta hoja. Elígela de nuevo con «Cambiar hoja».', 'forbidden')
  if (res.status === 404) throw new GoogleSheetsError('No se encuentra la hoja. Puede que se haya borrado o movido a la papelera.', 'not_found')
  if (res.status === 429) throw new GoogleSheetsError('Google está recibiendo demasiadas peticiones. Se reintentará en un minuto.', 'quota')
  throw new GoogleSheetsError('Google Sheets no responde ahora mismo. Se reintentará más tarde.', 'unknown')
}

export function getValues(token: string, spreadsheetId: string, range: string): Promise<{ values?: string[][] }> {
  return call(token, `${SHEETS}/${spreadsheetId}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`)
}

export function updateValues(token: string, spreadsheetId: string, range: string, values: string[][]) {
  return call(token, `${SHEETS}/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=RAW`, {
    method: 'PUT',
    body: JSON.stringify({ range, majorDimension: 'ROWS', values }),
  })
}

export function batchUpdate(token: string, spreadsheetId: string, requests: object[]) {
  return call(token, `${SHEETS}/${spreadsheetId}:batchUpdate`, { method: 'POST', body: JSON.stringify({ requests }) })
}

interface SpreadsheetMeta {
  spreadsheetId: string
  properties: { title: string }
  sheets?: { properties: { sheetId: number; title: string } }[]
}

export function getMeta(token: string, spreadsheetId: string): Promise<SpreadsheetMeta> {
  return call(token, `${SHEETS}/${spreadsheetId}?fields=spreadsheetId,properties.title,sheets.properties(sheetId,title)`)
}

// ---------- Plantilla ----------

export interface LinkedSheet {
  spreadsheetId: string
  name: string
}

/** Crea una hoja nueva con la plantilla de ALM (4 pestañas, formato y protecciones) y rellena CONFIGURACIÓN. */
export async function createTemplate(token: string, opts: { title: string; role: Role; config: Omit<ConfigValues, 'spreadsheetId'> }): Promise<LinkedSheet> {
  const created = await call<SpreadsheetMeta>(token, SHEETS, { method: 'POST', body: JSON.stringify(templateCreateBody(opts.title)) })
  const id = created.spreadsheetId
  await batchUpdate(token, id, templateFormatRequests(opts.role))
  await writeConfig(token, id, { ...opts.config, spreadsheetId: id })
  return { spreadsheetId: id, name: created.properties.title }
}

export function writeConfig(token: string, spreadsheetId: string, values: ConfigValues) {
  return updateValues(token, spreadsheetId, a1('config', 'A1:B10'), configRows(values))
}

/** Comprueba que una hoja elegida por el usuario tenga el formato de la plantilla. */
export async function inspectSheet(token: string, spreadsheetId: string, uid: string): Promise<CompatResult & { name: string }> {
  const meta = await getMeta(token, spreadsheetId)
  const tabTitles = (meta.sheets ?? []).map((s) => s.properties.title)
  const hasTabs = Object.values(TABS).every((t) => tabTitles.includes(t))
  const [header, config] = hasTabs
    ? await Promise.all([getValues(token, spreadsheetId, a1('routines', '1:1')), getValues(token, spreadsheetId, a1('config', 'A1:B20'))])
    : [{ values: [] }, { values: [] }]
  const result = checkCompatible({ tabTitles, routineHeader: header.values?.[0] ?? [], config: config.values ?? [], uid })
  return { ...result, name: meta.properties.title }
}

/** Marca la hoja como desconectada en CONFIGURACIÓN (si aún hay permiso). No borra nada. */
export async function markDisconnected(spreadsheetId: string, values: Omit<ConfigValues, 'status' | 'spreadsheetId'>) {
  if (!hasValidToken()) return
  try {
    await writeConfig(current!.token, spreadsheetId, { ...values, spreadsheetId, status: 'Desconectada' })
  } catch {
    // Si falla no pasa nada: la hoja se queda como estaba y ALM ya no la usa.
  }
}

// ---------- Selector de Google (elegir una hoja existente) ----------

/** Abre el selector oficial de Google para elegir una hoja. Devuelve null si se cierra sin elegir. */
export async function pickSpreadsheet(token: string): Promise<LinkedSheet | null> {
  if (!PICKER_KEY || !PROJECT_NUMBER) throw new GoogleSheetsError('El selector de Google aún no está configurado.', 'not_configured')
  await loadScript('https://apis.google.com/js/api.js')
  await new Promise<void>((resolve, reject) =>
    window.gapi!.load('picker', { callback: resolve, onerror: () => reject(new GoogleSheetsError('No se ha podido abrir el selector de Google.', 'network')) }),
  )
  const picker = window.google!.picker!
  return new Promise((resolve) => {
    const view = new picker.DocsView(picker.ViewId.SPREADSHEETS).setMimeTypes('application/vnd.google-apps.spreadsheet').setIncludeFolders(false)
    new picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(token)
      .setDeveloperKey(PICKER_KEY)
      .setAppId(PROJECT_NUMBER)
      .setLocale('es')
      .setTitle('Elige tu hoja de ALM Performance')
      .setCallback((data) => {
        const action = data[picker.Response.ACTION]
        if (action === picker.Action.PICKED) {
          const doc = (data[picker.Response.DOCUMENTS] as Record<string, string>[])[0]
          resolve({ spreadsheetId: doc[picker.Document.ID], name: doc[picker.Document.NAME] })
        } else if (action === picker.Action.CANCEL) {
          resolve(null)
        }
      })
      .build()
      .setVisible(true)
  })
}

export { TEMPLATE_VERSION }
