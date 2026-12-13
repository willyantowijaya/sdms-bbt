import { cn } from '@/lib/utils'
import { SJ_STATUS_LABEL, SO_STATUS_LABEL, VARIANCE_LABEL } from '@/lib/domain/format'
import type { SJStatus, SOStatus, VarianceStatus } from '@/lib/domain/types'

const tone = {
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
  info: 'bg-blue-50 text-blue-800 ring-blue-200',
  navy: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  warn: 'bg-amber-50 text-amber-800 ring-amber-200',
  ok: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  bad: 'bg-red-50 text-red-700 ring-red-200',
  done: 'bg-slate-800 text-white ring-slate-800',
} as const

function Pill({ t, children, className }: { t: keyof typeof tone; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
        tone[t],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden />
      {children}
    </span>
  )
}

const SO_TONE: Record<SOStatus, keyof typeof tone> = {
  draft: 'neutral',
  submitted: 'warn',
  approved: 'ok',
  rejected: 'bad',
  closed: 'done',
  cancelled: 'neutral',
}
const SJ_TONE: Record<SJStatus, keyof typeof tone> = {
  issued: 'info',
  acknowledged: 'navy',
  loaded: 'warn',
  returned: 'info',
  verified: 'ok',
  closed: 'done',
  cancelled: 'neutral',
}
const VAR_TONE: Record<VarianceStatus, keyof typeof tone> = {
  none: 'neutral',
  pending: 'warn',
  approved: 'ok',
  rejected: 'bad',
}

export const SOStatusBadge = ({ status }: { status: SOStatus }) => <Pill t={SO_TONE[status]}>{SO_STATUS_LABEL[status]}</Pill>
export const SJStatusBadge = ({ status }: { status: SJStatus }) => <Pill t={SJ_TONE[status]}>{SJ_STATUS_LABEL[status]}</Pill>
export const VarianceBadge = ({ status }: { status: VarianceStatus }) =>
  status === 'none' ? null : <Pill t={VAR_TONE[status]}>{VARIANCE_LABEL[status]}</Pill>
