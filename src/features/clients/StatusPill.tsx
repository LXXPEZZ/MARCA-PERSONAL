import type { ClientStatus } from '../../lib/types'
import { statusLabel, statusTone } from './data'

export function StatusPill({ status }: { status: ClientStatus }) {
  return <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium ${statusTone[status]}`}>{statusLabel[status]}</span>
}
