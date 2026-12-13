import { Link, createFileRoute } from '@tanstack/react-router'
import { Ban, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLookups, useSDMS } from '@/lib/store'
import { canActOnSJ, hasBranch } from '@/lib/domain/permissions'
import { formatDate, formatDateTime, formatLiters } from '@/lib/domain/format'
import { cancelSJ, sjNextStep } from '@/lib/domain/workflow'
import { DocNo, ErrorState, KV, PageHeader, Panel } from '@/components/sdms/page'
import { SJStatusBadge, SOStatusBadge, VarianceBadge } from '@/components/sdms/status'
import { Timeline, useEntityAudit } from '@/components/sdms/timeline'
import { ActionDialog } from '@/components/sdms/action-dialog'
import { QR, trackingUrl } from '@/components/sdms/qr'
import { AccountingPanel, SJStepper, TerminalPanel, VarianceReviewActions } from '@/components/sdms/sj-panels'

export const Route = createFileRoute('/_app/sj/$sjId')({
  component: SJDetail,
})

function SJDetail() {
  const { sjId } = Route.useParams()
  const { db, user, act } = useSDMS()
  const L = useLookups()
  const sj = db.suratJalan.find((s) => s.id === sjId)
  const audit = useEntityAudit([sjId])

  if (!sj || !hasBranch(user, sj.branchId))
    return (
      <ErrorState
        title="Surat Jalan tidak ditemukan"
        description="Dokumen tidak ada atau berada di luar cabang akses Anda."
        action={
          <Button asChild variant="outline">
            <Link to="/sj">Kembali ke daftar SJ</Link>
          </Button>
        }
      />
    )
  const so = L.so(sj.soId)!
  const next = sjNextStep(sj)

  return (
    <>
      <PageHeader
        eyebrow={
          <Link to="/sj" className="hover:underline">
            Surat Jalan
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            <DocNo className="text-xl sm:text-2xl">{sj.number}</DocNo>
            <SJStatusBadge status={sj.status} />
            <VarianceBadge status={sj.varianceStatus} />
          </span>
        }
        description={next ? `Langkah berikut: ${next.label}` : undefined}
        actions={
          <>
            {sj.status !== 'cancelled' && (
              <Button asChild variant="outline">
                <a href={`/cetak/sj/${sj.id}`} target="_blank" rel="noopener">
                  <Printer className="size-4" /> Cetak SJ
                </a>
              </Button>
            )}
            {canActOnSJ(user, sj, 'sj.cancel') && (sj.status === 'issued' || sj.status === 'acknowledged') && (
              <ActionDialog
                trigger={
                  <Button variant="ghost" className="text-red-700">
                    <Ban className="size-4" /> Batalkan SJ
                  </Button>
                }
                title="Batalkan Surat Jalan"
                description="Kuantitas SJ akan dikembalikan ke sisa SO."
                confirmLabel="Batalkan SJ"
                destructive
                noteLabel="Alasan pembatalan"
                noteRequired
                onConfirm={(note) => act((d, u, now) => cancelSJ(d, u, sj.id, note, now), 'SJ dibatalkan.')}
              />
            )}
          </>
        }
      />

      <div className="mb-5">
        <SJStepper sj={sj} />
      </div>

      {sj.varianceStatus === 'pending' && (
        <div className="mb-5 flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-amber-900">
            <strong>Selisih kuantitas menunggu review Supervisor.</strong> Kuantitas resmi tidak berubah sebelum ada keputusan.
          </p>
          <VarianceReviewActions sj={sj} size="sm" />
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <TerminalPanel sj={sj} />
          <AccountingPanel sj={sj} />
        </div>
        <div className="space-y-5">
          <Panel title="Dokumen">
            <div className="flex gap-4">
              <QR value={trackingUrl(sj.trackingCode)} size={112} className="shrink-0 rounded border p-1" />
              <dl className="grid min-w-0 gap-3">
                <KV label="Kode lacak">
                  <DocNo>{sj.trackingCode}</DocNo>
                </KV>
                <KV label="Diterbitkan">{formatDateTime(sj.createdAt)}</KV>
                <KV label="Oleh">{L.userName(sj.createdBy)}</KV>
              </dl>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 border-t pt-4">
              <KV label="Sales Order" className="col-span-2">
                <Link to="/so/$soId" params={{ soId: so.id }} className="inline-flex flex-wrap items-center gap-2 text-primary hover:underline">
                  <DocNo>{so.number}</DocNo> <SOStatusBadge status={so.status} />
                </Link>
              </KV>
              <KV label="Pelanggan" className="col-span-2">
                {L.customer(so.customerId)?.name}
              </KV>
              <KV label="Produk" className="col-span-2">
                {L.product(so.productId)?.name}
              </KV>
              <KV label="Cabang">{L.branch(sj.branchId)?.name}</KV>
              <KV label="Rencana muat">{formatDate(sj.plannedDate)}</KV>
              <KV label="Kuantitas rencana">{formatLiters(sj.plannedQuantity)}</KV>
              <KV label="Kendaraan">{sj.vehiclePlate}</KV>
              <KV label="Pengemudi">{sj.driverName}</KV>
              <KV label="Alamat tujuan" className="col-span-2">
                {so.deliveryAddress}
              </KV>
              {sj.notes && (
                <KV label="Catatan" className="col-span-2">
                  {sj.notes}
                </KV>
              )}
            </dl>
          </Panel>
          <Panel title="Riwayat dokumen">
            <Timeline entries={audit} />
          </Panel>
        </div>
      </div>
    </>
  )
}
