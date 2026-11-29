import { useState } from 'react'
import { Icon } from '../../components/ui/Icon'

/** Muestra el enlace con botones para copiarlo o enviarlo por WhatsApp. */
export function ShareInvite({ link, name, compact }: { link: string; name: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false)
  const message = `Hola ${name}, te invito a ALM Performance para seguir tus entrenamientos. Crea tu cuenta aquí: ${link}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copia el enlace:', link)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {!compact && (
        <code className="block select-all break-all rounded-xl border border-line bg-surface px-4 py-3 text-xs text-muted">{link}</code>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={copy}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-raised px-3 text-sm font-medium hover:border-faint"
        >
          <Icon name={copied ? 'check' : 'copy'} size={16} className={copied ? 'text-success' : ''} />
          {copied ? 'Copiado' : 'Copiar enlace'}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-raised px-3 text-sm font-medium hover:border-faint"
        >
          <Icon name="share" size={16} />
          Enviar por WhatsApp
        </a>
      </div>
    </div>
  )
}
