import * as React from 'react'
import { Check, CheckCircle2, ClipboardCheck, FileUp, Inbox, Lock, PackageCheck, Paperclip, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useLookups, useSDMS } from '@/lib/store'
import { canActOnSJ } from '@/lib/domain/permissions'
import { formatDateTime, formatLiters, formatNumber, parseNumberInput } from '@/lib/domain/format'
import {
  acknowledgeSJ,
  checklistComplete,
  closeSJ,
  recordExecution,
  recordReturn,
  reviewVariance,
  sjForSO,
  soQuantities,
  variance,
  verifySJ,
} from '@/lib/domain/workflow'
import type { DocChecklist, SuratJalan } from '@/lib/domain/types'
import { Field, KV, Panel, TextArea, TextInput } from './page'
import { ActionDialog } from './action-dialog'
import { VarianceBadge } from './status'

export const toJakartaInput = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3_600_000).toISOString().slice(0, 16)
export const fromJakartaInput = (v: string) => new Date(`${v}:00+07:00`).toISOString()

/* ------------------------------------------------------------------ */
/* Stepper                                                             */
/* ------------------------------------------------------------------ */

const STEPS = [
  { key: 'issued', label: 'Diterbitkan', role: 'Marketing' },
  { key: 'acknowledged', label: 'Diterima Terminal', role: 'Terminal' },
  { key: 'loaded', label: 'Selesai Muat', role: 'Terminal' },
  { key: 'returned', label: 'Dokumen Kembali', role: 'Akuntansi' },
  { key: 'verified', label: 'Terverifikasi', role: 'Akuntansi' },
  { key: 'closed', label: 'Ditutup', role: 'Akuntansi' },
] as const

export function SJStepper({ sj }: { sj: SuratJalan }) {
  const idx = STEPS.findIndex((s) => s.key === sj.status)
  if (sj.status === 'cancelled')
    return (
      <div className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm">
        <strong>SJ dibatalkan.</strong> {sj.cancelReason}
      </div>
    )
  return (
    <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Tahapan Surat Jalan">
      {STEPS.map((s, i) => {
        const done = i < idx || sj.status === 'closed'
        const current = i === idx && sj.status !== 'closed'
        return (
          <li
            key={s.key}
            aria-current={current ? 'step' : undefined}
            className={cn(
              'rounded-md border px-2.5 py-2 text-xs',
              done && 'border-primary/30 bg-primary/5',
              current && 'border-primary bg-primary text-primary-foreground shadow-sm',
              !done && !current && 'bg-card text-muted-foreground',
            )}
          >
            <div className="flex items-center gap-1 font-semibold">
              {done ? <Check className="size-3.5" /> : <span className="font-doc">{i + 1}</span>}
              <span className="truncate">{s.label}</span>
            </div>
            <div className={cn('mt-0.5 text-[10px]', current ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{s.role}</div>
          </li>
        )
      })}
    </ol>
  )
}

/* ------------------------------------------------------------------ */
/* Terminal                                                            */
/* ------------------------------------------------------------------ */

export function TerminalPanel({ sj }: { sj: SuratJalan }) {
  const { db, user, act } = useSDMS()
  const L = useLookups()
  const allowed = canActOnSJ(user, sj, 'sj.execute')
  const [actual, setActual] = React.useState(String(sj.plannedQuantity))
  const [executedAt, setExecutedAt] = React.useState(() => toJakartaInput(new Date().toISOString()))
  const [operator, setOperator] = React.useState(user?.role === 'terminal' ? user.name.replace(' (DEMO)', '') : '')
  const [notes, setNotes] = React.useState('')
  const [reason, setReason] = React.useState('')
  const [touched, setTouched] = React.useState(false)

  const so = L.so(sj.soId)
  const actualNum = parseNumberInput(actual)
  const v = Number.isFinite(actualNum) ? variance({ plannedQuantity: sj.plannedQuantity, actualQuantity: actualNum }) : null
  const tol = db.config.varianceTolerancePct
  const needsReview = !!v && v.diff !== 0 && Math.abs(v.pct) > tol
  const maxActual = so ? soQuantities(so, sjForSO(db, so.id).filter((s) => s.id !== sj.id)).remaining : Infinity

  const errors = {
    actual: !Number.isFinite(actualNum) || actualNum < 0 ? 'Masukkan kuantitas aktual yang valid.' : actualNum > maxActual ? `Melebihi sisa SO (${formatLiters(maxActual)}).` : '',
    operator: !operator.trim() ? 'Nama operator wajib diisi.' : '',
    executedAt: !executedAt ? 'Waktu pelaksanaan wajib diisi.' : '',
    reason: needsReview && !reason.trim() ? 'Selisih melebihi toleransi — alasan wajib diisi.' : '',
  }
  const err = (k: keyof typeof errors) => (touched ? errors[k] || undefined : undefined)

  const header = (
    <span className="flex items-center gap-2">
      <PackageCheck className="size-4 text-muted-foreground" /> Eksekusi Terminal
    </span>
  )

  if (sj.status === 'issued')
    return (
      <Panel title={header}>
        <p className="text-sm text-muted-foreground">SJ menunggu diterima oleh Terminal {L.branch(sj.branchId)?.name}.</p>
        {allowed && (
          <Button className="mt-3" onClick={() => act((d, u, now) => acknowledgeSJ(d, u, sj.id, now), 'SJ diterima Terminal.')}>
            <Inbox className="size-4" /> Terima SJ di Terminal
          </Button>
        )}
      </Panel>
    )

  if (sj.status === 'acknowledged')
    return (
      <Panel title={header}>
        <p className="mb-4 text-sm text-muted-foreground">
          Diterima {formatDateTime(sj.acknowledgedAt)} oleh {L.userName(sj.acknowledgedBy)}.
          {sj.varianceStatus === 'rejected' && (
            <span className="mt-2 block rounded-md border border-red-200 bg-red-50 p-2 text-red-800">
              Selisih sebelumnya ditolak Supervisor: “{sj.varianceReviewNote}”. Catat ulang realisasi.
            </span>
          )}
        </p>
        {allowed ? (
          <form
            noValidate
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              setTouched(true)
              if (Object.values(errors).some(Boolean)) return
              act(
                (d, u, now) =>
                  recordExecution(
                    d,
                    u,
                    sj.id,
                    { actualQuantity: actualNum, executedAt: fromJakartaInput(executedAt), operatorName: operator, notes, varianceReason: reason },
                    now,
                  ),
                needsReview ? 'Realisasi dicatat. Selisih dikirim ke Supervisor untuk review.' : 'Realisasi muat dicatat.',
              )
            }}
          >
            <Field label="Kuantitas aktual dimuat (liter)" htmlFor="ex-actual" required error={err('actual')} hint={`Rencana ${formatLiters(sj.plannedQuantity)}`}>
              <TextInput id="ex-actual" inputMode="decimal" value={actual} onChange={(e) => setActual(e.target.value)} className="text-right tabular" invalid={!!err('actual')} />
            </Field>
            <Field label="Waktu pelaksanaan (WIB)" htmlFor="ex-at" required error={err('executedAt')}>
              <TextInput id="ex-at" type="datetime-local" value={executedAt} onChange={(e) => setExecutedAt(e.target.value)} />
            </Field>
            <Field label="Operator" htmlFor="ex-op" required error={err('operator')}>
              <TextInput id="ex-op" value={operator} onChange={(e) => setOperator(e.target.value)} invalid={!!err('operator')} />
            </Field>
            <div className="flex flex-col justify-end">
              {v && (
                <div
                  className={cn(
                    'rounded-md border px-3 py-2 text-sm',
                    v.diff === 0 && 'border-emerald-200 bg-emerald-50 text-emerald-800',
                    v.diff !== 0 && !needsReview && 'border-blue-200 bg-blue-50 text-blue-800',
                    needsReview && 'border-amber-300 bg-amber-50 text-amber-900',
                  )}
                  role="status"
                >
                  {v.diff === 0
                    ? 'Sesuai rencana — tidak ada selisih.'
                    : `Selisih ${v.diff > 0 ? '+' : ''}${formatLiters(v.diff)} (${formatNumber(v.pct)}%). ${needsReview ? 'Perlu review Supervisor.' : `Dalam toleransi ${tol}%.`}`}
                </div>
              )}
            </div>
            {v && v.diff !== 0 && (
              <Field label="Alasan selisih" htmlFor="ex-reason" required={needsReview} error={err('reason')} className="sm:col-span-2">
                <TextArea id="ex-reason" value={reason} onChange={(e) => setReason(e.target.value)} invalid={!!err('reason')} placeholder="Contoh: pembacaan flowmeter, kapasitas tangki kendaraan…" />
              </Field>
            )}
            <Field label="Catatan terminal" htmlFor="ex-notes" className="sm:col-span-2">
              <TextArea id="ex-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit">
                <ClipboardCheck className="size-4" /> Simpan realisasi muat
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">Menunggu Terminal mencatat realisasi muat.</p>
        )}
      </Panel>
    )

  if (sj.actualQuantity == null) return null
  const vv = variance(sj)!
  return (
    <Panel title={header} actions={<VarianceBadge status={sj.varianceStatus} />}>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KV label="Rencana">{formatLiters(sj.plannedQuantity)}</KV>
        <KV label="Aktual">{formatLiters(sj.actualQuantity)}</KV>
        <KV label="Selisih">
          <span className={vv.diff < 0 ? 'text-red-700' : vv.diff > 0 ? 'text-amber-700' : ''}>
            {vv.diff > 0 ? '+' : ''}
            {formatLiters(vv.diff)} ({formatNumber(vv.pct)}%)
          </span>
        </KV>
        <KV label="Waktu pelaksanaan">{formatDateTime(sj.executedAt)}</KV>
        <KV label="Operator">{sj.operatorName}</KV>
        <KV label="Diterima terminal">{formatDateTime(sj.acknowledgedAt)}</KV>
        {sj.varianceReason && (
          <KV label="Alasan selisih" className="col-span-2">
            {sj.varianceReason}
          </KV>
        )}
        {sj.terminalNotes && (
          <KV label="Catatan terminal" className="col-span-2 sm:col-span-4">
            {sj.terminalNotes}
          </KV>
        )}
        {sj.varianceReviewNote && (
          <KV label="Catatan review selisih" className="col-span-2 sm:col-span-4">
            {sj.varianceReviewNote}
            {sj.varianceReviewedBy && ` — ${L.userName(sj.varianceReviewedBy)}, ${formatDateTime(sj.varianceReviewedAt)}`}
          </KV>
        )}
      </dl>
    </Panel>
  )
}

/* ------------------------------------------------------------------ */
/* Supervisor variance review                                          */
/* ------------------------------------------------------------------ */

export function VarianceReviewActions({ sj, size = 'default' }: { sj: SuratJalan; size?: 'default' | 'sm' }) {
  const { user, act } = useSDMS()
  if (sj.varianceStatus !== 'pending' || !canActOnSJ(user, sj, 'variance.review')) return null
  const v = variance(sj)!
  const desc = `Rencana ${formatLiters(sj.plannedQuantity)}, aktual ${formatLiters(sj.actualQuantity)} (selisih ${v.diff > 0 ? '+' : ''}${formatLiters(v.diff)}). Alasan terminal: ${sj.varianceReason ?? '—'}`
  return (
    <div className="flex flex-wrap gap-2">
      <ActionDialog
        trigger={
          <Button size={size} variant="outline" className="text-red-700">
            <X className="size-4" /> Tolak selisih
          </Button>
        }
        title="Tolak selisih kuantitas"
        description={`${desc}. SJ akan dikembalikan ke Terminal untuk dicatat ulang.`}
        confirmLabel="Tolak"
        destructive
        noteLabel="Alasan penolakan"
        noteRequired
        onConfirm={(note) => act((d, u, now) => reviewVariance(d, u, sj.id, 'reject', note, now), 'Selisih ditolak.')}
      />
      <ActionDialog
        trigger={
          <Button size={size}>
            <Check className="size-4" /> Setujui selisih
          </Button>
        }
        title="Setujui selisih kuantitas"
        description={`${desc}. Kuantitas aktual akan menjadi kuantitas terkirim resmi.`}
        confirmLabel="Setujui"
        noteLabel="Catatan (opsional)"
        onConfirm={(note) => act((d, u, now) => reviewVariance(d, u, sj.id, 'approve', note, now), 'Selisih disetujui.')}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Accounting                                                          */
/* ------------------------------------------------------------------ */

const CHECKS: { key: keyof DocChecklist; label: string }[] = [
  { key: 'signedByDriver', label: 'Ditandatangani pengemudi' },
  { key: 'signedByCustomer', label: 'Ditandatangani / diterima pelanggan' },
  { key: 'stamped', label: 'Stempel terminal & pelanggan lengkap' },
  { key: 'quantityMatches', label: 'Kuantitas pada dokumen sesuai realisasi sistem' },
]

const MAX_ATTACHMENT = 1_500_000

export function AccountingPanel({ sj }: { sj: SuratJalan }) {
  const { user, act } = useSDMS()
  const L = useLookups()
  const allowed = canActOnSJ(user, sj, 'sj.accounting')
  const [returnedAt, setReturnedAt] = React.useState(() => toJakartaInput(new Date().toISOString()))
  const [checklist, setChecklist] = React.useState<DocChecklist>(sj.checklist)
  const [notes, setNotes] = React.useState(sj.verificationNotes ?? '')
  const [file, setFile] = React.useState<{ name: string; dataUrl: string } | null>(null)
  const [fileErr, setFileErr] = React.useState('')

  React.useEffect(() => {
    setChecklist(sj.checklist)
    setNotes(sj.verificationNotes ?? '')
  }, [sj.checklist, sj.verificationNotes])

  const header = (
    <span className="flex items-center gap-2">
      <ClipboardCheck className="size-4 text-muted-foreground" /> Dokumen Kembali &amp; Verifikasi Akuntansi
    </span>
  )

  if (['issued', 'acknowledged', 'cancelled'].includes(sj.status))
    return (
      <Panel title={header}>
        <p className="text-sm text-muted-foreground">Tersedia setelah Terminal mencatat realisasi muat.</p>
      </Panel>
    )

  if (sj.status === 'loaded')
    return (
      <Panel title={header}>
        <p className="text-sm text-muted-foreground">Menunggu dokumen fisik SJ kembali ke Akuntansi.</p>
        {allowed && (
          <form
            className="mt-3 flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              act((d, u, now) => recordReturn(d, u, sj.id, fromJakartaInput(returnedAt), now), 'Penerimaan dokumen dicatat.')
            }}
          >
            <Field label="Waktu dokumen diterima (WIB)" htmlFor="acc-ret">
              <TextInput id="acc-ret" type="datetime-local" value={returnedAt} onChange={(e) => setReturnedAt(e.target.value)} required />
            </Field>
            <Button type="submit">
              <Inbox className="size-4" /> Catat dokumen diterima
            </Button>
          </form>
        )}
      </Panel>
    )

  const complete = checklistComplete(checklist)
  const varianceBlocks = sj.varianceStatus === 'pending' || sj.varianceStatus === 'rejected'
  const editable = allowed && (sj.status === 'returned' || sj.status === 'verified')
  const attachment = file ?? (sj.attachmentDataUrl ? { name: sj.attachmentName ?? 'lampiran', dataUrl: sj.attachmentDataUrl } : null)

  return (
    <Panel title={header}>
      <dl className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <KV label="Dokumen diterima">{formatDateTime(sj.returnedAt)}</KV>
        <KV label="Dicatat oleh">{L.userName(sj.returnedRecordedBy)}</KV>
        {sj.verifiedAt && <KV label="Diverifikasi">{`${formatDateTime(sj.verifiedAt)} · ${L.userName(sj.verifiedBy)}`}</KV>}
        {sj.closedAt && <KV label="Ditutup">{`${formatDateTime(sj.closedAt)} · ${L.userName(sj.closedBy)}`}</KV>}
      </dl>

      <fieldset disabled={!editable || sj.status === 'closed'} className="space-y-4">
        <legend className="mb-2 text-sm font-medium">Checklist kelengkapan dokumen</legend>
        <ul className="grid gap-2 sm:grid-cols-2">
          {CHECKS.map((c) => (
            <li key={c.key}>
              <label
                className={cn(
                  'flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2.5 text-sm transition-colors motion-reduce:transition-none',
                  checklist[c.key] ? 'border-emerald-300 bg-emerald-50' : 'bg-card',
                )}
              >
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--primary)]"
                  checked={checklist[c.key]}
                  onChange={(e) => setChecklist((p) => ({ ...p, [c.key]: e.target.checked }))}
                />
                {c.label}
              </label>
            </li>
          ))}
        </ul>

        <Field label="Catatan verifikasi" htmlFor="acc-notes">
          <TextArea id="acc-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>

        <div>
          <div className="mb-1.5 text-sm font-medium">Lampiran scan / foto SJ</div>
          <div className="flex flex-wrap items-center gap-3">
            {editable && sj.status !== 'closed' && (
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border bg-card px-3 text-sm shadow-xs hover:bg-accent">
                <FileUp className="size-4" /> Pilih file
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    setFileErr('')
                    if (!f) return
                    if (f.size > MAX_ATTACHMENT) return setFileErr('Ukuran file maksimal 1,5 MB di mode demo.')
                    const r = new FileReader()
                    r.onload = () => setFile({ name: f.name, dataUrl: String(r.result) })
                    r.onerror = () => setFileErr('Gagal membaca file.')
                    r.readAsDataURL(f)
                  }}
                />
              </label>
            )}
            {attachment ? (
              <a href={attachment.dataUrl} download={attachment.name} className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
                <Paperclip className="size-4" /> {attachment.name}
                {file && <span className="text-xs text-muted-foreground">(belum disimpan)</span>}
              </a>
            ) : (
              <span className="text-sm text-muted-foreground">Belum ada lampiran.</span>
            )}
          </div>
          {fileErr && <p className="mt-1 text-xs font-medium text-destructive">{fileErr}</p>}
          {attachment?.dataUrl.startsWith('data:image') && (
            <img src={attachment.dataUrl} alt="Pratinjau lampiran SJ" className="mt-3 max-h-56 rounded-md border object-contain" />
          )}
        </div>
      </fieldset>

      {varianceBlocks && sj.status !== 'closed' && (
        <p role="status" className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-2.5 text-sm text-amber-900">
          SJ belum dapat ditutup: selisih kuantitas menunggu keputusan Supervisor.
        </p>
      )}

      {editable && sj.status !== 'closed' && (
        <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
          <Button
            variant={complete ? 'default' : 'outline'}
            onClick={() => {
              const ok = act(
                (d, u, now) =>
                  verifySJ(d, u, sj.id, { checklist, verificationNotes: notes, attachmentName: file?.name, attachmentDataUrl: file?.dataUrl }, now),
                complete ? 'Dokumen terverifikasi lengkap.' : 'Pemeriksaan disimpan — dokumen belum lengkap.',
              )
              if (ok) setFile(null)
            }}
          >
            <CheckCircle2 className="size-4" /> {complete ? 'Simpan & tandai terverifikasi' : 'Simpan pemeriksaan'}
          </Button>
          {sj.status === 'verified' && (
            <ActionDialog
              trigger={
                <Button disabled={varianceBlocks || !checklistComplete(sj.checklist)}>
                  <Lock className="size-4" /> Tutup SJ
                </Button>
              }
              title="Tutup Surat Jalan"
              description="SJ yang ditutup tidak dapat diubah lagi. Pastikan dokumen fisik sudah diarsipkan."
              confirmLabel="Tutup SJ"
              onConfirm={() => act((d, u, now) => closeSJ(d, u, sj.id, now), 'SJ ditutup.')}
            />
          )}
        </div>
      )}
    </Panel>
  )
}
