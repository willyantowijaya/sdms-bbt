/**
 * DEMO seed data. All names are fictitious and labelled "(DEMO)".
 * Records are produced by replaying the real workflow functions so that
 * statuses, quantities, numbering and audit history are always consistent.
 */
import type { Branch, Customer, DemoDB, Product, User } from './types'
import {
  acknowledgeSJ,
  closeSJ,
  closeSO,
  createSJ,
  createSO,
  recordExecution,
  recordReturn,
  reviewSO,
  reviewVariance,
  submitSO,
  verifySJ,
} from './workflow'

export const DB_VERSION = 1

const branches: Branch[] = [
  { id: 'br_mrk', code: 'MRK', name: 'Merak', address: 'Kawasan Terminal Demo, Merak, Cilegon, Banten', active: true },
  { id: 'br_grs', code: 'GRS', name: 'Gresik', address: 'Kawasan Terminal Demo, Gresik, Jawa Timur', active: true },
  { id: 'br_mdn', code: 'MDN', name: 'Medan', address: 'Kawasan Terminal Demo, Belawan, Medan, Sumatera Utara', active: true },
]

export const DEMO_USERS: User[] = [
  { id: 'u_admin', name: 'Admin Sistem (DEMO)', email: 'admin@demo.sdms', role: 'admin', branchIds: [], active: true },
  { id: 'u_spv', name: 'Supervisor Pusat (DEMO)', email: 'supervisor@demo.sdms', role: 'supervisor', branchIds: [], active: true },
  { id: 'u_mkt_mrk', name: 'Marketing Merak (DEMO)', email: 'marketing.merak@demo.sdms', role: 'marketing', branchIds: ['br_mrk'], active: true },
  { id: 'u_mkt_grs', name: 'Marketing Gresik (DEMO)', email: 'marketing.gresik@demo.sdms', role: 'marketing', branchIds: ['br_grs'], active: true },
  { id: 'u_mkt_mdn', name: 'Marketing Medan (DEMO)', email: 'marketing.medan@demo.sdms', role: 'marketing', branchIds: ['br_mdn'], active: true },
  { id: 'u_trm_mrk', name: 'Operator Terminal Merak (DEMO)', email: 'terminal.merak@demo.sdms', role: 'terminal', branchIds: ['br_mrk'], active: true },
  { id: 'u_trm_grs', name: 'Operator Terminal Gresik (DEMO)', email: 'terminal.gresik@demo.sdms', role: 'terminal', branchIds: ['br_grs'], active: true },
  { id: 'u_trm_mdn', name: 'Operator Terminal Medan (DEMO)', email: 'terminal.medan@demo.sdms', role: 'terminal', branchIds: ['br_mdn'], active: true },
  { id: 'u_acc', name: 'Akuntansi Pusat (DEMO)', email: 'akuntansi@demo.sdms', role: 'accounting', branchIds: [], active: true },
  { id: 'u_acc_mdn', name: 'Akuntansi Medan (DEMO)', email: 'akuntansi.medan@demo.sdms', role: 'accounting', branchIds: ['br_mdn'], active: true },
]

const customers: Customer[] = [
  { id: 'c_1', code: 'CUST-001', name: 'PT Contoh Kimia Abadi (DEMO)', address: 'Jl. Contoh Raya No. 1, Cilegon', phone: '0254-000001', active: true },
  { id: 'c_2', code: 'CUST-002', name: 'CV Demo Sumber Energi', address: 'Jl. Percobaan No. 22, Serang', phone: '0254-000002', active: true },
  { id: 'c_3', code: 'CUST-003', name: 'PT Uji Coba Logistik (DEMO)', address: 'Jl. Sampel Industri No. 3, Gresik', phone: '031-0000003', active: true },
  { id: 'c_4', code: 'CUST-004', name: 'PT Sampel Agro Lestari (DEMO)', address: 'Jl. Fiktif No. 44, Medan', phone: '061-0000004', active: true },
  { id: 'c_5', code: 'CUST-005', name: 'PT Fiktif Industri Nusantara (DEMO)', address: 'Kawasan Industri Contoh Blok F5, Surabaya', phone: '031-0000005', active: true },
  { id: 'c_6', code: 'CUST-006', name: 'UD Contoh Makmur (DEMO)', address: 'Jl. Demo Pelabuhan No. 6, Belawan', phone: '061-0000006', active: true },
]

const products: Product[] = [
  { id: 'p_1', code: 'PRD-MTH', name: 'Metanol (DEMO)', unit: 'L', active: true },
  { id: 'p_2', code: 'PRD-CPO', name: 'Minyak Sawit Mentah / CPO (DEMO)', unit: 'L', active: true },
  { id: 'p_3', code: 'PRD-HSD', name: 'Solar Industri (DEMO)', unit: 'L', active: true },
  { id: 'p_4', code: 'PRD-ETH', name: 'Etanol Teknis (DEMO)', unit: 'L', active: true },
  { id: 'p_5', code: 'PRD-ACA', name: 'Asam Asetat (DEMO)', unit: 'L', active: true },
]

const DOC_OK = { signedByDriver: true, signedByCustomer: true, stamped: true, quantityMatches: true }

type SJStage = 'issued' | 'acknowledged' | 'loaded' | 'variance' | 'returned' | 'verified' | 'closed'
interface Scenario {
  branch: string
  customer: string
  product: string
  qty: number
  daysAgo: number
  end: 'draft' | 'submitted' | 'rejected' | 'approved' | 'closed'
  sjs?: { qty: number; stage: SJStage; actual?: number }[]
}

const SCENARIOS: Scenario[] = [
  // Merak
  { branch: 'br_mrk', customer: 'c_1', product: 'p_1', qty: 60000, daysAgo: 24, end: 'closed', sjs: [
    { qty: 30000, stage: 'closed' }, { qty: 30000, stage: 'closed', actual: 29950 } ] },
  { branch: 'br_mrk', customer: 'c_2', product: 'p_3', qty: 48000, daysAgo: 12, end: 'approved', sjs: [
    { qty: 16000, stage: 'closed' }, { qty: 16000, stage: 'loaded', actual: 15820 }, { qty: 8000, stage: 'issued' } ] },
  { branch: 'br_mrk', customer: 'c_1', product: 'p_4', qty: 24000, daysAgo: 6, end: 'approved', sjs: [
    { qty: 12000, stage: 'acknowledged' } ] },
  { branch: 'br_mrk', customer: 'c_5', product: 'p_1', qty: 32000, daysAgo: 2, end: 'submitted' },
  { branch: 'br_mrk', customer: 'c_2', product: 'p_5', qty: 10000, daysAgo: 1, end: 'draft' },
  // Gresik
  { branch: 'br_grs', customer: 'c_3', product: 'p_2', qty: 90000, daysAgo: 20, end: 'approved', sjs: [
    { qty: 30000, stage: 'closed' }, { qty: 30000, stage: 'verified' }, { qty: 30000, stage: 'returned' } ] },
  { branch: 'br_grs', customer: 'c_5', product: 'p_4', qty: 40000, daysAgo: 9, end: 'approved', sjs: [
    { qty: 20000, stage: 'variance', actual: 19400 }, { qty: 10000, stage: 'issued' } ] },
  { branch: 'br_grs', customer: 'c_3', product: 'p_1', qty: 15000, daysAgo: 4, end: 'rejected' },
  { branch: 'br_grs', customer: 'c_5', product: 'p_3', qty: 22000, daysAgo: 1, end: 'submitted' },
  // Medan
  { branch: 'br_mdn', customer: 'c_4', product: 'p_2', qty: 120000, daysAgo: 28, end: 'closed', sjs: [
    { qty: 40000, stage: 'closed' }, { qty: 40000, stage: 'closed' }, { qty: 40000, stage: 'closed', actual: 39880 } ] },
  { branch: 'br_mdn', customer: 'c_6', product: 'p_3', qty: 36000, daysAgo: 8, end: 'approved', sjs: [
    { qty: 18000, stage: 'loaded' }, { qty: 9000, stage: 'variance', actual: 9350 } ] },
  { branch: 'br_mdn', customer: 'c_4', product: 'p_2', qty: 50000, daysAgo: 3, end: 'approved', sjs: [
    { qty: 25000, stage: 'issued' } ] },
  { branch: 'br_mdn', customer: 'c_6', product: 'p_5', qty: 8000, daysAgo: 0, end: 'submitted' },
]

const PLATES = ['B 9123 DMO', 'L 8456 DMO', 'BK 8789 DMO', 'A 9001 DMO', 'W 8102 DMO', 'BK 9334 DMO']
const DRIVERS = ['Pengemudi Demo A', 'Pengemudi Demo B', 'Pengemudi Demo C', 'Pengemudi Demo D']

export function buildSeed(base = new Date()): DemoDB {
  let db: DemoDB = {
    version: DB_VERSION,
    branches,
    users: DEMO_USERS,
    customers,
    products,
    salesOrders: [],
    suratJalan: [],
    audit: [],
    config: {
      soPattern: 'SO/{BR}/{YYYY}/{MM}/{SEQ}',
      sjPattern: 'SJ/{BR}/{YYYY}/{MM}/{SEQ}',
      seqPadding: 4,
      varianceTolerancePct: 0.5,
      counters: {},
    },
  }
  const u = (id: string) => DEMO_USERS.find((x) => x.id === id)!
  const at = (daysAgo: number, hours: number) =>
    new Date(base.getTime() - daysAgo * 86_400_000 + hours * 3_600_000 - 6 * 3_600_000).toISOString()
  const day = (iso: string) => iso.slice(0, 10)

  // Process oldest first so numbering follows time.
  const ordered = [...SCENARIOS].sort((a, b) => b.daysAgo - a.daysAgo)
  let i = 0
  for (const s of ordered) {
    const code = branches.find((b) => b.id === s.branch)!.code.toLowerCase()
    const mkt = u(`u_mkt_${code}`)
    const trm = u(`u_trm_${code}`)
    const acc = s.branch === 'br_mdn' ? u('u_acc_mdn') : u('u_acc')
    const spv = u('u_spv')
    const t0 = at(s.daysAgo, 0)
    const created = createSO(
      db,
      mkt,
      {
        branchId: s.branch,
        customerId: s.customer,
        productId: s.product,
        orderDate: day(t0),
        quantity: s.qty,
        deliveryDate: day(at(s.daysAgo - 2, 0)),
        deliveryAddress: customers.find((c) => c.id === s.customer)!.address,
        deliveryNotes: 'Pengiriman bertahap sesuai jadwal pelanggan (DEMO).',
        notes: 'Data DEMO — bukan transaksi nyata.',
      },
      t0,
    )
    db = created.db
    const soId = created.id
    if (s.end === 'draft') continue
    db = submitSO(db, mkt, soId, at(s.daysAgo, 1))
    if (s.end === 'submitted') continue
    if (s.end === 'rejected') {
      db = reviewSO(db, spv, soId, 'reject', 'Harga & jadwal perlu dikonfirmasi ulang dengan pelanggan (DEMO).', at(s.daysAgo, 3))
      continue
    }
    db = reviewSO(db, spv, soId, 'approve', 'Disetujui sesuai kontrak (DEMO).', at(s.daysAgo, 3))

    let h = 5
    for (const sjSpec of s.sjs ?? []) {
      const issueAt = at(s.daysAgo, h)
      const r = createSJ(
        db,
        mkt,
        {
          soId,
          plannedQuantity: sjSpec.qty,
          plannedDate: day(issueAt),
          vehiclePlate: PLATES[i % PLATES.length]!,
          driverName: DRIVERS[i % DRIVERS.length]!,
          notes: 'Muat via jalur 2 (DEMO).',
        },
        issueAt,
      )
      i++
      db = r.db
      const id = r.id
      const stage = sjSpec.stage
      if (stage === 'issued') {
        h += 20
        continue
      }
      db = acknowledgeSJ(db, trm, id, at(s.daysAgo, h + 2))
      if (stage === 'acknowledged') {
        h += 20
        continue
      }
      const actual = sjSpec.actual ?? sjSpec.qty
      db = recordExecution(
        db,
        trm,
        id,
        {
          actualQuantity: actual,
          executedAt: at(s.daysAgo, h + 4),
          operatorName: trm.name.replace(' (DEMO)', ''),
          notes: 'Flowmeter terkalibrasi (DEMO).',
          varianceReason: actual !== sjSpec.qty ? 'Pembacaan flowmeter vs rencana berbeda (DEMO).' : '',
        },
        at(s.daysAgo, h + 4),
      )
      if (stage === 'loaded' || stage === 'variance') {
        h += 20
        continue
      }
      const sjNow = db.suratJalan.find((x) => x.id === id)!
      if (sjNow.varianceStatus === 'pending')
        db = reviewVariance(db, spv, id, 'approve', 'Selisih wajar, sesuai berita acara (DEMO).', at(s.daysAgo, h + 6))
      db = recordReturn(db, acc, id, at(s.daysAgo - 1, h), at(s.daysAgo - 1, h))
      if (stage === 'returned') {
        h += 20
        continue
      }
      db = verifySJ(db, acc, id, { checklist: DOC_OK, verificationNotes: 'Dokumen lengkap (DEMO).' }, at(s.daysAgo - 1, h + 2))
      if (stage === 'verified') {
        h += 20
        continue
      }
      db = closeSJ(db, acc, id, at(s.daysAgo - 1, h + 3))
      h += 20
    }
    if (s.end === 'closed') {
      db = closeSO(db, spv, soId, 'Ditutup setelah seluruh SJ selesai (DEMO).', at(s.daysAgo - 2, 12))
    }
  }
  return db
}
