import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

export function EmptyState({ title, children, action, icon }: { title: string; children?: ReactNode; action?: ReactNode; icon?: IconName }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-line px-6 py-10 text-center">
      <div aria-hidden="true" className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent">
        {icon ? (
          <Icon name={icon} size={22} />
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 12h12M9 7v10M15 7v10M3 10v4M21 10v4" />
          </svg>
        )}
      </div>
      <h3 className="text-lg font-bold">{title}</h3>
      {children && <div className="max-w-sm text-sm text-muted">{children}</div>}
      {action}
    </div>
  )
}
