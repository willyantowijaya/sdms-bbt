import { Link, createFileRoute } from '@tanstack/react-router'
import { Download, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useLookups, useSDMS } from '@/lib/store'
import { can } from '@/lib/domain/permissions'
import { SO_STATUS_LABEL, formatDate, formatLiters } from '@/lib/domain/format'
import { soQuantities } from '@/lib/domain/workflow'
import { filterSOs } from '@/lib/selectors'
import { csvNum, downloadCSV } from '@/lib/csv'
import { FilterBar, useFilters } from '@/components/sdms/filters'
import { DocNo, EmptyState, PageHeader } from '@/components/sdms/page'
import { SOStatusBadge } from '@/components/sdms/status'
import { RequirePermission } from '@/components/sdms/guard'

export const Route = createFileRoute('/_app/so/')({
  component: () => (
    <RequirePermission p="so.view">
      <SOList />
    </RequirePermission>
  ),
})

const STATUS_OPTIONS = Object.entries(SO_STATUS_LABEL).map(([value, label]) => ({ value, label }))

function SOList() {
  const { db, user } = useSDMS()
  const L = useLookups()
  const { f, set, reset } = useFilters()
  const rows = filterSOs(db, user, f).map((so) => ({ so, q: soQuantities(so, db.suratJalan) }))

  const exportCSV = () =>
    downloadCSV(`sales-order-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['No. SO', 'Tanggal Order', 'Cabang', 'Pelanggan', 'Produk', 'Dipesan (L)', 'Dialokasikan SJ (L)', 'Terealisasi (L)', 'Sisa (L)', 'Status'],
      ...rows.map(({ so, q }) => [
        so.number,
        so.orderDate,
        L.branch(so.branchId)?.name,
        L.customer(so.customerId)?.name,
        L.product(so.productId)?.name,
        csvNum(so.quantity),
        csvNum(q.committed),
        csvNum(q.delivered),
        csvNum(q.remaining),
        SO_STATUS_LABEL[so.status],
      ]),
    ])

  return (
    <>
      <PageHeader
        title="Sales Order"
        description="Daftar pesanan penjualan per cabang. Hanya SO berstatus Disetujui yang dapat diterbitkan Surat Jalan."
        actions={
          <>
            <Button variant="outline" onClick={exportCSV} disabled={!rows.length}>
              <Download className="size-4" /> Ekspor CSV
            </Button>
            {can(user, 'so.create') && (
              <Button asChild>
                <Link to="/so/new">
                  <Plus className="size-4" /> Buat SO
                </Link>
              </Button>
            )}
          </>
        }
      />
      <div className="rounded-lg border bg-card shadow-xs">
        <div className="border-b p-3">
          <FilterBar f={f} set={set} reset={reset} statusOptions={STATUS_OPTIONS} />
        </div>
        {rows.length === 0 ? (
          <EmptyState
            title={db.salesOrders.length ? 'Tidak ada SO yang cocok dengan filter' : 'Belum ada Sales Order'}
            description={db.salesOrders.length ? 'Ubah atau reset filter pencarian.' : 'Buat Sales Order pertama untuk memulai alur pengiriman.'}
            action={
              db.salesOrders.length ? (
                <Button variant="outline" onClick={reset}>
                  Reset filter
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="pl-4">No. SO</TableHead>
                <TableHead>Tgl. Order</TableHead>
                <TableHead className="hidden lg:table-cell">Cabang</TableHead>
                <TableHead>Pelanggan</TableHead>
                <TableHead className="hidden xl:table-cell">Produk</TableHead>
                <TableHead className="text-right">Dipesan</TableHead>
                <TableHead className="hidden w-44 md:table-cell">Progres kirim</TableHead>
                <TableHead className="pr-4">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ so, q }) => {
                const pct = Math.min(100, (q.delivered / so.quantity) * 100)
                return (
                  <TableRow key={so.id}>
                    <TableCell className="pl-4">
                      <Link to="/so/$soId" params={{ soId: so.id }} className="text-primary hover:underline">
                        <DocNo>{so.number}</DocNo>
                      </Link>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(so.orderDate)}</TableCell>
                    <TableCell className="hidden lg:table-cell">{L.branch(so.branchId)?.name}</TableCell>
                    <TableCell className="max-w-56 truncate">{L.customer(so.customerId)?.name}</TableCell>
                    <TableCell className="hidden max-w-48 truncate xl:table-cell">{L.product(so.productId)?.name}</TableCell>
                    <TableCell className="text-right tabular">{formatLiters(so.quantity)}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="h-1.5 rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground tabular">
                        {formatLiters(q.delivered)} · sisa {formatLiters(q.remaining)}
                      </div>
                    </TableCell>
                    <TableCell className="pr-4">
                      <SOStatusBadge status={so.status} />
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
        <div className="border-t px-4 py-2 text-xs text-muted-foreground">{rows.length} Sales Order</div>
      </div>
    </>
  )
}
