import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { Notice } from '../../components/ui/Notice'
import { Spinner } from '../../components/ui/Spinner'
import { formatDate } from '../../lib/dates'
import { db } from '../../lib/firebase'
import {
  GoogleSheetsError,
  createTemplate,
  googleConfigured,
  inspectSheet,
  markDisconnected,
  pickSpreadsheet,
  preloadGoogle,
  requestToken,
  revokeGoogle,
  writeConfig,
} from '../../lib/googleSheets'
import { removeSheetLink, saveSheetLink } from '../../lib/sheetLink'
import { TEMPLATE_VERSION, newSyncId, spreadsheetUrl, templateTitle } from '../../lib/sheetsTemplate'
import type { Role } from '../../lib/types'
import { useSheetLink } from './data'

function message(err: unknown): string {
  if (err instanceof GoogleSheetsError) return err.message
  return 'Algo ha fallado al hablar con Google. Vuelve a intentarlo.'
}

interface Props {
  uid: string
  role: Role
  displayName: string
  email: string
}

/**
 * Zona compacta de Google Sheets dentro de Rutinas: conectar, ver estado, cambiar de hoja y desconectar.
 * No se muestra si la app aún no tiene configurada la conexión con Google.
 */
export function SheetsPanel(props: Props) {
  if (!googleConfigured()) return null
  return <SheetsPanelInner {...props} />
}

function SheetsPanelInner({ uid, role, displayName, email }: Props) {
  const link = useSheetLink(uid)
  const [step, setStep] = useState<'idle' | 'choose' | 'confirmDisconnect'>('idle')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const readOnly = role === 'client'

  // Se carga Google al mostrar el panel para que el toque en «Conectar» abra su ventana sin bloqueos.
  useEffect(() => {
    preloadGoogle().catch(() => undefined)
  }, [])

  async function run(label: string, work: (token: string) => Promise<string | null>) {
    setError(null)
    setNotice(null)
    // La ventana de Google se pide en el mismo toque, antes de cualquier espera.
    const tokenPromise = requestToken({ consent: !link.data, hint: email })
    setBusy(label)
    try {
      const token = await tokenPromise
      const done = await work(token)
      if (done) setNotice(done)
      setStep('idle')
    } catch (err) {
      if (!(err instanceof GoogleSheetsError && err.code === 'cancelled')) setError(message(err))
    } finally {
      setBusy(null)
    }
  }

  function onCreate() {
    void run('Creando tu hoja en Google Drive…', async (token) => {
      const syncId = newSyncId()
      const sheet = await createTemplate(token, {
        title: templateTitle(displayName),
        role,
        config: { uid, role, syncId, lastSync: '', templateVersion: TEMPLATE_VERSION, status: 'Conectada' },
      })
      await saveSheetLink(db, uid, { ...sheet, syncId, templateVersion: TEMPLATE_VERSION })
      return `Hoja «${sheet.name}» creada y vinculada.`
    })
  }

  function onPick() {
    void run('Abriendo tus hojas de Google…', async (token) => {
      const picked = await pickSpreadsheet(token)
      if (!picked) return null
      setBusy('Comprobando la hoja…')
      const check = await inspectSheet(token, picked.spreadsheetId, uid)
      if (!check.ok) throw new GoogleSheetsError(check.reason, 'incompatible')
      const syncId = newSyncId()
      await writeConfig(token, picked.spreadsheetId, {
        uid,
        role,
        spreadsheetId: picked.spreadsheetId,
        syncId,
        lastSync: '',
        templateVersion: TEMPLATE_VERSION,
        status: 'Conectada',
      })
      await saveSheetLink(db, uid, { spreadsheetId: picked.spreadsheetId, name: check.name || picked.name, syncId, templateVersion: TEMPLATE_VERSION })
      return `Hoja «${check.name || picked.name}» vinculada.`
    })
  }

  async function onDisconnect() {
    const current = link.data
    if (!current) return
    setError(null)
    setBusy('Desconectando…')
    try {
      await markDisconnected(current.spreadsheetId, {
        uid,
        role,
        syncId: current.syncId,
        lastSync: current.lastSyncAt ? formatDate(current.lastSyncAt) : '',
        templateVersion: current.templateVersion,
      })
      await removeSheetLink(db, uid)
      await revokeGoogle()
      setNotice('Google Sheets desconectado. Tu hoja sigue en Google Drive, pero ALM ya no la usa.')
      setStep('idle')
    } catch {
      setError('No se ha podido desconectar. Revisa tu conexión y vuelve a intentarlo.')
    } finally {
      setBusy(null)
    }
  }

  if (link.loading) return null
  const data = link.data

  return (
    <section aria-label="Google Sheets" className="rounded-[var(--radius-card)] border border-line bg-card p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden="true">
          <Icon name="sheet" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            Google Sheets
            {data && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${data.status === 'error' ? 'bg-danger/15 text-danger' : 'bg-success/15 text-success'}`}
              >
                {data.status === 'error' ? 'Con errores' : 'Conectada'}
              </span>
            )}
          </p>
          {data ? (
            <p className="text-sm text-muted">
              <a
                href={spreadsheetUrl(data.spreadsheetId)}
                target="_blank"
                rel="noopener noreferrer"
                className="block truncate text-fg underline-offset-2 hover:underline sm:inline"
              >
                {data.name}
              </a>
              <span className="hidden sm:inline"> · </span>
              {data.lastSyncAt ? `Sincronizada ${formatDate(data.lastSyncAt)}` : 'Aún sin sincronizar'}
            </p>
          ) : (
            <p className="text-sm text-muted">
              {readOnly ? 'Consulta tus rutinas también en una hoja de cálculo.' : 'Edita tus rutinas también desde una hoja de cálculo.'}
            </p>
          )}
        </div>

        {busy ? (
          <span className="text-accent">
            <Spinner size={18} label={busy} />
          </span>
        ) : data ? (
          step === 'idle' && (
            <div className="flex w-full gap-1 sm:w-auto">
              <a
                href={spreadsheetUrl(data.spreadsheetId)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-raised px-3 font-display text-sm font-bold tracking-wide hover:border-faint"
              >
                <Icon name="external" size={16} /> Abrir
              </a>
              <Button size="sm" variant="ghost" className="whitespace-nowrap px-2.5" onClick={() => setStep('choose')}>
                Cambiar hoja
              </Button>
              <Button size="sm" variant="ghost" className="whitespace-nowrap px-2.5" onClick={() => setStep('confirmDisconnect')}>
                Desconectar
              </Button>
            </div>
          )
        ) : (
          step === 'idle' && (
            <Button size="sm" onClick={() => setStep('choose')}>
              Conectar Google Sheets
            </Button>
          )
        )}
      </div>

      {!busy && step === 'choose' && (
        <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
          <p className="text-sm text-muted">
            Google te pedirá permiso solo para las hojas que cree ALM o que tú elijas. ALM no ve el resto de tu Drive.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={onCreate}>
              <Icon name="plus" size={16} /> Crear plantilla nueva
            </Button>
            <Button size="sm" variant="secondary" onClick={onPick}>
              Elegir una hoja existente
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setStep('idle')}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {!busy && step === 'confirmDisconnect' && (
        <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
          <p className="text-sm text-muted">ALM dejará de usar esta hoja. La hoja no se borra: seguirá en tu Google Drive.</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="danger" onClick={() => void onDisconnect()}>
              Sí, desconectar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setStep('idle')}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {(error || data?.lastError || notice) && (
        <div className="mt-3 flex flex-col gap-2">
          {error && <Notice tone="error">{error}</Notice>}
          {!error && data?.lastError && <Notice tone="error">{data.lastError}</Notice>}
          {notice && <Notice tone="success">{notice}</Notice>}
        </div>
      )}
    </section>
  )
}
