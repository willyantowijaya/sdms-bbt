import { useLookups, useSDMS } from '@/lib/store'
import { formatDateTime, ROLE_LABEL } from '@/lib/domain/format'
import type { AuditEntry } from '@/lib/domain/types'
import { EmptyState } from './page'

export function useEntityAudit(ids: string[]) {
  const { db } = useSDMS()
  return db.audit.filter((a) => ids.includes(a.entityId)).sort((a, b) => b.at.localeCompare(a.at))
}

export function Timeline({ entries, showEntity }: { entries: AuditEntry[]; showEntity?: (e: AuditEntry) => React.ReactNode }) {
  const L = useLookups()
  if (!entries.length) return <EmptyState title="Belum ada aktivitas" />
  return (
    <ol className="relative space-y-4 border-l border-border pl-5">
      {entries.map((e) => {
        const u = L.user(e.userId)
        return (
          <li key={e.id} className="relative">
            <span className="absolute -left-[25px] top-1 size-2.5 rounded-full border-2 border-card bg-primary ring-1 ring-primary/30" aria-hidden />
            <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <span className="font-medium">{e.action}</span>
              {showEntity?.(e)}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {formatDateTime(e.at)} · {u?.name ?? e.userId}
              {u && ` (${ROLE_LABEL[u.role]})`}
            </div>
            {e.note && <p className="mt-1 rounded-md bg-muted px-2 py-1 text-xs text-foreground/80">“{e.note}”</p>}
          </li>
        )
      })}
    </ol>
  )
}
