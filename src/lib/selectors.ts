import type { Filters } from '@/components/sdms/filters'
import { inDateRange } from '@/components/sdms/filters'
import { can, scopeByBranch } from './domain/permissions'
import type { DemoDB, SalesOrder, SuratJalan, User } from './domain/types'
import { sjNextStep } from './domain/workflow'

const norm = (s: string) => s.toLowerCase().trim()

export function filterSOs(db: DemoDB, user: User | null, f: Filters): SalesOrder[] {
  const cust = new Map(db.customers.map((c) => [c.id, c.name]))
  const q = norm(f.q)
  return scopeByBranch(user, db.salesOrders)
    .filter(
      (s) =>
        (!f.branchId || s.branchId === f.branchId) &&
        (!f.customerId || s.customerId === f.customerId) &&
        (!f.status || s.status === f.status) &&
        inDateRange(s.orderDate, f.from, f.to) &&
        (!q || norm(s.number).includes(q) || norm(cust.get(s.customerId) ?? '').includes(q)),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function filterSJs(db: DemoDB, user: User | null, f: Filters): SuratJalan[] {
  const so = new Map(db.salesOrders.map((s) => [s.id, s]))
  const cust = new Map(db.customers.map((c) => [c.id, c.name]))
  const q = norm(f.q)
  return scopeByBranch(user, db.suratJalan)
    .filter((s) => {
      const o = so.get(s.soId)
      if (f.branchId && s.branchId !== f.branchId) return false
      if (f.customerId && o?.customerId !== f.customerId) return false
      if (f.status) {
        if (f.status.startsWith('var:')) {
          if (s.varianceStatus !== f.status.slice(4)) return false
        } else if (s.status !== f.status) return false
      }
      if (!inDateRange(s.createdAt, f.from, f.to)) return false
      if (!q) return true
      return [s.number, s.trackingCode, o?.number ?? '', cust.get(o?.customerId ?? '') ?? '', s.vehiclePlate, s.driverName].some(
        (v) => norm(v).includes(q),
      )
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export interface Task {
  key: string
  kind: 'SO' | 'SJ'
  id: string
  number: string
  label: string
  at: string
}

/** Items waiting on the signed-in user's role, oldest first. */
export function myTasks(db: DemoDB, user: User | null): Task[] {
  if (!user) return []
  const tasks: Task[] = []
  if (can(user, 'so.approve'))
    for (const s of scopeByBranch(user, db.salesOrders))
      if (s.status === 'submitted')
        tasks.push({ key: s.id, kind: 'SO', id: s.id, number: s.number, label: 'Setujui / tolak SO', at: s.submittedAt ?? s.updatedAt })
  if (can(user, 'so.create'))
    for (const s of scopeByBranch(user, db.salesOrders))
      if (s.status === 'rejected' || s.status === 'draft')
        tasks.push({
          key: s.id,
          kind: 'SO',
          id: s.id,
          number: s.number,
          label: s.status === 'rejected' ? 'Perbaiki SO yang ditolak' : 'Lengkapi & ajukan draf',
          at: s.updatedAt,
        })
  for (const sj of scopeByBranch(user, db.suratJalan)) {
    const step = sjNextStep(sj)
    if (!step) continue
    const mine =
      (step.role === 'supervisor' && can(user, 'variance.review')) ||
      (step.role === 'terminal' && can(user, 'sj.execute')) ||
      (step.role === 'accounting' && can(user, 'sj.accounting'))
    if (mine) tasks.push({ key: sj.id, kind: 'SJ', id: sj.id, number: sj.number, label: step.label, at: sj.updatedAt })
  }
  return tasks.sort((a, b) => a.at.localeCompare(b.at))
}
