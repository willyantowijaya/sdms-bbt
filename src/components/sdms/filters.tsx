import * as React from 'react'
import { Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSDMS } from '@/lib/store'
import { NativeSelect, TextInput } from './page'

export interface Filters {
  q: string
  branchId: string
  customerId: string
  status: string
  from: string
  to: string
}

export const emptyFilters: Filters = { q: '', branchId: '', customerId: '', status: '', from: '', to: '' }

export function useFilters(initial?: Partial<Filters>) {
  const [f, setF] = React.useState<Filters>({ ...emptyFilters, ...initial })
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((p) => ({ ...p, [k]: v }))
  return { f, set, reset: () => setF({ ...emptyFilters, ...initial }) }
}

/** Date-only comparison on YYYY-MM-DD or ISO strings. */
export function inDateRange(value: string | undefined, from: string, to: string) {
  if (!value) return !from && !to
  const d = value.slice(0, 10)
  return (!from || d >= from) && (!to || d <= to)
}

export function FilterBar({
  f,
  set,
  reset,
  statusOptions,
  searchPlaceholder = 'Cari nomor dokumen, pelanggan…',
  hide = [],
}: {
  f: Filters
  set: <K extends keyof Filters>(k: K, v: Filters[K]) => void
  reset: () => void
  statusOptions?: { value: string; label: string }[]
  searchPlaceholder?: string
  hide?: (keyof Filters)[]
}) {
  const { db, user } = useSDMS()
  const branches = db.branches.filter((b) => !user?.branchIds.length || user.branchIds.includes(b.id))
  const dirty = Object.entries(f).some(([, v]) => v)
  const show = (k: keyof Filters) => !hide.includes(k)
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-[minmax(0,2fr)_repeat(5,minmax(0,1fr))_auto]">
      {show('q') && (
        <div className="relative col-span-2 md:col-span-3 xl:col-span-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <TextInput
            aria-label="Cari"
            placeholder={searchPlaceholder}
            value={f.q}
            onChange={(e) => set('q', e.target.value)}
            className="pl-8"
          />
        </div>
      )}
      {show('branchId') && (
        <NativeSelect aria-label="Cabang" value={f.branchId} onChange={(e) => set('branchId', e.target.value)}>
          <option value="">{branches.length > 1 ? 'Semua cabang' : 'Cabang'}</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </NativeSelect>
      )}
      {show('customerId') && (
        <NativeSelect aria-label="Pelanggan" value={f.customerId} onChange={(e) => set('customerId', e.target.value)}>
          <option value="">Semua pelanggan</option>
          {db.customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
      )}
      {show('status') && statusOptions && (
        <NativeSelect aria-label="Status dokumen" value={f.status} onChange={(e) => set('status', e.target.value)}>
          <option value="">Semua status</option>
          {statusOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </NativeSelect>
      )}
      {show('from') && (
        <TextInput type="date" aria-label="Dari tanggal" value={f.from} onChange={(e) => set('from', e.target.value)} />
      )}
      {show('to') && <TextInput type="date" aria-label="Sampai tanggal" value={f.to} onChange={(e) => set('to', e.target.value)} />}
      <Button variant="ghost" onClick={reset} disabled={!dirty} className="h-9">
        <X className="size-4" /> Reset
      </Button>
    </div>
  )
}
