/**
 * Core SDMS domain types. These mirror the planned relational schema
 * (see PLAN.md / docs/schema.md) so the demo store can later be swapped for a
 * real database without changing screens.
 */

export type Role = 'marketing' | 'terminal' | 'accounting' | 'supervisor' | 'admin'

export interface Branch {
  id: string
  code: string // e.g. MRK, GRS, MDN — used in document numbers
  name: string
  address: string
  active: boolean
}

export interface User {
  id: string
  name: string
  email: string
  role: Role
  /** Branch access. Empty array = all branches. */
  branchIds: string[]
  active: boolean
}

export interface Customer {
  id: string
  code: string
  name: string
  address: string
  phone: string
  active: boolean
}

export interface Product {
  id: string
  code: string
  name: string
  unit: 'L'
  active: boolean
}

/** Sales Order lifecycle (commercial status). */
export type SOStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'closed'
  | 'cancelled'

export interface SalesOrder {
  id: string
  number: string
  branchId: string
  customerId: string
  productId: string
  orderDate: string // YYYY-MM-DD
  quantity: number // liters
  deliveryDate: string // YYYY-MM-DD planned
  deliveryAddress: string
  deliveryNotes: string
  notes: string
  /** Commercial values; rates are percentages and editable per SO. */
  poNumber?: string
  unitPrice?: number
  ppnRate?: number
  pph22Rate?: number
  pbbkbRate?: number
  status: SOStatus
  createdBy: string
  createdAt: string // ISO
  updatedAt: string
  submittedAt?: string
  reviewedBy?: string
  reviewedAt?: string
  reviewNote?: string
}

/** Surat Jalan document lifecycle (separate from SO status). */
export type SJStatus =
  | 'issued' // dicetak/diterbitkan, menunggu terminal
  | 'acknowledged' // diterima terminal
  | 'loaded' // muat/keluar selesai, qty aktual tercatat
  | 'returned' // dokumen fisik diterima akuntansi
  | 'verified' // diverifikasi akuntansi
  | 'closed'
  | 'cancelled'

export type VarianceStatus = 'none' | 'pending' | 'approved' | 'rejected'

export interface DocChecklist {
  signedByDriver: boolean
  signedByCustomer: boolean
  stamped: boolean
  quantityMatches: boolean
}

export interface SuratJalan {
  id: string
  number: string
  trackingCode: string
  soId: string
  branchId: string
  plannedQuantity: number
  plannedDate: string
  vehiclePlate: string
  driverName: string
  notes: string
  status: SJStatus
  createdBy: string
  createdAt: string
  updatedAt: string
  // Terminal
  acknowledgedAt?: string
  acknowledgedBy?: string
  actualQuantity?: number
  executedAt?: string
  operatorName?: string
  terminalNotes?: string
  varianceStatus: VarianceStatus
  varianceReason?: string
  varianceReviewedBy?: string
  varianceReviewedAt?: string
  varianceReviewNote?: string
  // Accounting
  returnedAt?: string
  returnedRecordedBy?: string
  checklist: DocChecklist
  attachmentName?: string
  attachmentDataUrl?: string
  verificationNotes?: string
  verifiedAt?: string
  verifiedBy?: string
  closedAt?: string
  closedBy?: string
  cancelReason?: string
}

export type EntityType = 'SO' | 'SJ' | 'MASTER'

export interface AuditEntry {
  id: string
  at: string
  userId: string
  entityType: EntityType
  entityId: string
  action: string
  fromStatus?: string
  toStatus?: string
  note?: string
}

export interface NumberingConfig {
  /** Tokens: {BR} branch code, {YYYY}, {YY}, {MM}, {SEQ} */
  soPattern: string
  sjPattern: string
  seqPadding: number
  /** Percent tolerance before a planned/actual difference needs Supervisor review. */
  varianceTolerancePct: number
  /** Counters keyed by `${docType}|${branchCode}|${YYYY}` */
  counters: Record<string, number>
}

export interface DemoDB {
  version: number
  branches: Branch[]
  users: User[]
  customers: Customer[]
  products: Product[]
  salesOrders: SalesOrder[]
  suratJalan: SuratJalan[]
  audit: AuditEntry[]
  config: NumberingConfig
}
