/**
 * Pure workflow functions. Every mutation takes the current DB snapshot, the
 * acting user and a timestamp, validates business rules, and returns a new
 * snapshot with an audit entry appended. Nothing here touches storage, so the
 * same rules can run server-side once a real database is connected.
 */
import { can, hasBranch } from './permissions'
import { makeId, makeTrackingCode, nextDocNumber } from './numbering'
import { formatLiters } from './format'
import type {
  AuditEntry,
  DemoDB,
  DocChecklist,
  EntityType,
  SalesOrder,
  SuratJalan,
  User,
} from './types'

export class DomainError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DomainError'
  }
}

const fail = (msg: string): never => {
  throw new DomainError(msg)
}

/* ------------------------------------------------------------------ */
/* Quantity rules                                                      */
/* ------------------------------------------------------------------ */

/**
 * Liters an SJ consumes from its SO:
 * - cancelled → 0
 * - not yet executed, or variance rejected (awaiting re-record) → planned
 * - variance pending → the larger of planned/actual (conservative)
 * - otherwise → actual
 */
export function committedQuantity(sj: SuratJalan): number {
  if (sj.status === 'cancelled') return 0
  if (sj.actualQuantity == null || sj.varianceStatus === 'rejected') return sj.plannedQuantity
  if (sj.varianceStatus === 'pending') return Math.max(sj.plannedQuantity, sj.actualQuantity)
  return sj.actualQuantity
}

export function sjForSO(db: Pick<DemoDB, 'suratJalan'>, soId: string) {
  return db.suratJalan.filter((s) => s.soId === soId)
}

export function soQuantities(so: SalesOrder, sjs: SuratJalan[]) {
  const own = sjs.filter((s) => s.soId === so.id)
  const committed = own.reduce((t, s) => t + committedQuantity(s), 0)
  const delivered = own
    .filter((s) => s.status !== 'cancelled' && s.actualQuantity != null && s.varianceStatus !== 'rejected')
    .reduce((t, s) => t + (s.actualQuantity ?? 0), 0)
  return {
    ordered: so.quantity,
    committed,
    delivered,
    remaining: round(so.quantity - committed),
  }
}

export const round = (n: number) => Math.round(n * 1000) / 1000

export function variance(sj: Pick<SuratJalan, 'plannedQuantity' | 'actualQuantity'>) {
  if (sj.actualQuantity == null) return null
  const diff = round(sj.actualQuantity - sj.plannedQuantity)
  const pct = sj.plannedQuantity ? (diff / sj.plannedQuantity) * 100 : 0
  return { diff, pct }
}

export function validateSJQuantity(so: SalesOrder, sjs: SuratJalan[], qty: number, excludeSjId?: string) {
  if (!Number.isFinite(qty) || qty <= 0) return 'Kuantitas harus lebih dari 0 liter.'
  const others = sjs.filter((s) => s.id !== excludeSjId)
  const { remaining } = soQuantities(so, others)
  if (qty > remaining + 1e-9)
    return `Kuantitas melebihi sisa SO yang disetujui (sisa ${formatLiters(remaining)}).`
  return null
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export function appendAudit(
  db: DemoDB,
  e: Omit<AuditEntry, 'id'> & { entityType: EntityType },
): DemoDB {
  return { ...db, audit: [...db.audit, { id: makeId('log'), ...e }] }
}

function requireSO(db: DemoDB, id: string) {
  return db.salesOrders.find((s) => s.id === id) ?? fail('Sales Order tidak ditemukan.')
}
function requireSJ(db: DemoDB, id: string) {
  return db.suratJalan.find((s) => s.id === id) ?? fail('Surat Jalan tidak ditemukan.')
}
function requireBranch(actor: User, branchId: string) {
  if (!hasBranch(actor, branchId)) fail('Anda tidak memiliki akses ke cabang ini.')
}
function putSO(db: DemoDB, so: SalesOrder): DemoDB {
  return { ...db, salesOrders: db.salesOrders.map((s) => (s.id === so.id ? so : s)) }
}
function putSJ(db: DemoDB, sj: SuratJalan): DemoDB {
  return { ...db, suratJalan: db.suratJalan.map((s) => (s.id === sj.id ? sj : s)) }
}

/* ------------------------------------------------------------------ */
/* Sales Order                                                         */
/* ------------------------------------------------------------------ */

export interface SOInput {
  branchId: string
  customerId: string
  productId: string
  orderDate: string
  quantity: number
  deliveryDate: string
  deliveryAddress: string
  deliveryNotes: string
  notes: string
  poNumber?: string
  unitPrice?: number
  ppnRate?: number
  pph22Rate?: number
  pbbkbRate?: number
}

export function validateSOInput(db: DemoDB, input: SOInput): Partial<Record<keyof SOInput, string>> {
  const e: Partial<Record<keyof SOInput, string>> = {}
  if (!db.branches.some((b) => b.id === input.branchId && b.active)) e.branchId = 'Pilih cabang.'
  if (!db.customers.some((c) => c.id === input.customerId && c.active)) e.customerId = 'Pilih pelanggan.'
  if (!db.products.some((p) => p.id === input.productId && p.active)) e.productId = 'Pilih produk.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.orderDate)) e.orderDate = 'Tanggal order wajib diisi.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.deliveryDate)) e.deliveryDate = 'Tanggal kirim wajib diisi.'
  else if (input.orderDate && input.deliveryDate < input.orderDate)
    e.deliveryDate = 'Tanggal kirim tidak boleh sebelum tanggal order.'
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) e.quantity = 'Kuantitas harus lebih dari 0 liter.'
  else if (input.quantity > 100_000_000) e.quantity = 'Kuantitas terlalu besar.'
  if (input.deliveryAddress.trim().length < 5) e.deliveryAddress = 'Alamat pengiriman wajib diisi.'
  if (input.unitPrice != null && (!Number.isFinite(input.unitPrice) || input.unitPrice < 0)) e.unitPrice = 'Harga jual per liter tidak valid.'
  for (const key of ['ppnRate', 'pph22Rate', 'pbbkbRate'] as const) {
    const rate = input[key]
    if (rate != null && (!Number.isFinite(rate) || rate < 0 || rate > 100)) e[key] = 'Tarif harus antara 0–100%.'
  }
  return e
}

export function createSO(db: DemoDB, actor: User, input: SOInput, now: string, submit = false) {
  if (!can(actor, 'so.create')) fail('Peran Anda tidak dapat membuat Sales Order.')
  requireBranch(actor, input.branchId)
  const errors = validateSOInput(db, input)
  if (Object.keys(errors).length) fail(Object.values(errors)[0]!)
  const branch = db.branches.find((b) => b.id === input.branchId)!
  const { number, counters } = nextDocNumber(db.config, 'SO', branch.code, now)
  const so: SalesOrder = {
    id: makeId('so'),
    number,
    ...input,
    status: submit ? 'submitted' : 'draft',
    createdBy: actor.id,
    createdAt: now,
    updatedAt: now,
    submittedAt: submit ? now : undefined,
  }
  let next: DemoDB = { ...db, salesOrders: [...db.salesOrders, so], config: { ...db.config, counters } }
  next = appendAudit(next, {
    at: now,
    userId: actor.id,
    entityType: 'SO',
    entityId: so.id,
    action: submit ? 'SO dibuat & diajukan' : 'SO dibuat sebagai draf',
    toStatus: so.status,
  })
  return { db: next, id: so.id }
}

export function updateSO(db: DemoDB, actor: User, id: string, input: SOInput, now: string) {
  const so = requireSO(db, id)
  if (!can(actor, 'so.create')) fail('Peran Anda tidak dapat mengubah Sales Order.')
  requireBranch(actor, so.branchId)
  requireBranch(actor, input.branchId)
  if (so.status !== 'draft' && so.status !== 'rejected') fail('Hanya SO berstatus Draf atau Ditolak yang dapat diubah.')
  if (input.branchId !== so.branchId) fail('Cabang tidak dapat diubah setelah nomor SO diterbitkan.')
  const errors = validateSOInput(db, input)
  if (Object.keys(errors).length) fail(Object.values(errors)[0]!)
  const updated: SalesOrder = { ...so, ...input, status: 'draft', updatedAt: now }
  return appendAudit(putSO(db, updated), {
    at: now,
    userId: actor.id,
    entityType: 'SO',
    entityId: id,
    action: 'SO diperbarui',
    fromStatus: so.status,
    toStatus: 'draft',
  })
}

export function submitSO(db: DemoDB, actor: User, id: string, now: string) {
  const so = requireSO(db, id)
  if (!can(actor, 'so.create')) fail('Peran Anda tidak dapat mengajukan SO.')
  requireBranch(actor, so.branchId)
  if (so.status !== 'draft' && so.status !== 'rejected') fail('SO hanya dapat diajukan dari status Draf/Ditolak.')
  return appendAudit(putSO(db, { ...so, status: 'submitted', submittedAt: now, updatedAt: now }), {
    at: now,
    userId: actor.id,
    entityType: 'SO',
    entityId: id,
    action: 'SO diajukan untuk persetujuan',
    fromStatus: so.status,
    toStatus: 'submitted',
  })
}

export function reviewSO(db: DemoDB, actor: User, id: string, decision: 'approve' | 'reject', note: string, now: string) {
  const so = requireSO(db, id)
  if (!can(actor, 'so.approve')) fail('Hanya Supervisor/Admin yang dapat menyetujui SO.')
  requireBranch(actor, so.branchId)
  if (so.status !== 'submitted') fail('SO tidak sedang menunggu persetujuan.')
  if (decision === 'reject' && !note.trim()) fail('Alasan penolakan wajib diisi.')
  if (so.createdBy === actor.id && actor.role !== 'admin') fail('Pembuat SO tidak dapat menyetujui SO sendiri.')
  const status = decision === 'approve' ? 'approved' : 'rejected'
  return appendAudit(
    putSO(db, { ...so, status, reviewedBy: actor.id, reviewedAt: now, reviewNote: note.trim() || undefined, updatedAt: now }),
    {
      at: now,
      userId: actor.id,
      entityType: 'SO',
      entityId: id,
      action: decision === 'approve' ? 'SO disetujui' : 'SO ditolak',
      fromStatus: so.status,
      toStatus: status,
      note: note.trim() || undefined,
    },
  )
}

export function cancelSO(db: DemoDB, actor: User, id: string, reason: string, now: string) {
  const so = requireSO(db, id)
  if (!can(actor, 'so.cancel')) fail('Peran Anda tidak dapat membatalkan SO.')
  requireBranch(actor, so.branchId)
  if (!reason.trim()) fail('Alasan pembatalan wajib diisi.')
  if (['closed', 'cancelled'].includes(so.status)) fail('SO sudah selesai atau dibatalkan.')
  const active = sjForSO(db, id).filter((s) => s.status !== 'cancelled')
  if (active.length) fail('SO memiliki Surat Jalan aktif. Batalkan SJ terlebih dahulu.')
  return appendAudit(putSO(db, { ...so, status: 'cancelled', updatedAt: now }), {
    at: now,
    userId: actor.id,
    entityType: 'SO',
    entityId: id,
    action: 'SO dibatalkan',
    fromStatus: so.status,
    toStatus: 'cancelled',
    note: reason.trim(),
  })
}

export function closeSO(db: DemoDB, actor: User, id: string, note: string, now: string) {
  const so = requireSO(db, id)
  if (!can(actor, 'so.close')) fail('Peran Anda tidak dapat menutup SO.')
  requireBranch(actor, so.branchId)
  if (so.status !== 'approved') fail('Hanya SO yang disetujui yang dapat ditutup.')
  const sjs = sjForSO(db, id)
  if (sjs.some((s) => s.status !== 'closed' && s.status !== 'cancelled'))
    fail('Semua Surat Jalan harus Ditutup atau Dibatalkan sebelum SO ditutup.')
  const { remaining } = soQuantities(so, sjs)
  if (remaining > 0 && !note.trim()) fail('SO masih memiliki sisa kuantitas — catatan penutupan wajib diisi.')
  return appendAudit(putSO(db, { ...so, status: 'closed', updatedAt: now }), {
    at: now,
    userId: actor.id,
    entityType: 'SO',
    entityId: id,
    action: remaining > 0 ? `SO ditutup dengan sisa ${formatLiters(remaining)}` : 'SO ditutup (terkirim penuh)',
    fromStatus: so.status,
    toStatus: 'closed',
    note: note.trim() || undefined,
  })
}

/* ------------------------------------------------------------------ */
/* Surat Jalan                                                         */
/* ------------------------------------------------------------------ */

export interface SJInput {
  soId: string
  plannedQuantity: number
  plannedDate: string
  vehiclePlate: string
  driverName: string
  notes: string
}

const emptyChecklist = (): DocChecklist => ({
  signedByDriver: false,
  signedByCustomer: false,
  stamped: false,
  quantityMatches: false,
})

export function createSJ(db: DemoDB, actor: User, input: SJInput, now: string) {
  if (!can(actor, 'sj.create')) fail('Peran Anda tidak dapat menerbitkan Surat Jalan.')
  const so = requireSO(db, input.soId)
  requireBranch(actor, so.branchId)
  if (so.status !== 'approved') fail('Surat Jalan hanya dapat diterbitkan dari SO yang disetujui.')
  const qtyErr = validateSJQuantity(so, sjForSO(db, so.id), input.plannedQuantity)
  if (qtyErr) fail(qtyErr)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.plannedDate)) fail('Tanggal rencana muat wajib diisi.')
  if (!input.vehiclePlate.trim()) fail('Nomor polisi kendaraan wajib diisi.')
  if (!input.driverName.trim()) fail('Nama pengemudi wajib diisi.')
  const branch = db.branches.find((b) => b.id === so.branchId)!
  const { number, counters } = nextDocNumber(db.config, 'SJ', branch.code, now)
  const sj: SuratJalan = {
    id: makeId('sj'),
    number,
    trackingCode: makeTrackingCode(),
    soId: so.id,
    branchId: so.branchId,
    plannedQuantity: input.plannedQuantity,
    plannedDate: input.plannedDate,
    vehiclePlate: input.vehiclePlate.trim().toUpperCase(),
    driverName: input.driverName.trim(),
    notes: input.notes.trim(),
    status: 'issued',
    createdBy: actor.id,
    createdAt: now,
    updatedAt: now,
    varianceStatus: 'none',
    checklist: emptyChecklist(),
  }
  let next: DemoDB = { ...db, suratJalan: [...db.suratJalan, sj], config: { ...db.config, counters } }
  next = appendAudit(next, {
    at: now,
    userId: actor.id,
    entityType: 'SJ',
    entityId: sj.id,
    action: `SJ diterbitkan untuk ${so.number} (${formatLiters(sj.plannedQuantity)})`,
    toStatus: 'issued',
  })
  return { db: next, id: sj.id }
}

export function cancelSJ(db: DemoDB, actor: User, id: string, reason: string, now: string) {
  const sj = requireSJ(db, id)
  if (!can(actor, 'sj.cancel')) fail('Peran Anda tidak dapat membatalkan SJ.')
  requireBranch(actor, sj.branchId)
  if (sj.status !== 'issued' && sj.status !== 'acknowledged') fail('SJ yang sudah dimuat tidak dapat dibatalkan.')
  if (!reason.trim()) fail('Alasan pembatalan wajib diisi.')
  return appendAudit(putSJ(db, { ...sj, status: 'cancelled', cancelReason: reason.trim(), updatedAt: now }), {
    at: now,
    userId: actor.id,
    entityType: 'SJ',
    entityId: id,
    action: 'SJ dibatalkan',
    fromStatus: sj.status,
    toStatus: 'cancelled',
    note: reason.trim(),
  })
}

export function acknowledgeSJ(db: DemoDB, actor: User, id: string, now: string) {
  const sj = requireSJ(db, id)
  if (!can(actor, 'sj.execute')) fail('Hanya Terminal yang dapat menerima SJ.')
  requireBranch(actor, sj.branchId)
  if (sj.status !== 'issued') fail('SJ tidak dalam status Diterbitkan.')
  return appendAudit(putSJ(db, { ...sj, status: 'acknowledged', acknowledgedAt: now, acknowledgedBy: actor.id, updatedAt: now }), {
    at: now,
    userId: actor.id,
    entityType: 'SJ',
    entityId: id,
    action: 'SJ diterima oleh Terminal',
    fromStatus: sj.status,
    toStatus: 'acknowledged',
  })
}

export interface ExecutionInput {
  actualQuantity: number
  executedAt: string // ISO
  operatorName: string
  notes: string
  varianceReason: string
}

export function recordExecution(db: DemoDB, actor: User, id: string, input: ExecutionInput, now: string) {
  const sj = requireSJ(db, id)
  if (!can(actor, 'sj.execute')) fail('Hanya Terminal yang dapat mencatat realisasi muat.')
  requireBranch(actor, sj.branchId)
  if (sj.status !== 'acknowledged') fail('SJ harus diterima Terminal sebelum realisasi dicatat.')
  if (!Number.isFinite(input.actualQuantity) || input.actualQuantity < 0) fail('Kuantitas aktual tidak valid.')
  if (!input.operatorName.trim()) fail('Nama operator wajib diisi.')
  if (Number.isNaN(new Date(input.executedAt).getTime())) fail('Waktu pelaksanaan tidak valid.')
  const so = requireSO(db, sj.soId)
  // Actual may not push total beyond ordered quantity.
  const others = sjForSO(db, so.id).filter((s) => s.id !== sj.id)
  const { remaining } = soQuantities(so, others)
  if (input.actualQuantity > remaining + 1e-9)
    fail(`Kuantitas aktual melebihi sisa SO (${formatLiters(remaining)}). Ajukan SO tambahan.`)

  const v = variance({ plannedQuantity: sj.plannedQuantity, actualQuantity: input.actualQuantity })!
  const withinTolerance = Math.abs(v.pct) <= db.config.varianceTolerancePct
  const hasDiff = v.diff !== 0
  if (hasDiff && !withinTolerance && !input.varianceReason.trim())
    fail('Terdapat selisih kuantitas — alasan selisih wajib diisi.')
  const varianceStatus = !hasDiff ? 'none' : withinTolerance ? 'approved' : 'pending'

  let next = putSJ(db, {
    ...sj,
    status: 'loaded',
    actualQuantity: input.actualQuantity,
    executedAt: input.executedAt,
    operatorName: input.operatorName.trim(),
    terminalNotes: input.notes.trim(),
    varianceStatus,
    varianceReason: input.varianceReason.trim() || undefined,
    varianceReviewNote: varianceStatus === 'approved' ? `Otomatis: dalam toleransi ${db.config.varianceTolerancePct}%` : undefined,
    varianceReviewedAt: varianceStatus === 'approved' ? now : undefined,
    updatedAt: now,
  })
  next = appendAudit(next, {
    at: now,
    userId: actor.id,
    entityType: 'SJ',
    entityId: id,
    action: `Realisasi muat dicatat: ${formatLiters(input.actualQuantity)} (rencana ${formatLiters(sj.plannedQuantity)})`,
    fromStatus: sj.status,
    toStatus: 'loaded',
    note: input.notes.trim() || undefined,
  })
  if (hasDiff)
    next = appendAudit(next, {
      at: now,
      userId: actor.id,
      entityType: 'SJ',
      entityId: id,
      action:
        varianceStatus === 'pending'
          ? `Selisih ${formatLiters(v.diff)} menunggu review Supervisor`
          : `Selisih ${formatLiters(v.diff)} dalam toleransi — disetujui otomatis`,
      toStatus: `variance:${varianceStatus}`,
      note: input.varianceReason.trim() || undefined,
    })
  return next
}

export function reviewVariance(db: DemoDB, actor: User, id: string, decision: 'approve' | 'reject', note: string, now: string) {
  const sj = requireSJ(db, id)
  if (!can(actor, 'variance.review')) fail('Hanya Supervisor/Admin yang dapat mereview selisih.')
  requireBranch(actor, sj.branchId)
  if (sj.varianceStatus !== 'pending') fail('Tidak ada selisih yang menunggu review.')
  if (decision === 'reject' && !note.trim()) fail('Alasan penolakan selisih wajib diisi.')
  const base = { ...sj, varianceReviewedBy: actor.id, varianceReviewedAt: now, varianceReviewNote: note.trim() || undefined, updatedAt: now }
  // Rejection sends SJ back to Terminal for re-recording; the previous figures stay in the audit log.
  const updated: SuratJalan =
    decision === 'approve'
      ? { ...base, varianceStatus: 'approved' }
      : {
          ...base,
          varianceStatus: 'rejected',
          status: sj.status === 'loaded' ? 'acknowledged' : sj.status,
          actualQuantity: sj.status === 'loaded' ? undefined : sj.actualQuantity,
        }
  return appendAudit(putSJ(db, updated), {
    at: now,
    userId: actor.id,
    entityType: 'SJ',
    entityId: id,
    action: decision === 'approve' ? 'Selisih kuantitas disetujui' : 'Selisih ditolak — Terminal diminta mencatat ulang',
    fromStatus: sj.status,
    toStatus: updated.status,
    note: note.trim() || undefined,
  })
}

export function recordReturn(db: DemoDB, actor: User, id: string, returnedAt: string, now: string) {
  const sj = requireSJ(db, id)
  if (!can(actor, 'sj.accounting')) fail('Hanya Akuntansi yang dapat mencatat dokumen kembali.')
  requireBranch(actor, sj.branchId)
  if (sj.status !== 'loaded') fail('Dokumen hanya dapat diterima setelah muat selesai.')
  if (Number.isNaN(new Date(returnedAt).getTime())) fail('Waktu penerimaan dokumen tidak valid.')
  return appendAudit(putSJ(db, { ...sj, status: 'returned', returnedAt, returnedRecordedBy: actor.id, updatedAt: now }), {
    at: now,
    userId: actor.id,
    entityType: 'SJ',
    entityId: id,
    action: 'Dokumen fisik SJ diterima Akuntansi',
    fromStatus: sj.status,
    toStatus: 'returned',
  })
}

export interface VerificationInput {
  checklist: DocChecklist
  verificationNotes: string
  attachmentName?: string
  attachmentDataUrl?: string
}

export const checklistComplete = (c: DocChecklist) => Object.values(c).every(Boolean)

/** Saves checklist/attachment; marks verified when every check passes. */
export function verifySJ(db: DemoDB, actor: User, id: string, input: VerificationInput, now: string) {
  const sj = requireSJ(db, id)
  if (!can(actor, 'sj.accounting')) fail('Hanya Akuntansi yang dapat memverifikasi dokumen.')
  requireBranch(actor, sj.branchId)
  if (sj.status !== 'returned' && sj.status !== 'verified') fail('Dokumen harus diterima Akuntansi terlebih dahulu.')
  const complete = checklistComplete(input.checklist)
  const status = complete ? 'verified' : 'returned'
  return appendAudit(
    putSJ(db, {
      ...sj,
      checklist: input.checklist,
      verificationNotes: input.verificationNotes.trim(),
      attachmentName: input.attachmentName ?? sj.attachmentName,
      attachmentDataUrl: input.attachmentDataUrl ?? sj.attachmentDataUrl,
      status,
      verifiedAt: complete ? now : undefined,
      verifiedBy: complete ? actor.id : undefined,
      updatedAt: now,
    }),
    {
      at: now,
      userId: actor.id,
      entityType: 'SJ',
      entityId: id,
      action: complete ? 'Dokumen diverifikasi lengkap' : 'Pemeriksaan dokumen disimpan (belum lengkap)',
      fromStatus: sj.status,
      toStatus: status,
      note: input.verificationNotes.trim() || undefined,
    },
  )
}

export function closeSJ(db: DemoDB, actor: User, id: string, now: string) {
  const sj = requireSJ(db, id)
  if (!can(actor, 'sj.accounting')) fail('Hanya Akuntansi yang dapat menutup SJ.')
  requireBranch(actor, sj.branchId)
  if (sj.status !== 'verified') fail('SJ harus terverifikasi sebelum ditutup.')
  if (!checklistComplete(sj.checklist)) fail('Checklist kelengkapan dokumen belum lengkap.')
  if (sj.varianceStatus === 'pending' || sj.varianceStatus === 'rejected')
    fail('Selisih kuantitas belum disetujui Supervisor.')
  return appendAudit(putSJ(db, { ...sj, status: 'closed', closedAt: now, closedBy: actor.id, updatedAt: now }), {
    at: now,
    userId: actor.id,
    entityType: 'SJ',
    entityId: id,
    action: 'SJ ditutup',
    fromStatus: sj.status,
    toStatus: 'closed',
  })
}

/** Which role is expected to act next on an SJ — used for queues and badges. */
export function sjNextStep(sj: SuratJalan): { label: string; role: User['role'] } | null {
  if (sj.varianceStatus === 'pending') return { label: 'Review selisih', role: 'supervisor' }
  switch (sj.status) {
    case 'issued':
      return { label: 'Terima di Terminal', role: 'terminal' }
    case 'acknowledged':
      return { label: sj.varianceStatus === 'rejected' ? 'Catat ulang realisasi' : 'Catat realisasi muat', role: 'terminal' }
    case 'loaded':
      return { label: 'Terima dokumen fisik', role: 'accounting' }
    case 'returned':
      return { label: 'Verifikasi dokumen', role: 'accounting' }
    case 'verified':
      return { label: 'Tutup SJ', role: 'accounting' }
    default:
      return null
  }
}
