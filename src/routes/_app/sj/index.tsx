import { Link, createFileRoute } from '@tanstack/react-router'
import { Download, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useLookups, useSDMS } from '@/lib/store'
import { can } from '@/lib/domain/permissions'
import { SJ_STATUS_LABEL, VARIANCE_LABEL, formatDate, formatLiters } from '@/lib/domain/format'
import { sjNextStep, variance } from '@/lib/domain/workflow'
import { filterSJs } from '@/lib/selectors'
import { csvNum, downloadCSV } from '@/lib/csv'
import { FilterBar, useFilters } from '@/components/sdms/filters'
import { DocNo, EmptyState, PageHeader } from '@/components/sdms/page'
import { SJStatusBadge, VarianceBadge } from '@/components/sdms/status'
import { RequirePermission } from '@/components/sdms/guard'

export const Route = createFileRoute('/_app/sj/')({
  component: () => (
    <RequirePermission p="sj.view">
      <SJList />
    </RequirePermission>
  ),
})

const SJ_STATUS_OPTIONS = [
  ...Object.entries(SJ_STATUS_LABEL).map(([value, label]) => ({ value, label })),
  { value: 'var:pending', label: 'Selisih menunggu review' },
  { value: 'var:approved', label: 'Selisih disetujui' },
]

function SJList() {
  const { db, user } = useSDMS()
  const L = useLookups()
  const { f, set, reset } = useFilters()
  const rows = filterSJs(db, user, f)

  const exportCSV = () =>
    downloadCSV(`surat-jalan-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['No. SJ', 'Kode Lacak', 'No. SO', 'Cabang', 'Pelanggan', 'Produk', 'Tgl Rencana', 'Rencana (L)', 'Aktual (L)', 'Selisih (L)', 'Status Selisih', 'Status SJ', 'Kendaraan', 'Pengemudi'],
      ...rows.map((sj) => {
        const so = L.so(sj.soId)
        return [
          sj.number,
          sj.trackingCode,
          so?.number,
          L.branch(sj.branchId)?.name,
          L.customer(so?.customerId)?.name,
          L.product(so?.productId)?.name,
          sj.plannedDate,
          csvNum(sj.plannedQuantity),
          csvNum(sj.actualQuantity),
          csvNum(variance(sj)?.diff),
          VARIANCE_LABEL[sj.varianceStatus],
          SJ_STATUS_LABEL[sj.status],
          sj.vehiclePlate,
          sj.driverName,
        ]
      }),
    ])

  return (
    <>
      <PageHeader
        title="Surat Jalan"
        description="Dokumen pengiriman per SO. Satu SO dapat memiliki beberapa SJ untuk pengiriman parsial."
        actions={
          <>
            <Button variant="outline" onClick={exportCSV} disabled={!rows.length}>
              <Download className="size-4" /> Ekspor CSV
            </Button>
            {can(user, 'sj.create') && (
              <Button asChild>
                <Link to="/sj/new">
                  <Plus className="size-4" /> Terbitkan SJ
                </Link>
              </Button>
            )}
          </>
        }
      />
      <div className="rounded-lg border bg-card shadow-xs">
        <div className="border-b p-3">
          <FilterBar f={f} set={set} reset={reset} statusOptions={SJ_STATUS_OPTIONS} searchPlaceholder="Cari no. SJ/SO, kode lacak, nopol…" />
        </div>
        {rows.length === 0 ? (
          <EmptyState
            title={db.suratJalan.length ? 'Tidak ada SJ yang cocok dengan filter' : 'Belum ada Surat Jalan'}
            description="SJ diterbitkan dari Sales Order yang sudah disetujui."
            action={db.suratJalan.length ? <Button variant="outline" onClick={reset}>Reset filter</Button> : undefined}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="pl-4">No. SJ</TableHead>
                <TableHead className="hidden md:table-cell">No. SO</TableHead>
                <TableHead>Pelanggan</TableHead>
                <TableHead className="hidden lg:table-cell">Tgl. rencana</TableHead>
                <TableHead className="text-right">Rencana</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Aktual</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden pr-4 xl:table-cell">Langkah berikut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((sj) => {
                const so = L.so(sj.soId)
                const v = variance(sj)
                return (
                  <TableRow key={sj.id}>
                    <TableCell className="pl-4">
                      <Link to="/sj/$sjId" params={{ sjId: sj.id }} className="text-primary hover:underline">
                        <DocNo>{sj.number}</DocNo>
                      </Link>
                      <div className="text-[11px] text-muted-foreground">{L.branch(sj.branchId)?.name}</div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {so && (
                        <Link to="/so/$soId" params={{ soId: so.id }} className="hover:underline">
                          <DocNo className="text-muted-foreground">{so.number}</DocNo>
                        </Link>
                      )}
                    </TableCell>
                    <TableCell className="max-w-48 truncate">{L.customer(so?.customerId)?.name}</TableCell>
                    <TableCell className="hidden whitespace-nowrap lg:table-cell">{formatDate(sj.plannedDate)}</TableCell>
                    <TableCell className="text-right tabular">{formatLiters(sj.plannedQuantity)}</TableCell>
                    <TableCell className="hidden text-right tabular sm:table-cell">
                      {formatLiters(sj.actualQuantity)}
                      {v && v.diff !== 0 && (
                        <div className={v.diff < 0 ? 'text-[11px] text-red-700' : 'text-[11px] text-amber-700'}>
                          {v.diff > 0 ? '+' : ''}
                          {formatLiters(v.diff)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <SJStatusBadge status={sj.status} />
                        <VarianceBadge status={sj.varianceStatus} />
                      </div>
                    </TableCell>
                    <TableCell className="hidden pr-4 text-xs text-muted-foreground xl:table-cell">{sjNextStep(sj)?.label ?? '—'}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
        <div className="border-t px-4 py-2 text-xs text-muted-foreground">{rows.length} Surat Jalan</div>
      </div>
    </>
  )
}
