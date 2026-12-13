import { cn } from '@/lib/utils'

export function StatCard({
  label,
  value,
  sub,
  accent,
  icon: Icon,
}: {
  label: string
  value: React.ReactNode
  sub?: React.ReactNode
  accent?: 'warn' | 'bad' | 'ok'
  icon?: React.ComponentType<{ className?: string }>
}) {
  return (
    <div className="rounded-lg border bg-card p-4 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {Icon && <Icon className="size-4 text-muted-foreground" />}
      </div>
      <div
        className={cn(
          'mt-2 text-2xl font-semibold tabular',
          accent === 'warn' && 'text-amber-700',
          accent === 'bad' && 'text-red-700',
          accent === 'ok' && 'text-emerald-700',
        )}
      >
        {value}
      </div>
      {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
    </div>
  )
}

/** Horizontal bar list — label, value, proportional bar. */
export function BarList({
  rows,
  format = (n) => String(n),
}: {
  rows: { label: string; value: number; tone?: string; href?: string }[]
  format?: (n: number) => string
}) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-muted-foreground">{r.label}</span>
          <span className="h-2 overflow-hidden rounded-full bg-muted">
            <span
              className={cn('block h-full rounded-full', r.tone ?? 'bg-primary')}
              style={{ width: `${(r.value / max) * 100}%` }}
            />
          </span>
          <span className="text-right font-medium tabular">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Planned (outline) vs actual (filled) paired bars. */
export function PlannedActual({ rows, format }: { rows: { label: string; planned: number; actual: number }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.planned, r.actual]))
  return (
    <div className="space-y-4">
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-3" /> Rencana
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-1" /> Aktual
        </span>
      </div>
      {rows.map((r) => {
        const diff = r.actual - r.planned
        return (
          <div key={r.label}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium">{r.label}</span>
              <span className={cn('text-xs tabular', diff < 0 ? 'text-red-700' : diff > 0 ? 'text-amber-700' : 'text-muted-foreground')}>
                Selisih {diff > 0 ? '+' : ''}
                {format(diff)}
              </span>
            </div>
            <div className="space-y-1">
              <div className="h-2 rounded-full bg-muted">
                <div className="h-full rounded-full bg-chart-3" style={{ width: `${(r.planned / max) * 100}%` }} />
              </div>
              <div className="h-2 rounded-full bg-muted">
                <div className="h-full rounded-full bg-chart-1" style={{ width: `${(r.actual / max) * 100}%` }} />
              </div>
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-muted-foreground tabular">
              <span>{format(r.planned)}</span>
              <span>{format(r.actual)}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
