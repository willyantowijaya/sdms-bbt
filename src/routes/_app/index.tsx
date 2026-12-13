import { Link, createFileRoute } from '@tanstack/react-router'
import { AlertTriangle, ClipboardList, FileClock, Gauge, Plus, Truck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useLookups, useSDMS } from '@/lib/store'
import { can } from '@/lib/domain/permissions'
import { SJ_STATUS_LABEL, formatDateTime, formatLiters, formatNumber, ROLE_LABEL } from '@/lib/domain/format'
import type { SJStatus } from '@/lib/domain/types'
import { filterSJs, filterSOs, myTasks } from '@/lib/selectors'
import { FilterBar, useFilters } from '@/components/sdms/filters'
import { DocNo, EmptyState, PageHeader, Panel } from '@/components/sdms/page'
import { BarList, PlannedActual, StatCard } from '@/components/sdms/metrics'
import { SJStatusBadge, SOStatusBadge } from '@/components/sdms/status'
import { Timeline } from '@/components/sdms/timeline'

export const Route = createFileRoute('/_app/')({
  component: Dashboard,
})

const SJ_FLOW: SJStatus[] = ['issued', 'acknowledged', 'loaded', 'returned', 'verified', 'closed']
const SJ_TONES: Record<string, string> = {
  issued: 'bg-chart-2',
  acknowledged: 'bg-chart-1',
  loaded: 'bg-chart-4',
  returned: 'bg-chart-2',
  verified: 'bg-chart-5',
  closed: 'bg-slate-700',
}

function Dashboard() {
  const { db, user } = useSDMS()
  const L = useLookups()
  const { f, set, reset } = useFilters()
  const sos = filterSOs(db, user, { ...f, status: '', q: '' })
  const sjs = filterSJs(db, user, { ...f, q: '', status: '' })
  const tasks = myTasks(db, user)

  const activeSO = sos.filter((s) => s.status === 'approved').length
  const pendingSO = sos.filter((s) => s.status === 'submitted').length
  const inProcess = sjs.filter((s) => ['issued', 'acknowledged'].includes(s.status)).length
  const awaitingDocs = sjs.filter((s) => s.status === 'loaded').length
  const variancePending = sjs.filter((s) => s.varianceStatus === 'pending').length
  const delivered = sjs.reduce((t, s) => t + (s.status !== 'cancelled' && s.actualQuantity != null ? s.actualQuantity : 0), 0)

  const byBranch = db.branches
    .filter((b) => !user?.branchIds.length || user.branchIds.includes(b.id))
    .filter((b) => !f.branchId || b.id === f.branchId)
    .map((b) => {
      const rows = sjs.filter((s) => s.branchId === b.id && s.actualQuantity != null && s.status !== 'cancelled')
      return {
        label: b.name,
        planned: rows.reduce((t, s) => t + s.plannedQuantity, 0),
        actual: rows.reduce((t, s) => t + (s.actualQuantity ?? 0), 0),
      }
    })

  const ids = new Set([...sos.map((s) => s.id), ...sjs.map((s) => s.id)])
  const recent = db.audit
    .filter((a) => ids.has(a.entityId))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8)

  return (
    <>
      <PageHeader
        eyebrow={user ? `${ROLE_LABEL[user.role]} · ${user.branchIds.length ? user.branchIds.map((b) => L.branch(b)?.name).join(', ') : 'Semua cabang'}` : undefined}
        title="Dasbor Operasional"
        description="Ringkasan Sales Order, Surat Jalan, dan dokumen per cabang."
        actions={
          can(user, 'so.create') && (
            <Button asChild>
              <Link to="/so/new">
                <Plus className="size-4" /> Sales Order baru
              </Link>
            </Button>
          )
        }
      />
      <div className="mb-5 rounded-lg border bg-card p-3 shadow-xs">
        <FilterBar f={f} set={set} reset={reset} hide={['q', 'status']} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="SO aktif (disetujui)" value={formatNumber(activeSO)} icon={ClipboardList} sub={`${sos.length} SO total`} />
        <StatCard label="SO menunggu persetujuan" value={formatNumber(pendingSO)} accent={pendingSO ? 'warn' : undefined} icon={FileClock} />
        <StatCard label="SJ di terminal" value={formatNumber(inProcess)} icon={Truck} sub="Diterbitkan / diterima" />
        <StatCard label="Dokumen belum kembali" value={formatNumber(awaitingDocs)} icon={FileClock} sub="Selesai muat" />
        <StatCard label="Selisih menunggu review" value={formatNumber(variancePending)} accent={variancePending ? 'bad' : undefined} icon={AlertTriangle} />
        <StatCard label="Volume terealisasi" value={formatLiters(delivered)} icon={Gauge} sub={`${sjs.length} SJ dalam filter`} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Panel
          title={`Tugas saya (${tasks.length})`}
          className="xl:col-span-2"
          bodyClassName="p-0"
        >
          {tasks.length === 0 ? (
            <EmptyState title="Tidak ada tugas tertunda" description="Semua dokumen yang menjadi tanggung jawab peran Anda sudah ditindaklanjuti." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Dokumen</TableHead>
                  <TableHead>Tindakan</TableHead>
                  <TableHead className="hidden sm:table-cell">Terakhir diperbarui</TableHead>
                  <TableHead className="pr-4 text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.slice(0, 8).map((t) => (
                  <TableRow key={t.key}>
                    <TableCell className="pl-4">
                      <span className="mr-2 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">{t.kind}</span>
                      <DocNo>{t.number}</DocNo>
                    </TableCell>
                    <TableCell>{t.label}</TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">{formatDateTime(t.at)}</TableCell>
                    <TableCell className="pr-4 text-right">
                      <Button asChild size="sm" variant="outline">
                        {t.kind === 'SO' ? (
                          <Link to="/so/$soId" params={{ soId: t.id }}>
                            Buka
                          </Link>
                        ) : (
                          <Link to="/sj/$sjId" params={{ sjId: t.id }}>
                            Buka
                          </Link>
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>

        <Panel title="Status Surat Jalan">
          {sjs.length === 0 ? (
            <EmptyState title="Belum ada SJ" />
          ) : (
            <BarList
              rows={[...SJ_FLOW, 'cancelled' as const].map((s) => ({
                label: SJ_STATUS_LABEL[s],
                value: sjs.filter((x) => x.status === s).length,
                tone: SJ_TONES[s] ?? 'bg-slate-300',
              }))}
              format={formatNumber}
            />
          )}
        </Panel>

        <Panel title="Rencana vs Aktual per cabang" className="xl:col-span-1">
          {byBranch.every((b) => !b.planned) ? (
            <EmptyState title="Belum ada realisasi muat" />
          ) : (
            <PlannedActual rows={byBranch} format={formatLiters} />
          )}
        </Panel>

        <Panel
          title="Sales Order terbaru"
          className="xl:col-span-2"
          bodyClassName="p-0"
          actions={
            <Button asChild size="sm" variant="ghost">
              <Link to="/so">Lihat semua</Link>
            </Button>
          }
        >
          {sos.length === 0 ? (
            <EmptyState title="Tidak ada SO dalam filter ini" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">No. SO</TableHead>
                  <TableHead>Pelanggan</TableHead>
                  <TableHead className="hidden md:table-cell">Cabang</TableHead>
                  <TableHead className="text-right">Kuantitas</TableHead>
                  <TableHead className="pr-4">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sos.slice(0, 6).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="pl-4">
                      <Link to="/so/$soId" params={{ soId: s.id }} className="text-primary hover:underline">
                        <DocNo>{s.number}</DocNo>
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-48 truncate">{L.customer(s.customerId)?.name}</TableCell>
                    <TableCell className="hidden md:table-cell">{L.branch(s.branchId)?.name}</TableCell>
                    <TableCell className="text-right tabular">{formatLiters(s.quantity)}</TableCell>
                    <TableCell className="pr-4">
                      <SOStatusBadge status={s.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>

        <Panel title="Aktivitas terbaru" className="xl:col-span-3">
          <Timeline
            entries={recent}
            showEntity={(e) => {
              const sj = db.suratJalan.find((s) => s.id === e.entityId)
              if (sj)
                return (
                  <Link to="/sj/$sjId" params={{ sjId: sj.id }} className="text-xs text-primary hover:underline">
                    <DocNo>{sj.number}</DocNo> <SJStatusBadge status={sj.status} />
                  </Link>
                )
              const so = db.salesOrders.find((s) => s.id === e.entityId)
              return so ? (
                <Link to="/so/$soId" params={{ soId: so.id }} className="text-xs text-primary hover:underline">
                  <DocNo>{so.number}</DocNo>
                </Link>
              ) : null
            }}
          />
        </Panel>
      </div>
    </>
  )
}
