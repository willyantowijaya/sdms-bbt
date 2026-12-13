import { Link, createFileRoute } from '@tanstack/react-router'
import { Ban, Check, FileSignature, Lock, Pencil, Send, Truck, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useLookups, useSDMS } from '@/lib/store'
import { can, canEditSO, hasBranch } from '@/lib/domain/permissions'
import { formatDate, formatDateTime, formatLiters } from '@/lib/domain/format'
import { cancelSO, closeSO, reviewSO, sjForSO, soQuantities, submitSO } from '@/lib/domain/workflow'
import { DocNo, EmptyState, ErrorState, KV, PageHeader, Panel } from '@/components/sdms/page'
import { SJStatusBadge, SOStatusBadge, VarianceBadge } from '@/components/sdms/status'
import { Timeline, useEntityAudit } from '@/components/sdms/timeline'
import { ActionDialog } from '@/components/sdms/action-dialog'

export const Route = createFileRoute('/_app/so/$soId/')({
  component: SODetail,
})

function SODetail() {
  const { soId } = Route.useParams()
  const { db, user, act } = useSDMS()
  const L = useLookups()
  const so = db.salesOrders.find((s) => s.id === soId)
  const sjs = so ? sjForSO(db, so.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : []
  const audit = useEntityAudit([soId, ...sjs.map((s) => s.id)])

  if (!so || !hasBranch(user, so.branchId))
    return (
      <ErrorState
        title="Sales Order tidak ditemukan"
        description="Dokumen tidak ada atau berada di luar cabang akses Anda."
        action={
          <Button asChild variant="outline">
            <Link to="/so">Kembali ke daftar SO</Link>
          </Button>
        }
      />
    )

  const q = soQuantities(so, db.suratJalan)
  const pctDelivered = Math.min(100, (q.delivered / so.quantity) * 100)
  const pctCommitted = Math.min(100, (q.committed / so.quantity) * 100)
  const commercialDpp = so.quantity * (so.unitPrice ?? 0)
  const commercialPpn = commercialDpp * (so.ppnRate ?? 0) / 100
  const commercialPph22 = commercialDpp * (so.pph22Rate ?? 0) / 100
  const commercialPbbkb = commercialDpp * (so.pbbkbRate ?? 0) / 100
  const money = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 }).format(n)
  const canSubmit = canEditSO(user, so)
  const canReview = can(user, 'so.approve') && so.status === 'submitted' && (so.createdBy !== user?.id || user?.role === 'admin')
  const canIssue = can(user, 'sj.create') && so.status === 'approved' && q.remaining > 0
  const canClose = can(user, 'so.close') && so.status === 'approved' && sjs.every((s) => s.status === 'closed' || s.status === 'cancelled')
  const canCancel =
    can(user, 'so.cancel') && !['closed', 'cancelled'].includes(so.status) && sjs.every((s) => s.status === 'cancelled')

  return (
    <>
      <PageHeader
        eyebrow={
          <Link to="/so" className="hover:underline">
            Sales Order
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            <DocNo className="text-xl sm:text-2xl">{so.number}</DocNo>
            <SOStatusBadge status={so.status} />
          </span>
        }
        description={`${L.customer(so.customerId)?.name} · ${L.branch(so.branchId)?.name}`}
        actions={
          <>
            {canSubmit && (
              <Button asChild variant="outline">
                <Link to="/so/$soId/edit" params={{ soId }}>
                  <Pencil className="size-4" /> Ubah
                </Link>
              </Button>
            )}
            {canSubmit && (
              <ActionDialog
                trigger={
                  <Button>
                    <Send className="size-4" /> Ajukan persetujuan
                  </Button>
                }
                title="Ajukan SO untuk persetujuan?"
                description="Supervisor akan mereview SO ini. SO tidak dapat diubah selama menunggu persetujuan."
                confirmLabel="Ajukan"
                onConfirm={() => act((d, u, now) => submitSO(d, u, soId, now), 'SO diajukan.')}
              />
            )}
            {canReview && (
              <>
                <ActionDialog
                  trigger={
                    <Button variant="outline" className="text-red-700">
                      <X className="size-4" /> Tolak
                    </Button>
                  }
                  title="Tolak Sales Order"
                  confirmLabel="Tolak SO"
                  destructive
                  noteLabel="Alasan penolakan"
                  noteRequired
                  onConfirm={(note) => act((d, u, now) => reviewSO(d, u, soId, 'reject', note, now), 'SO ditolak.')}
                />
                <ActionDialog
                  trigger={
                    <Button>
                      <Check className="size-4" /> Setujui
                    </Button>
                  }
                  title="Setujui Sales Order"
                  description={`${formatLiters(so.quantity)} ${L.product(so.productId)?.name} untuk ${L.customer(so.customerId)?.name}. Setelah disetujui, Surat Jalan dapat diterbitkan.`}
                  confirmLabel="Setujui SO"
                  noteLabel="Catatan persetujuan (opsional)"
                  onConfirm={(note) => act((d, u, now) => reviewSO(d, u, soId, 'approve', note, now), 'SO disetujui.')}
                />
              </>
            )}
            {canIssue && (
              <Button asChild>
                <Link to="/sj/new" search={{ soId }}>
                  <Truck className="size-4" /> Terbitkan Surat Jalan
                </Link>
              </Button>
            )}
            {canClose && (
              <ActionDialog
                trigger={
                  <Button variant="outline">
                    <Lock className="size-4" /> Tutup SO
                  </Button>
                }
                title="Tutup Sales Order"
                description={
                  q.remaining > 0
                    ? `Masih ada sisa ${formatLiters(q.remaining)} yang belum dikirim. Jelaskan alasan penutupan.`
                    : 'Seluruh kuantitas telah terkirim.'
                }
                confirmLabel="Tutup SO"
                noteLabel="Catatan penutupan"
                noteRequired={q.remaining > 0}
                onConfirm={(note) => act((d, u, now) => closeSO(d, u, soId, note, now), 'SO ditutup.')}
              />
            )}
            {canCancel && (
              <ActionDialog
                trigger={
                  <Button variant="ghost" className="text-red-700">
                    <Ban className="size-4" /> Batalkan
                  </Button>
                }
                title="Batalkan Sales Order"
                confirmLabel="Batalkan SO"
                destructive
                noteLabel="Alasan pembatalan"
                noteRequired
                onConfirm={(note) => act((d, u, now) => cancelSO(d, u, soId, note, now), 'SO dibatalkan.')}
              />
            )}
          </>
        }
      />

      {so.status === 'rejected' && so.reviewNote && (
        <div role="status" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <strong>Ditolak oleh {L.userName(so.reviewedBy)}:</strong> {so.reviewNote}
        </div>
      )}
      {so.status === 'submitted' && (
        <div role="status" className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Menunggu persetujuan Supervisor sejak {formatDateTime(so.submittedAt)}. Surat Jalan belum dapat diterbitkan.
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Panel title="Kuantitas">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <KV label="Dipesan">{formatLiters(q.ordered)}</KV>
              <KV label="Dialokasikan ke SJ">{formatLiters(q.committed)}</KV>
              <KV label="Terealisasi (aktual)">{formatLiters(q.delivered)}</KV>
              <KV label="Sisa untuk SJ baru">
                <span className={q.remaining > 0 ? 'text-primary' : 'text-muted-foreground'}>{formatLiters(q.remaining)}</span>
              </KV>
            </div>
            <div className="relative mt-4 h-2.5 overflow-hidden rounded-full bg-muted" aria-label={`Terealisasi ${pctDelivered.toFixed(0)}%`}>
              <div className="absolute inset-y-0 left-0 rounded-full bg-chart-3" style={{ width: `${pctCommitted}%` }} />
              <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${pctDelivered}%` }} />
            </div>
            <div className="mt-2 flex gap-4 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-primary" /> Terealisasi
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-chart-3" /> Dialokasikan
              </span>
            </div>
          </Panel>

          <Panel title={`Surat Jalan (${sjs.length})`} bodyClassName="p-0">
            {sjs.length === 0 ? (
              <EmptyState
                title="Belum ada Surat Jalan"
                description={so.status === 'approved' ? 'Terbitkan SJ untuk pengiriman pertama.' : 'SJ dapat diterbitkan setelah SO disetujui.'}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">No. SJ</TableHead>
                    <TableHead className="hidden sm:table-cell">Tgl. rencana</TableHead>
                    <TableHead className="text-right">Rencana</TableHead>
                    <TableHead className="text-right">Aktual</TableHead>
                    <TableHead className="pr-4">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sjs.map((sj) => (
                    <TableRow key={sj.id}>
                      <TableCell className="pl-4">
                        <Link to="/sj/$sjId" params={{ sjId: sj.id }} className="text-primary hover:underline">
                          <DocNo>{sj.number}</DocNo>
                        </Link>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">{formatDate(sj.plannedDate)}</TableCell>
                      <TableCell className="text-right tabular">{formatLiters(sj.plannedQuantity)}</TableCell>
                      <TableCell className="text-right tabular">
                        {formatLiters(sj.actualQuantity)}
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex flex-wrap gap-1">
                          <SJStatusBadge status={sj.status} />
                          <VarianceBadge status={sj.varianceStatus} />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title="Informasi komersial & perpajakan">
            <dl className="grid grid-cols-2 gap-4">
              <KV label="No. PO pelanggan" className="col-span-2">{so.poNumber || '—'}</KV>
              <KV label="Harga jual / liter">{money(so.unitPrice ?? 0)}</KV>
              <KV label="DPP">{money(commercialDpp)}</KV>
              <KV label={`PPN (${so.ppnRate ?? 0}%)`}>{money(commercialPpn)}</KV>
              <KV label={`PBBKB (${so.pbbkbRate ?? 0}%)`}>{money(commercialPbbkb)}</KV>
              <KV label={`PPh 22 (${so.pph22Rate ?? 0}%)`}>{money(commercialPph22)}</KV>
              <KV label="Nilai sebelum perlakuan PPh 22" className="col-span-2"><strong>{money(commercialDpp + commercialPpn + commercialPbbkb)}</strong></KV>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">PPh 22 ditampilkan terpisah. Dasar pengenaan dan perlakuan pajak harus dikonfirmasi Accounting sesuai ketentuan transaksi.</p>
          </Panel>
          <Panel title="Detail order">
            <dl className="grid grid-cols-2 gap-4">
              <KV label="Cabang">{L.branch(so.branchId)?.name}</KV>
              <KV label="Tanggal order">{formatDate(so.orderDate)}</KV>
              <KV label="Pelanggan" className="col-span-2">
                {L.customer(so.customerId)?.name}
              </KV>
              <KV label="Produk" className="col-span-2">
                {L.product(so.productId)?.name}
              </KV>
              <KV label="Rencana kirim">{formatDate(so.deliveryDate)}</KV>
              <KV label="Dibuat oleh">{L.userName(so.createdBy)}</KV>
              <KV label="Alamat pengiriman" className="col-span-2">
                {so.deliveryAddress}
              </KV>
              {so.deliveryNotes && (
                <KV label="Instruksi pengiriman" className="col-span-2">
                  {so.deliveryNotes}
                </KV>
              )}
              {so.notes && (
                <KV label="Catatan" className="col-span-2">
                  {so.notes}
                </KV>
              )}
              {so.reviewedAt && (
                <KV label="Direview" className="col-span-2">
                  <span className="flex items-center gap-1.5">
                    <FileSignature className="size-3.5 text-muted-foreground" />
                    {L.userName(so.reviewedBy)} · {formatDateTime(so.reviewedAt)}
                  </span>
                </KV>
              )}
            </dl>
          </Panel>
          <Panel title="Riwayat aktivitas">
            <Timeline
              entries={audit}
              showEntity={(e) => {
                const sj = sjs.find((s) => s.id === e.entityId)
                return sj ? <DocNo className="text-xs text-muted-foreground">{sj.number}</DocNo> : null
              }}
            />
          </Panel>
        </div>
      </div>
    </>
  )
}
