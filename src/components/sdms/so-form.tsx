import * as React from 'react'
import { Button } from '@/components/ui/button'
import { useSDMS } from '@/lib/store'
import { parseNumberInput, todayISODate } from '@/lib/domain/format'
import { validateSOInput, type SOInput } from '@/lib/domain/workflow'
import type { SalesOrder } from '@/lib/domain/types'
import { Field, NativeSelect, Panel, TextArea, TextInput } from './page'

type Errors = Partial<Record<keyof SOInput, string>>

export function SOForm({
  initial,
  onSubmit,
  submitLabels = { draft: 'Simpan draf', submit: 'Simpan & ajukan' },
}: {
  initial?: SalesOrder
  onSubmit: (input: SOInput, submit: boolean) => void
  submitLabels?: { draft: string; submit: string }
}) {
  const { db, user } = useSDMS()
  const branches = db.branches.filter((b) => b.active && (!user?.branchIds.length || user.branchIds.includes(b.id)))
  const [v, setV] = React.useState({
    branchId: initial?.branchId ?? (branches.length === 1 ? branches[0]!.id : ''),
    customerId: initial?.customerId ?? '',
    productId: initial?.productId ?? '',
    orderDate: initial?.orderDate ?? todayISODate(),
    quantity: initial ? String(initial.quantity) : '',
    deliveryDate: initial?.deliveryDate ?? todayISODate(),
    deliveryAddress: initial?.deliveryAddress ?? '',
    deliveryNotes: initial?.deliveryNotes ?? '',
    notes: initial?.notes ?? '',
    poNumber: initial?.poNumber ?? '',
    unitPrice: initial?.unitPrice != null ? String(initial.unitPrice) : '',
    ppnRate: initial?.ppnRate != null ? String(initial.ppnRate) : '0',
    pph22Rate: initial?.pph22Rate != null ? String(initial.pph22Rate) : '0',
    pbbkbRate: initial?.pbbkbRate != null ? String(initial.pbbkbRate) : '0',
  })
  const [errors, setErrors] = React.useState<Errors>({})
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setV((p) => ({ ...p, [k]: e.target.value }))

  const toInput = (): SOInput => ({
    ...v,
    quantity: parseNumberInput(v.quantity),
    unitPrice: v.unitPrice.trim() ? parseNumberInput(v.unitPrice) : 0,
    ppnRate: parseNumberInput(v.ppnRate) || 0,
    pph22Rate: parseNumberInput(v.pph22Rate) || 0,
    pbbkbRate: parseNumberInput(v.pbbkbRate) || 0,
  })

  const handle = (submit: boolean) => (e?: React.FormEvent) => {
    e?.preventDefault()
    const input = toInput()
    const errs = validateSOInput(db, input)
    setErrors(errs)
    if (Object.keys(errs).length) {
      document.getElementById(`so-${Object.keys(errs)[0]}`)?.focus()
      return
    }
    onSubmit(input, submit)
  }

  const fillAddress = (customerId: string) => {
    const c = db.customers.find((x) => x.id === customerId)
    if (c && !v.deliveryAddress) setV((p) => ({ ...p, customerId, deliveryAddress: c.address }))
  }

  const err = (k: keyof SOInput) => errors[k]

  return (
    <form onSubmit={handle(true)} noValidate className="space-y-5">
      <Panel title="Informasi order">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Cabang" htmlFor="so-branchId" required error={err('branchId')} hint={initial ? 'Cabang terkunci setelah nomor diterbitkan.' : undefined}>
            <NativeSelect id="so-branchId" value={v.branchId} onChange={set('branchId')} invalid={!!err('branchId')} disabled={!!initial}>
              <option value="">Pilih cabang…</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Pelanggan" htmlFor="so-customerId" required error={err('customerId')} className="lg:col-span-2">
            <NativeSelect
              id="so-customerId"
              value={v.customerId}
              onChange={(e) => {
                set('customerId')(e)
                fillAddress(e.target.value)
              }}
              invalid={!!err('customerId')}
            >
              <option value="">Pilih pelanggan…</option>
              {db.customers
                .filter((c) => c.active)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
            </NativeSelect>
          </Field>
          <Field label="Tanggal order" htmlFor="so-orderDate" required error={err('orderDate')}>
            <TextInput id="so-orderDate" type="date" value={v.orderDate} onChange={set('orderDate')} invalid={!!err('orderDate')} />
          </Field>
          <Field label="Produk" htmlFor="so-productId" required error={err('productId')}>
            <NativeSelect id="so-productId" value={v.productId} onChange={set('productId')} invalid={!!err('productId')}>
              <option value="">Pilih produk…</option>
              {db.products
                .filter((p) => p.active)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </NativeSelect>
          </Field>
          <Field label="Kuantitas dipesan (liter)" htmlFor="so-quantity" required error={err('quantity')} hint="Contoh: 25.000 atau 25000,5">
            <div className="relative">
              <TextInput
                id="so-quantity"
                inputMode="decimal"
                value={v.quantity}
                onChange={set('quantity')}
                invalid={!!err('quantity')}
                className="pr-8 text-right tabular"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">L</span>
            </div>
          </Field>
        </div>
      </Panel>

      <Panel title="Informasi komersial & perpajakan">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="No. PO pelanggan" htmlFor="so-poNumber" hint="Nomor Purchase Order dari pelanggan">
            <TextInput id="so-poNumber" value={v.poNumber} onChange={set('poNumber')} placeholder="Contoh: PO/2026/001" />
          </Field>
          <Field label="Harga jual per liter (Rp)" htmlFor="so-unitPrice" error={err('unitPrice')} hint="Harga dasar sebelum pajak">
            <TextInput id="so-unitPrice" inputMode="decimal" value={v.unitPrice} onChange={set('unitPrice')} invalid={!!err('unitPrice')} placeholder="0" />
          </Field>
          <Field label="PPN (%)" htmlFor="so-ppnRate" error={err('ppnRate')}>
            <TextInput id="so-ppnRate" inputMode="decimal" value={v.ppnRate} onChange={set('ppnRate')} invalid={!!err('ppnRate')} />
          </Field>
          <Field label="PPh Pasal 22 (%)" htmlFor="so-pph22Rate" error={err('pph22Rate')}>
            <TextInput id="so-pph22Rate" inputMode="decimal" value={v.pph22Rate} onChange={set('pph22Rate')} invalid={!!err('pph22Rate')} />
          </Field>
          <Field label="PBBKB (%)" htmlFor="so-pbbkbRate" error={err('pbbkbRate')}>
            <TextInput id="so-pbbkbRate" inputMode="decimal" value={v.pbbkbRate} onChange={set('pbbkbRate')} invalid={!!err('pbbkbRate')} />
          </Field>
        </div>
        <div className="mt-4 rounded-lg border bg-muted/30 p-3 text-sm">
          <p className="font-medium">Pratinjau nilai transaksi</p>
          {(() => {
            const qty = Number.isFinite(parseNumberInput(v.quantity)) ? parseNumberInput(v.quantity) : 0
            const price = Number.isFinite(parseNumberInput(v.unitPrice)) ? parseNumberInput(v.unitPrice) : 0
            const dpp = qty * price
            const ppn = dpp * (parseNumberInput(v.ppnRate) || 0) / 100
            const pph = dpp * (parseNumberInput(v.pph22Rate) || 0) / 100
            const pbbkb = dpp * (parseNumberInput(v.pbbkbRate) || 0) / 100
            const money = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 }).format(n)
            return <div className="mt-2 grid gap-1 sm:grid-cols-2">
              <div className="flex justify-between gap-3"><span>DPP</span><strong>{money(dpp)}</strong></div>
              <div className="flex justify-between gap-3"><span>PPN</span><strong>{money(ppn)}</strong></div>
              <div className="flex justify-between gap-3"><span>PBBKB</span><strong>{money(pbbkb)}</strong></div>
              <div className="flex justify-between gap-3"><span>PPh 22 (terpisah)</span><strong>{money(pph)}</strong></div>
              <div className="flex justify-between gap-3 border-t pt-2 sm:col-span-2"><span className="font-semibold">Nilai sebelum perlakuan PPh 22</span><strong>{money(dpp + ppn + pbbkb)}</strong></div>
            </div>
          })()}
          <p className="mt-2 text-xs text-muted-foreground">Tarif diisi sesuai ketentuan transaksi. Pratinjau memakai DPP sebagai dasar ilustrasi; dasar pengenaan dan perlakuan PPh 22/PBBKB harus diverifikasi Accounting sebelum menjadi tagihan resmi.</p>
        </div>
      </Panel>

      <Panel title="Detail pengiriman">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Rencana tanggal kirim" htmlFor="so-deliveryDate" required error={err('deliveryDate')}>
            <TextInput id="so-deliveryDate" type="date" value={v.deliveryDate} onChange={set('deliveryDate')} invalid={!!err('deliveryDate')} />
          </Field>
          <Field label="Alamat pengiriman" htmlFor="so-deliveryAddress" required error={err('deliveryAddress')} className="sm:col-span-1 lg:col-span-2">
            <TextInput id="so-deliveryAddress" value={v.deliveryAddress} onChange={set('deliveryAddress')} invalid={!!err('deliveryAddress')} />
          </Field>
          <Field label="Instruksi pengiriman" htmlFor="so-deliveryNotes" className="sm:col-span-2 lg:col-span-3">
            <TextArea id="so-deliveryNotes" value={v.deliveryNotes} onChange={set('deliveryNotes')} placeholder="Jadwal, jenis armada, kontak lapangan…" />
          </Field>
          <Field label="Catatan internal" htmlFor="so-notes" className="sm:col-span-2 lg:col-span-3">
            <TextArea id="so-notes" value={v.notes} onChange={set('notes')} />
          </Field>
        </div>
      </Panel>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap justify-end gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-lg sm:border">
        <Button type="button" variant="outline" onClick={() => handle(false)()}>
          {submitLabels.draft}
        </Button>
        <Button type="submit">{submitLabels.submit}</Button>
      </div>
    </form>
  )
}
