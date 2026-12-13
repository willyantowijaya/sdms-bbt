import { createFileRoute } from '@tanstack/react-router'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLookups, useSDMS } from '@/lib/store'
import { hasBranch } from '@/lib/domain/permissions'
import { SJ_STATUS_LABEL, formatDate, formatDateTime, formatLiters, formatNumber } from '@/lib/domain/format'
import { ErrorState, LoadingState } from '@/components/sdms/page'
import { QR, trackingUrl } from '@/components/sdms/qr'

export const Route = createFileRoute('/cetak/sj/$sjId')({
  head: () => ({ meta: [{ title: 'Cetak Surat Jalan — SDMS' }] }),
  component: PrintSJ,
})

function PrintSJ() {
  const { sjId } = Route.useParams()
  const { ready, db, user } = useSDMS()
  const L = useLookups()
  if (!ready) return <div className="p-8"><LoadingState /></div>
  const sj = db.suratJalan.find((s) => s.id === sjId)
  if (!user || !sj || !hasBranch(user, sj.branchId))
    return <ErrorState title="Dokumen tidak tersedia" description="Masuk dengan akun yang memiliki akses ke cabang dokumen ini." />
  const so = L.so(sj.soId)!
  const branch = L.branch(sj.branchId)!
  const customer = L.customer(so.customerId)!
  const product = L.product(so.productId)!

  return (
    <div className="min-h-svh bg-muted/60 py-6 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between px-4">
        <p className="text-sm text-muted-foreground">Pratinjau cetak · A4</p>
        <Button onClick={() => window.print()}>
          <Printer className="size-4" /> Cetak
        </Button>
      </div>
      <article className="relative mx-auto max-w-[210mm] bg-white p-[12mm] text-[12px] leading-relaxed text-slate-900 shadow-lg print:max-w-none print:p-0 print:shadow-none">
        <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden">
          <span className="-rotate-30 select-none text-[90px] font-black tracking-widest text-slate-200/60">DEMO</span>
        </div>
        <header className="relative flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-4">
          <div>
            <div className="text-lg font-bold tracking-tight">PT BARIA BULK TERMINAL</div>
            <div>Cabang {branch.name}</div>
            <div className="text-slate-600">{branch.address}</div>
          </div>
          <div className="text-right">
            <div className="text-xl font-bold tracking-wide">SURAT JALAN</div>
            <div className="font-doc text-sm font-semibold">{sj.number}</div>
            <div className="text-slate-600">Tanggal terbit: {formatDate(sj.createdAt)}</div>
            <div className="mt-1 inline-block rounded border border-slate-400 px-1.5 text-[10px] uppercase">Status: {SJ_STATUS_LABEL[sj.status]}</div>
          </div>
        </header>

        <section className="relative mt-4 grid grid-cols-[1fr_auto] gap-6">
          <table className="w-full border-collapse">
            <tbody className="[&_td]:py-1 [&_td]:align-top [&_td:first-child]:w-40 [&_td:first-child]:text-slate-600">
              <tr><td>Kepada</td><td className="font-semibold">{customer.name}</td></tr>
              <tr><td>Alamat tujuan</td><td>{so.deliveryAddress}</td></tr>
              <tr><td>No. Sales Order</td><td className="font-doc">{so.number}</td></tr>
              <tr><td>Tanggal rencana muat</td><td>{formatDate(sj.plannedDate)}</td></tr>
              <tr><td>No. polisi kendaraan</td><td className="font-semibold">{sj.vehiclePlate}</td></tr>
              <tr><td>Pengemudi</td><td>{sj.driverName}</td></tr>
            </tbody>
          </table>
          <div className="text-center">
            <QR value={trackingUrl(sj.trackingCode)} size={120} />
            <div className="mt-1 font-doc text-[11px] font-semibold">{sj.trackingCode}</div>
            <div className="text-[10px] text-slate-500">Pindai untuk lacak</div>
          </div>
        </section>

        <table className="relative mt-5 w-full border-collapse border border-slate-400 [&_td]:border [&_td]:border-slate-400 [&_td]:px-2 [&_td]:py-2 [&_th]:border [&_th]:border-slate-400 [&_th]:bg-slate-100 [&_th]:px-2 [&_th]:py-1.5 [&_th]:text-left">
          <thead>
            <tr>
              <th className="w-10">No</th>
              <th>Produk</th>
              <th className="w-40 text-right">Kuantitas rencana</th>
              <th className="w-40 text-right">Kuantitas aktual</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td>
                <div className="font-semibold">{product.name}</div>
                <div className="text-slate-500">{product.code}</div>
              </td>
              <td className="text-right font-semibold tabular">{formatLiters(sj.plannedQuantity)}</td>
              <td className="text-right tabular">{sj.actualQuantity != null ? formatLiters(sj.actualQuantity) : '................ L'}</td>
            </tr>
          </tbody>
        </table>

        <div className="relative mt-3 grid grid-cols-2 gap-4">
          <div>
            <div className="text-slate-600">Catatan</div>
            <div className="min-h-10 rounded border border-dashed border-slate-300 p-2">{sj.notes || so.deliveryNotes || '—'}</div>
          </div>
          <div>
            <div className="text-slate-600">Realisasi terminal</div>
            <div className="min-h-10 rounded border border-dashed border-slate-300 p-2">
              {sj.executedAt ? `${formatDateTime(sj.executedAt)} · Operator ${sj.operatorName}` : 'Waktu muat: ........................  Operator: ........................'}
            </div>
          </div>
        </div>

        <section className="relative mt-8 grid grid-cols-4 gap-4 text-center">
          {['Dibuat (Marketing)', 'Terminal / Gudang', 'Pengemudi', 'Penerima (Pelanggan)'].map((r) => (
            <div key={r}>
              <div className="text-slate-600">{r}</div>
              <div className="mt-16 border-t border-slate-500 pt-1 text-[10px] text-slate-500">Nama, tanda tangan &amp; stempel</div>
            </div>
          ))}
        </section>

        <footer className="relative mt-8 flex justify-between border-t pt-2 text-[10px] text-slate-500">
          <span>Dokumen DEMO dari SDMS — bukan dokumen resmi. Lembar 1: Akuntansi · 2: Terminal · 3: Pelanggan</span>
          <span>Dicetak {formatDateTime(new Date().toISOString())} · Qty dalam liter ({formatNumber(sj.plannedQuantity)})</span>
        </footer>
      </article>
    </div>
  )
}
