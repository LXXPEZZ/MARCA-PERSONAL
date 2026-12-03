/**
 * Plantilla de Google Sheets de ALM Performance: pestañas, columnas y comprobaciones.
 * Aquí no se llama a Google: son datos y funciones puras, para poder probarlas y que la
 * sincronización (fases siguientes) use exactamente las mismas columnas.
 */
import type { Role } from './types'

/** Sube este número si cambian las pestañas o las columnas, para poder migrar hojas antiguas. */
export const TEMPLATE_VERSION = 1

export const TABS = {
  routines: 'RUTINAS',
  exercises: 'EJERCICIOS',
  history: 'HISTORIAL',
  config: 'CONFIGURACIÓN',
} as const
export type TabKey = keyof typeof TABS

/** Identificadores fijos de cada pestaña dentro de la hoja (los usa la API para formatear). */
export const SHEET_IDS: Record<TabKey, number> = { routines: 101, exercises: 102, history: 103, config: 104 }

export interface Column {
  key: string
  header: string
  width: number
  /** La escribe ALM: se avisa antes de cambiarla a mano. */
  locked?: boolean
  /** Columna técnica que no hace falta ver. */
  hidden?: boolean
}

/** Pestaña RUTINAS: una fila por ejercicio de cada día. */
export const ROUTINE_COLUMNS: Column[] = [
  { key: 'programId', header: 'ID de rutina', width: 110, locked: true },
  { key: 'programName', header: 'Rutina', width: 180 },
  { key: 'client', header: 'Cliente', width: 150 },
  { key: 'week', header: 'Semana', width: 100 },
  { key: 'day', header: 'Día', width: 110 },
  { key: 'block', header: 'Bloque', width: 70 },
  { key: 'order', header: 'Orden', width: 60 },
  { key: 'exerciseId', header: 'ID del ejercicio', width: 110, locked: true },
  { key: 'libraryId', header: 'ID de biblioteca', width: 110, locked: true },
  { key: 'exercise', header: 'Ejercicio', width: 200 },
  { key: 'sets', header: 'Series', width: 70 },
  { key: 'reps', header: 'Repeticiones', width: 100 },
  { key: 'load', header: 'Carga', width: 90 },
  { key: 'rest', header: 'Descanso', width: 90 },
  { key: 'tempo', header: 'Tempo', width: 80 },
  { key: 'rir', header: 'RIR', width: 60 },
  { key: 'rpe', header: 'RPE', width: 60 },
  { key: 'notes', header: 'Observaciones', width: 240 },
  { key: 'modifiedAt', header: 'Fecha de modificación', width: 150, locked: true },
  { key: 'version', header: 'Versión', width: 70, locked: true },
  { key: 'origin', header: 'Origen', width: 90, locked: true },
  { key: 'fingerprint', header: 'Huella', width: 90, locked: true, hidden: true },
]

/** Pestaña EJERCICIOS: la biblioteca. */
export const EXERCISE_COLUMNS: Column[] = [
  { key: 'id', header: 'ID', width: 110, locked: true },
  { key: 'name', header: 'Nombre', width: 200 },
  { key: 'muscles', header: 'Grupo muscular', width: 160 },
  { key: 'category', header: 'Categoría', width: 130 },
  { key: 'equipment', header: 'Material', width: 140 },
  { key: 'description', header: 'Descripción', width: 260 },
  { key: 'videoUrl', header: 'URL del vídeo', width: 200 },
  { key: 'notes', header: 'Observaciones', width: 220 },
  { key: 'modifiedAt', header: 'Fecha de modificación', width: 150, locked: true },
  { key: 'fingerprint', header: 'Huella', width: 90, locked: true, hidden: true },
]

/** Pestaña HISTORIAL: la escribe ALM, una fila por cambio. */
export const HISTORY_COLUMNS: Column[] = [
  { key: 'at', header: 'Fecha', width: 150, locked: true },
  { key: 'user', header: 'Usuario', width: 160, locked: true },
  { key: 'program', header: 'Rutina modificada', width: 180, locked: true },
  { key: 'exercise', header: 'Ejercicio afectado', width: 180, locked: true },
  { key: 'before', header: 'Valor anterior', width: 200, locked: true },
  { key: 'after', header: 'Valor nuevo', width: 200, locked: true },
  { key: 'origin', header: 'Origen del cambio', width: 130, locked: true },
  { key: 'status', header: 'Estado de sincronización', width: 170, locked: true },
]

export const CONFIG_COLUMNS: Column[] = [
  { key: 'field', header: 'Campo', width: 260, locked: true },
  { key: 'value', header: 'Valor', width: 340, locked: true },
]

export const COLUMNS: Record<TabKey, Column[]> = {
  routines: ROUTINE_COLUMNS,
  exercises: EXERCISE_COLUMNS,
  history: HISTORY_COLUMNS,
  config: CONFIG_COLUMNS,
}

export const ROLE_LABEL: Record<Role, string> = {
  trainer: 'Entrenador',
  client: 'Cliente',
  independent: 'Entrenamiento independiente',
}

/** Etiquetas de la pestaña CONFIGURACIÓN, en orden (fila 2 en adelante). */
export const CONFIG_FIELDS = {
  uid: 'Identificador de usuario de ALM Performance',
  role: 'Modalidad',
  spreadsheetId: 'Identificador de Google Sheets',
  syncId: 'Identificador de sincronización',
  lastSync: 'Última sincronización',
  templateVersion: 'Versión de plantilla',
  status: 'Estado de conexión',
} as const
export type ConfigKey = keyof typeof CONFIG_FIELDS

export const CONFIG_NOTE = 'ALM no guarda contraseñas, tokens ni claves en esta hoja. No escribas aquí datos de acceso.'

export interface ConfigValues {
  uid: string
  role: Role
  spreadsheetId: string
  syncId: string
  /** Texto ya formateado, o vacío si aún no se ha sincronizado. */
  lastSync: string
  templateVersion: number
  status: 'Conectada' | 'Desconectada' | 'Con errores'
}

/** Filas de la pestaña CONFIGURACIÓN (cabecera incluida), listas para escribir con la API. */
export function configRows(v: ConfigValues): string[][] {
  return [
    CONFIG_COLUMNS.map((c) => c.header),
    [CONFIG_FIELDS.uid, v.uid],
    [CONFIG_FIELDS.role, ROLE_LABEL[v.role]],
    [CONFIG_FIELDS.spreadsheetId, v.spreadsheetId],
    [CONFIG_FIELDS.syncId, v.syncId],
    [CONFIG_FIELDS.lastSync, v.lastSync || 'Pendiente'],
    [CONFIG_FIELDS.templateVersion, String(v.templateVersion)],
    [CONFIG_FIELDS.status, v.status],
    ['', ''],
    ['Nota', CONFIG_NOTE],
  ]
}

/** Lee la pestaña CONFIGURACIÓN (filas Campo | Valor) y devuelve los valores por clave. */
export function parseConfig(rows: string[][]): Partial<Record<ConfigKey, string>> {
  const byLabel = new Map(Object.entries(CONFIG_FIELDS).map(([k, label]) => [normalize(label), k as ConfigKey]))
  const out: Partial<Record<ConfigKey, string>> = {}
  for (const row of rows) {
    const key = byLabel.get(normalize(row[0] ?? ''))
    if (key) out[key] = String(row[1] ?? '').trim()
  }
  return out
}

/** Para comparar cabeceras sin que importen mayúsculas, tildes ni espacios de más. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export type CompatResult = { ok: true } | { ok: false; reason: string }

/**
 * ¿Se puede vincular esta hoja? Debe tener las cuatro pestañas, las columnas de RUTINAS en su sitio
 * y no estar vinculada a otra cuenta de ALM.
 */
export function checkCompatible(input: { tabTitles: string[]; routineHeader: string[]; config: string[][]; uid: string }): CompatResult {
  const titles = new Set(input.tabTitles.map(normalize))
  const missing = Object.values(TABS).filter((t) => !titles.has(normalize(t)))
  if (missing.length) {
    return { ok: false, reason: `A esta hoja le faltan las pestañas ${missing.join(', ')}. Elige una hoja creada con la plantilla de ALM o crea una nueva.` }
  }
  const wrong = ROUTINE_COLUMNS.findIndex((c, i) => normalize(input.routineHeader[i] ?? '') !== normalize(c.header))
  if (wrong !== -1) {
    const col = ROUTINE_COLUMNS[wrong]
    return {
      ok: false,
      reason: `La pestaña RUTINAS no tiene las columnas de la plantilla (la columna ${columnLetter(wrong)} debería ser «${col.header}»).`,
    }
  }
  const owner = parseConfig(input.config).uid
  if (owner && owner !== input.uid) {
    return { ok: false, reason: 'Esta hoja está vinculada a otra cuenta de ALM Performance. Elige otra o crea una nueva.' }
  }
  return { ok: true }
}

/** 0 → A, 25 → Z, 26 → AA. */
export function columnLetter(index: number): string {
  let n = index + 1
  let s = ''
  while (n > 0) {
    const r = (n - 1) % 26
    s = String.fromCharCode(65 + r) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

/** Rango A1 de una pestaña, con comillas (los nombres llevan tildes). */
export function a1(tab: TabKey, range: string): string {
  return `'${TABS[tab]}'!${range}`
}

/** Identificador aleatorio para la sincronización (no es un secreto: solo distingue vínculos). */
export function newSyncId(): string {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Los ID de Google Sheets son letras, números, guiones y guiones bajos. */
export function isSpreadsheetId(id: string): boolean {
  return /^[A-Za-z0-9_-]{20,100}$/.test(id)
}

export function spreadsheetUrl(id: string): string {
  return `https://docs.google.com/spreadsheets/d/${id}/edit`
}

const BRAND = {
  ink: { red: 0.039, green: 0.039, blue: 0.043 },
  cobalt: { red: 0.31, green: 0.486, blue: 1 },
  white: { red: 1, green: 1, blue: 1 },
  band: { red: 0.957, green: 0.965, blue: 0.984 },
  locked: { red: 0.937, green: 0.937, blue: 0.945 },
}

/** Título por defecto de una hoja nueva. */
export function templateTitle(displayName: string): string {
  const name = displayName.trim()
  return name ? `ALM Performance · Rutinas de ${name}` : 'ALM Performance · Rutinas'
}

/**
 * Cuerpo de spreadsheets.create: las cuatro pestañas con sus cabeceras.
 * El formato (anchos, colores, protecciones) va después en templateFormatRequests.
 */
export function templateCreateBody(title: string) {
  const keys = Object.keys(TABS) as TabKey[]
  return {
    properties: { title, locale: 'es_ES', timeZone: 'Europe/Madrid' },
    sheets: keys.map((k, index) => ({
      properties: {
        sheetId: SHEET_IDS[k],
        title: TABS[k],
        index,
        gridProperties: { rowCount: k === 'config' ? 20 : 1000, columnCount: COLUMNS[k].length, frozenRowCount: 1 },
        tabColorStyle: { rgbColor: k === 'config' ? BRAND.ink : BRAND.cobalt },
      },
      data: [
        {
          startRow: 0,
          startColumn: 0,
          rowData: [{ values: COLUMNS[k].map((c) => ({ userEnteredValue: { stringValue: c.header } })) }],
        },
      ],
    })),
  }
}

/** Formato profesional y protecciones de la plantilla (spreadsheets.batchUpdate). */
export function templateFormatRequests(role: Role): object[] {
  const requests: object[] = []
  for (const k of Object.keys(TABS) as TabKey[]) {
    const sheetId = SHEET_IDS[k]
    const cols = COLUMNS[k]
    // Toda la pestaña: Inter, texto ajustado arriba.
    requests.push({
      repeatCell: {
        range: { sheetId },
        cell: { userEnteredFormat: { textFormat: { fontFamily: 'Inter', fontSize: 10 }, verticalAlignment: 'MIDDLE', wrapStrategy: 'CLIP' } },
        fields: 'userEnteredFormat(textFormat,verticalAlignment,wrapStrategy)',
      },
    })
    // Cabecera: fondo negro de la marca, texto blanco en negrita.
    requests.push({
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
        cell: {
          userEnteredFormat: {
            backgroundColorStyle: { rgbColor: BRAND.ink },
            textFormat: { fontFamily: 'Inter', bold: true, fontSize: 10, foregroundColorStyle: { rgbColor: BRAND.white } },
            verticalAlignment: 'MIDDLE',
            padding: { top: 6, bottom: 6, left: 6, right: 6 },
          },
        },
        fields: 'userEnteredFormat(backgroundColorStyle,textFormat,verticalAlignment,padding)',
      },
    })
    requests.push({
      updateDimensionProperties: { range: { sheetId, dimension: 'ROWS', startIndex: 0, endIndex: 1 }, properties: { pixelSize: 34 }, fields: 'pixelSize' },
    })
    cols.forEach((c, i) => {
      requests.push({
        updateDimensionProperties: {
          range: { sheetId, dimension: 'COLUMNS', startIndex: i, endIndex: i + 1 },
          properties: { pixelSize: c.width, hiddenByUser: !!c.hidden },
          fields: 'pixelSize,hiddenByUser',
        },
      })
    })
    if (k !== 'config') {
      // Filas alternas suaves para leer mejor.
      requests.push({
        addBanding: {
          bandedRange: {
            range: { sheetId, startRowIndex: 1, startColumnIndex: 0, endColumnIndex: cols.length },
            rowProperties: { firstBandColorStyle: { rgbColor: BRAND.white }, secondBandColorStyle: { rgbColor: BRAND.band } },
          },
        },
      })
      requests.push({
        setBasicFilter: { filter: { range: { sheetId, startRowIndex: 0, startColumnIndex: 0, endColumnIndex: cols.length } } },
      })
    }
    // Columnas que escribe ALM: gris claro y aviso si alguien las cambia a mano.
    const whole = k === 'history' || k === 'config' || (k === 'routines' && role === 'client')
    if (whole) {
      requests.push({
        addProtectedRange: {
          protectedRange: {
            range: { sheetId },
            description:
              k === 'routines'
                ? 'Solo consulta: tu entrenador gestiona estas rutinas. Lo que cambies aquí no se guarda en ALM.'
                : 'La escribe ALM Performance automáticamente.',
            warningOnly: true,
          },
        },
      })
    } else {
      cols.forEach((c, i) => {
        if (!c.locked) return
        requests.push({
          repeatCell: {
            range: { sheetId, startRowIndex: 1, startColumnIndex: i, endColumnIndex: i + 1 },
            cell: { userEnteredFormat: { backgroundColorStyle: { rgbColor: BRAND.locked } } },
            fields: 'userEnteredFormat.backgroundColorStyle',
          },
        })
        requests.push({
          addProtectedRange: {
            protectedRange: {
              range: { sheetId, startRowIndex: 0, startColumnIndex: i, endColumnIndex: i + 1 },
              description: `«${c.header}» la rellena ALM Performance. Si la cambias, la fila podría no sincronizarse bien.`,
              warningOnly: true,
            },
          },
        })
      })
    }
  }
  // Primera columna de CONFIGURACIÓN en negrita.
  requests.push({
    repeatCell: {
      range: { sheetId: SHEET_IDS.config, startRowIndex: 1, startColumnIndex: 0, endColumnIndex: 1 },
      cell: { userEnteredFormat: { textFormat: { fontFamily: 'Inter', bold: true } } },
      fields: 'userEnteredFormat.textFormat',
    },
  })
  return requests
}
