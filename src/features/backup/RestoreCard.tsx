import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Notice } from '../../components/ui/Notice'
import { errorMessage } from '../../lib/errors'
import { exportTrainerData } from '../../lib/exportData'
import { db } from '../../lib/firebase'
import { MAX_BACKUP_BYTES, NOT_RESTORED, applyRestore, checkBackup, planRestore, type RestorePlan } from '../../lib/restore'

/**
 * Restaurar una copia descargada con «Exportar todo». Primero enseña qué se añadiría y solo escribe al confirmar.
 * Nunca cambia ni borra lo que ya hay.
 */
export function RestoreCard({ scope, uid }: { scope: 'trainer' | 'independent'; uid: string }) {
  const [plan, setPlan] = useState<RestorePlan | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [message, setMessage] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null)

  async function onFile(file: File) {
    setPlan(null)
    setMessage(null)
    if (file.size > MAX_BACKUP_BYTES) {
      setMessage({ tone: 'error', text: 'El archivo es demasiado grande (máximo 20 MB).' })
      return
    }
    setBusy(true)
    try {
      let raw: unknown
      try {
        raw = JSON.parse(await file.text())
      } catch {
        setMessage({ tone: 'error', text: 'No se puede leer el archivo. Elige el .json que descargaste con «Exportar todo».' })
        return
      }
      const checked = checkBackup(raw, uid, scope)
      if ('error' in checked) {
        setMessage({ tone: 'error', text: checked.error })
        return
      }
      // Lo que hay ahora en la app, para añadir solo lo que falta.
      const current = await exportTrainerData(db, uid, scope === 'independent')
      const clients = new Set(current.collections.clients.map((c) => c.id as string))
      const p = planRestore(checked.file, current, clients, uid)
      if (!p.total) setMessage({ tone: 'info', text: 'No falta nada: todo lo de esta copia ya está en la app.' })
      else setPlan(p)
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  async function onRestore() {
    if (!plan) return
    setBusy(true)
    setProgress(0)
    try {
      const r = await applyRestore(db, plan, uid, setProgress)
      setPlan(null)
      setMessage(
        r.failed
          ? { tone: 'error', text: `Restaurados ${r.added} registros. ${r.failed} no se han podido añadir (puede que ya existieran o que su cliente ya no esté activo).` }
          : { tone: 'success', text: `Restaurados ${r.added} registros. Ya los tienes en la app.` },
      )
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  const orphans = plan?.rows.reduce((n, r) => n + r.orphan, 0) ?? 0

  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-bold">Restaurar una copia</h2>
        <p className="mt-1 text-sm text-muted">
          Si se borró algo por error, elige una copia descargada con «Exportar todo». La app solo <span className="font-medium text-fg">añade lo que falta</span>: no
          cambia ni borra nada de lo que ya tienes.
        </p>
      </div>
      {!plan && (
        <label className="flex flex-col gap-1 text-sm">
          <span className="sr-only">Archivo de copia de seguridad</span>
          <input
            type="file"
            accept=".json,application/json"
            disabled={busy}
            aria-label="Archivo de copia de seguridad"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void onFile(f)
            }}
            className="text-sm text-muted file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-raised file:px-4 file:font-medium file:text-fg"
          />
        </label>
      )}
      {busy && !plan && <p className="text-sm text-faint">Comparando la copia con lo que hay ahora…</p>}
      {plan && (
        <div className="flex flex-col gap-3 rounded-xl bg-raised p-4">
          <p className="text-sm font-semibold">
            Copia del {new Date(plan.exportedAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}: se añadirían {plan.total} registros
          </p>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs text-faint">
                <th className="py-1 font-medium">Qué</th>
                <th className="py-1 text-right font-medium">Se añaden</th>
                <th className="py-1 text-right font-medium">Ya están</th>
              </tr>
            </thead>
            <tbody>
              {plan.rows
                .filter((r) => r.add.length || r.existing || r.orphan)
                .map((r) => (
                  <tr key={r.key} className="border-t border-line">
                    <td className="py-1.5">{r.label}</td>
                    <td className="py-1.5 text-right font-semibold tabular-nums">{r.add.length}</td>
                    <td className="py-1.5 text-right text-muted tabular-nums">{r.existing}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          {orphans > 0 && <p className="text-xs text-faint">{orphans} registros son de clientes que ya no están vinculados y no se pueden restaurar.</p>}
          <p className="text-xs text-faint">No se restauran: {NOT_RESTORED.toLowerCase()}. La fecha de creación de lo restaurado será la de hoy.</p>
          <div className="flex flex-wrap gap-2">
            <Button loading={busy} onClick={onRestore}>
              {busy ? `Restaurando ${progress} de ${plan.total}…` : `Añadir ${plan.total} registros`}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setPlan(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </Card>
  )
}
