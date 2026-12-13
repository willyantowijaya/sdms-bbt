import { describe, expect, it } from 'vitest'
import { buildSeed, DEMO_USERS } from './seed'
import {
  acknowledgeSJ,
  closeSJ,
  closeSO,
  committedQuantity,
  createSJ,
  createSO,
  DomainError,
  recordExecution,
  recordReturn,
  reviewSO,
  reviewVariance,
  soQuantities,
  submitSO,
  verifySJ,
} from './workflow'
import { formatDocNumber } from './numbering'
import { parseNumberInput } from './format'
import type { DemoDB } from './types'

const user = (id: string) => DEMO_USERS.find((u) => u.id === id)!
const mkt = user('u_mkt_mrk')
const spv = user('u_spv')
const trm = user('u_trm_mrk')
const acc = user('u_acc')
const now = '2026-12-01T03:00:00.000Z'

function emptyDb(): DemoDB {
  const seed = buildSeed(new Date('2026-12-01T00:00:00Z'))
  return { ...seed, salesOrders: [], suratJalan: [], audit: [], config: { ...seed.config, counters: {} } }
}

function approvedSO(qty = 10000) {
  let db = emptyDb()
  const r = createSO(
    db,
    mkt,
    {
      branchId: 'br_mrk',
      customerId: 'c_1',
      productId: 'p_1',
      orderDate: '2026-12-01',
      quantity: qty,
      deliveryDate: '2026-12-03',
      deliveryAddress: 'Alamat Demo No. 1',
      deliveryNotes: '',
      notes: '',
    },
    now,
    true,
  )
  db = reviewSO(r.db, spv, r.id, 'approve', '', now)
  return { db, soId: r.id }
}

const sjInput = (soId: string, qty: number) => ({
  soId,
  plannedQuantity: qty,
  plannedDate: '2026-12-02',
  vehiclePlate: 'b 1 dmo',
  driverName: 'Demo',
  notes: '',
})

const exec = (qty: number, reason = '') => ({
  actualQuantity: qty,
  executedAt: now,
  operatorName: 'Operator Demo',
  notes: '',
  varianceReason: reason,
})

describe('quantity rules', () => {
  it('allows partial SJs up to the approved SO quantity', () => {
    let { db, soId } = approvedSO(10000)
    db = createSJ(db, mkt, sjInput(soId, 6000), now).db
    db = createSJ(db, mkt, sjInput(soId, 4000), now).db
    const so = db.salesOrders[0]!
    expect(soQuantities(so, db.suratJalan).remaining).toBe(0)
  })

  it('rejects an SJ that exceeds the remaining quantity', () => {
    let { db, soId } = approvedSO(10000)
    db = createSJ(db, mkt, sjInput(soId, 6000), now).db
    expect(() => createSJ(db, mkt, sjInput(soId, 4001), now)).toThrow(/melebihi sisa/)
  })

  it('rejects zero or negative quantities', () => {
    const { db, soId } = approvedSO()
    expect(() => createSJ(db, mkt, sjInput(soId, 0), now)).toThrow(DomainError)
  })

  it('does not allow SJ from an unapproved SO', () => {
    const db = emptyDb()
    const r = createSO(
      db,
      mkt,
      {
        branchId: 'br_mrk',
        customerId: 'c_1',
        productId: 'p_1',
        orderDate: '2026-12-01',
        quantity: 1000,
        deliveryDate: '2026-12-01',
        deliveryAddress: 'Alamat Demo',
        deliveryNotes: '',
        notes: '',
      },
      now,
    )
    expect(() => createSJ(r.db, mkt, sjInput(r.id, 100), now)).toThrow(/disetujui/)
  })

  it('cancelled SJs release their quantity', () => {
    const sj = { status: 'cancelled', plannedQuantity: 500, varianceStatus: 'none' } as never
    expect(committedQuantity(sj)).toBe(0)
  })
})

describe('branch scoping and roles', () => {
  it('prevents marketing from another branch creating SJ', () => {
    const { db, soId } = approvedSO()
    expect(() => createSJ(db, user('u_mkt_grs'), sjInput(soId, 100), now)).toThrow(/akses/)
  })
  it('prevents marketing from approving or re-submitting a submitted SO', () => {
    const db = emptyDb()
    const r = createSO(
      db,
      user('u_admin'),
      {
        branchId: 'br_mrk',
        customerId: 'c_1',
        productId: 'p_1',
        orderDate: '2026-12-01',
        quantity: 1000,
        deliveryDate: '2026-12-01',
        deliveryAddress: 'Alamat Demo',
        deliveryNotes: '',
        notes: '',
      },
      now,
      true,
    )
    // Admin is allowed (break-glass); a marketing user cannot approve at all.
    expect(() => reviewSO(r.db, mkt, r.id, 'approve', '', now)).toThrow()
    expect(() => submitSO(r.db, mkt, r.id, now)).toThrow()
  })
})

describe('SJ workflow transitions', () => {
  function loaded(actual: number, reason = '') {
    let { db, soId } = approvedSO(10000)
    const r = createSJ(db, mkt, sjInput(soId, 5000), now)
    db = acknowledgeSJ(r.db, trm, r.id, now)
    db = recordExecution(db, trm, r.id, exec(actual, reason), now)
    return { db, id: r.id, soId }
  }

  it('requires acknowledgement before execution', () => {
    const { db, soId } = approvedSO()
    const r = createSJ(db, mkt, sjInput(soId, 100), now)
    expect(() => recordExecution(r.db, trm, r.id, exec(100), now)).toThrow(/diterima/)
  })

  it('records an exact load without variance', () => {
    const { db, id } = loaded(5000)
    const sj = db.suratJalan.find((s) => s.id === id)!
    expect(sj.status).toBe('loaded')
    expect(sj.varianceStatus).toBe('none')
  })

  it('auto-approves a variance inside tolerance (0.5%)', () => {
    const { db, id } = loaded(4990)
    expect(db.suratJalan.find((s) => s.id === id)!.varianceStatus).toBe('approved')
  })

  it('flags a variance above tolerance for supervisor review and needs a reason', () => {
    let { db, soId } = approvedSO(10000)
    const r = createSJ(db, mkt, sjInput(soId, 5000), now)
    db = acknowledgeSJ(r.db, trm, r.id, now)
    expect(() => recordExecution(db, trm, r.id, exec(4800), now)).toThrow(/alasan/)
    const { db: db2, id } = loaded(4800, 'Flowmeter')
    expect(db2.suratJalan.find((s) => s.id === id)!.varianceStatus).toBe('pending')
  })

  it('blocks closing until a pending variance is approved', () => {
    let { db, id } = loaded(4800, 'Flowmeter')
    db = recordReturn(db, acc, id, now, now)
    db = verifySJ(
      db,
      acc,
      id,
      { checklist: { signedByDriver: true, signedByCustomer: true, stamped: true, quantityMatches: true }, verificationNotes: '' },
      now,
    )
    expect(() => closeSJ(db, acc, id, now)).toThrow(/Selisih/)
    db = reviewVariance(db, spv, id, 'approve', 'OK', now)
    db = closeSJ(db, acc, id, now)
    expect(db.suratJalan.find((s) => s.id === id)!.status).toBe('closed')
  })

  it('rejected variance sends SJ back to terminal for re-recording', () => {
    let { db, id } = loaded(4800, 'Flowmeter')
    db = reviewVariance(db, spv, id, 'reject', 'Ukur ulang', now)
    const sj = db.suratJalan.find((s) => s.id === id)!
    expect(sj.status).toBe('acknowledged')
    expect(sj.actualQuantity).toBeUndefined()
    db = recordExecution(db, trm, id, exec(5000), now)
    expect(db.suratJalan.find((s) => s.id === id)!.varianceStatus).toBe('none')
  })

  it('does not verify with an incomplete checklist', () => {
    let { db, id } = loaded(5000)
    db = recordReturn(db, acc, id, now, now)
    db = verifySJ(
      db,
      acc,
      id,
      { checklist: { signedByDriver: true, signedByCustomer: false, stamped: true, quantityMatches: true }, verificationNotes: '' },
      now,
    )
    expect(db.suratJalan.find((s) => s.id === id)!.status).toBe('returned')
    expect(() => closeSJ(db, acc, id, now)).toThrow()
  })

  it('SO close requires all SJs finished, and a note when quantity remains', () => {
    let { db, id, soId } = loaded(5000)
    expect(() => closeSO(db, spv, soId, '', now)).toThrow(/Semua Surat Jalan/)
    db = recordReturn(db, acc, id, now, now)
    db = verifySJ(
      db,
      acc,
      id,
      { checklist: { signedByDriver: true, signedByCustomer: true, stamped: true, quantityMatches: true }, verificationNotes: '' },
      now,
    )
    db = closeSJ(db, acc, id, now)
    expect(() => closeSO(db, spv, soId, '', now)).toThrow(/catatan/)
    db = closeSO(db, spv, soId, 'Sisa tidak diambil', now)
    expect(db.salesOrders[0]!.status).toBe('closed')
  })

  it('writes an audit entry for every transition', () => {
    const { db } = loaded(5000)
    // SO created+submitted, approved, SJ issued, acknowledged, executed
    expect(db.audit.length).toBe(5)
  })
})

describe('helpers', () => {
  it('formats document numbers', () => {
    expect(formatDocNumber('SJ/{BR}/{YYYY}/{MM}/{SEQ}', 'MRK', new Date('2026-03-05T00:00:00Z'), 7, 4)).toBe(
      'SJ/MRK/2026/03/0007',
    )
  })
  it('parses Indonesian numbers', () => {
    expect(parseNumberInput('12.500')).toBe(12500)
    expect(parseNumberInput('12.500,5')).toBe(12500.5)
    expect(parseNumberInput('800')).toBe(800)
  })
  it('builds a consistent seed for all three branches', () => {
    const db = buildSeed()
    for (const b of ['br_mrk', 'br_grs', 'br_mdn']) expect(db.salesOrders.some((s) => s.branchId === b)).toBe(true)
    for (const so of db.salesOrders) expect(soQuantities(so, db.suratJalan).remaining).toBeGreaterThanOrEqual(0)
  })
})
