import type { Role, SalesOrder, SuratJalan, User } from './types'

export type Permission =
  | 'so.view'
  | 'so.create'
  | 'so.approve'
  | 'so.cancel'
  | 'so.close'
  | 'sj.view'
  | 'sj.create'
  | 'sj.cancel'
  | 'sj.execute'
  | 'variance.review'
  | 'sj.accounting'
  | 'reports.view'
  | 'admin.manage'

const MATRIX: Record<Role, Permission[]> = {
  marketing: ['so.view', 'so.create', 'so.cancel', 'so.close', 'sj.view', 'sj.create', 'sj.cancel', 'reports.view'],
  terminal: ['so.view', 'sj.view', 'sj.execute'],
  accounting: ['so.view', 'sj.view', 'sj.accounting', 'reports.view'],
  supervisor: [
    'so.view',
    'so.approve',
    'so.cancel',
    'so.close',
    'sj.view',
    'sj.cancel',
    'variance.review',
    'reports.view',
  ],
  admin: [
    'so.view',
    'so.create',
    'so.approve',
    'so.cancel',
    'so.close',
    'sj.view',
    'sj.create',
    'sj.cancel',
    'sj.execute',
    'variance.review',
    'sj.accounting',
    'reports.view',
    'admin.manage',
  ],
}

export const can = (user: User | null | undefined, p: Permission) =>
  !!user && user.active && MATRIX[user.role].includes(p)

/** Empty branchIds means access to all branches. */
export const hasBranch = (user: User | null | undefined, branchId: string) =>
  !!user && (user.branchIds.length === 0 || user.branchIds.includes(branchId))

export const scopeByBranch = <T extends { branchId: string }>(user: User | null, rows: T[]) =>
  rows.filter((r) => hasBranch(user, r.branchId))

export function canEditSO(user: User | null, so: SalesOrder) {
  return can(user, 'so.create') && hasBranch(user, so.branchId) && (so.status === 'draft' || so.status === 'rejected')
}

export function canActOnSJ(user: User | null, sj: SuratJalan, p: Permission) {
  return can(user, p) && hasBranch(user, sj.branchId)
}

export const permissionsFor = (role: Role) => MATRIX[role]
