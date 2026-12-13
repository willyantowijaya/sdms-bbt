import * as React from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { useLookups, useSDMS } from '@/lib/store'
import { scopeByBranch } from '@/lib/domain/permissions'
import { formatDate, formatLiters, parseNumberInput, todayISODate } from '@/lib/domain/format'
import { createSJ, sjForSO, soQuantities, validateSJQuantity } from '@/lib/domain/workflow'
import { DocNo, EmptyState, Field, KV, NativeSelect, PageHeader, Panel, TextArea, TextInput } from '@/components/sdms/page'
import { RequirePermission } from '@/components/sdms/guard'

export const Route = createFileRoute('/_app/sj/new')({
  validateSearch: (s: Record<string, unknown>): { soId?: string } => ({
    soId: typeof s.soId === 'string' ? s.soId : undefined,
  }),
  component: () => (
    <RequirePermission p="sj.create">
      <NewSJ />
    </RequirePermission>
  ),
})

function NewSJ() {
  const { soId: preset } = Route.useSearch()
  const { db, user, create } = useSDMS()
  const L = useLookups()
  const navigate = useNavigate()
  const eligible = scopeByBranch(user, db.salesOrders)
    .filter((s) => s.status === 'approved')
    .map((so) => ({ so, q: soQuantities(so, db.suratJalan) }))
    .filter((x) => x.q.remaining > 0)

  const [soId, setSoId] = React.useState(preset && eligible.some((e) => e.so.id === preset) ? preset : '')
  const [qty, setQty] = React.useState('')
  const [plannedDate, setPlannedDate] = React.useState(todayISODate())
  const [plate, setPlate] = React.useState('')
  const [driver, setDriver] = React.useState('')
  const [notes, setNotes] = React.useState('')
  const [touched, setTouched] = React.useState(false)

  const sel = eligible.find((e) => e.so.id === soId)
  const qtyNum = parseNumberInput(qty)
  const errors = {
    soId: !sel ? 'Pilih SO yang disetujui.' : '',
    qty: sel ? (validateSJQuantity(sel.so, sjForSO(db, sel.so.id), qtyNum) ?? '') : '',
    plannedDate: !plannedDate ? 'Tanggal rencana muat wajib diisi.' : '',
    plate: !plate.trim() ? 'Nomor polisi wajib diisi.' : '',
    driver: !driver.trim() ? 'Nama pengemudi wajib diisi.' : '',
  }
  const show = (k: keyof typeof errors) => (touched ? errors[k] || undefined : undefined)

  if (!eligible.length)
    return (
      <>
        <PageHeader eyebrow="Surat Jalan" title="Terbitkan Surat Jalan" />
        <div className="rounded-lg border bg-card">
          <EmptyState
            title="Tidak ada SO yang siap dikirim"
            description="Surat Jalan hanya dapat diterbitkan dari SO berstatus Disetujui yang masih memiliki sisa kuantitas."
            action={
              <Button asChild variant="outline">
                <Link to="/so">Lihat Sales Order</Link>
              </Button>
            }
          />
        </div>
      </>
    )

  return (
    <>
      <PageHeader
        eyebrow="Surat Jalan"
        title="Terbitkan Surat Jalan"
        description="Nomor SJ dan kode lacak QR diterbitkan otomatis. Kuantitas tidak boleh melebihi sisa SO yang disetujui."
      />
      <form
        noValidate
        className="grid gap-5 xl:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault()
          setTouched(true)
          if (Object.values(errors).some(Boolean)) return
          const id = create(
            (d, u, now) =>
              createSJ(d, u, { soId, plannedQuantity: qtyNum, plannedDate, vehiclePlate: plate, driverName: driver, notes }, now),
            'Surat Jalan diterbitkan.',
          )
          if (id) void navigate({ to: '/sj/$sjId', params: { sjId: id } })
        }}
      >
        <div className="space-y-5 xl:col-span-2">
          <Panel title="Sales Order sumber">
            <Field label="Sales Order (disetujui)" htmlFor="sj-so" required error={show('soId')}>
              <NativeSelect id="sj-so" value={soId} onChange={(e) => setSoId(e.target.value)} invalid={!!show('soId')}>
                <option value="">Pilih SO…</option>
                {eligible.map(({ so, q }) => (
                  <option key={so.id} value={so.id}>
                    {so.number} — {L.customer(so.customerId)?.name} (sisa {formatLiters(q.remaining)})
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </Panel>
          <Panel title="Rencana pengiriman">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Kuantitas rencana (liter)"
                htmlFor="sj-qty"
                required
                error={show('qty') || (qty && errors.qty ? errors.qty : undefined)}
                hint={sel ? `Maksimal ${formatLiters(sel.q.remaining)}` : undefined}
              >
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <TextInput
                      id="sj-qty"
                      inputMode="decimal"
                      value={qty}
                      onChange={(e) => setQty(e.target.value)}
                      invalid={!!(show('qty') || (qty && errors.qty))}
                      className="pr-8 text-right tabular"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">L</span>
                  </div>
                  {sel && (
                    <Button type="button" variant="outline" onClick={() => setQty(String(sel.q.remaining))}>
                      Sisa penuh
                    </Button>
                  )}
                </div>
              </Field>
              <Field label="Tanggal rencana muat" htmlFor="sj-date" required error={show('plannedDate')}>
                <TextInput id="sj-date" type="date" value={plannedDate} onChange={(e) => setPlannedDate(e.target.value)} />
              </Field>
              <Field label="Nomor polisi kendaraan" htmlFor="sj-plate" required error={show('plate')}>
                <TextInput id="sj-plate" value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="B 1234 XYZ" className="uppercase" invalid={!!show('plate')} />
              </Field>
              <Field label="Nama pengemudi" htmlFor="sj-driver" required error={show('driver')}>
                <TextInput id="sj-driver" value={driver} onChange={(e) => setDriver(e.target.value)} invalid={!!show('driver')} />
              </Field>
              <Field label="Catatan untuk terminal" htmlFor="sj-notes" className="sm:col-span-2">
                <TextArea id="sj-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </div>
          </Panel>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => window.history.back()}>
              Batal
            </Button>
            <Button type="submit">Terbitkan SJ</Button>
          </div>
        </div>
        <Panel title="Ringkasan SO">
          {sel ? (
            <dl className="grid grid-cols-2 gap-4">
              <KV label="No. SO" className="col-span-2">
                <DocNo>{sel.so.number}</DocNo>
              </KV>
              <KV label="Pelanggan" className="col-span-2">
                {L.customer(sel.so.customerId)?.name}
              </KV>
              <KV label="Produk" className="col-span-2">
                {L.product(sel.so.productId)?.name}
              </KV>
              <KV label="Cabang">{L.branch(sel.so.branchId)?.name}</KV>
              <KV label="Rencana kirim">{formatDate(sel.so.deliveryDate)}</KV>
              <KV label="Dipesan">{formatLiters(sel.q.ordered)}</KV>
              <KV label="Sudah dialokasikan">{formatLiters(sel.q.committed)}</KV>
              <KV label="Sisa tersedia" className="col-span-2">
                <span className="text-lg text-primary">{formatLiters(sel.q.remaining)}</span>
              </KV>
              <KV label="Alamat pengiriman" className="col-span-2">
                {sel.so.deliveryAddress}
              </KV>
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">Pilih SO untuk melihat sisa kuantitas.</p>
          )}
        </Panel>
      </form>
    </>
  )
}
