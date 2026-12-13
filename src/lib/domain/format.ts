import type { Role, SJStatus, SOStatus, VarianceStatus } from './types'

const numberFmt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const dateFmt = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
})
const dateTimeFmt = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
})

export const formatNumber = (n: number | undefined | null) =>
  n == null || Number.isNaN(n) ? '—' : numberFmt.format(n)

export const formatLiters = (n: number | undefined | null) =>
  n == null ? '—' : `${numberFmt.format(n)} L`

/** Accepts YYYY-MM-DD or ISO strings. */
export function formatDate(value?: string) {
  if (!value) return '—'
  const d = value.length === 10 ? new Date(`${value}T00:00:00+07:00`) : new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : dateFmt.format(d)
}

export function formatDateTime(value?: string) {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : `${dateTimeFmt.format(d)} WIB`
}

/** Parses Indonesian-style numbers: "12.500,5" or plain "12500.5". */
export function parseNumberInput(raw: string): number {
  const s = raw.trim().replace(/\s|L$/gi, '')
  if (!s) return NaN
  if (s.includes(',')) return Number(s.replace(/\./g, '').replace(',', '.'))
  // "12.500" with groups of 3 → thousands separator
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''))
  return Number(s)
}

export const ROLE_LABEL: Record<Role, string> = {
  marketing: 'Marketing',
  terminal: 'Terminal / Gudang',
  accounting: 'Akuntansi',
  supervisor: 'Supervisor',
  admin: 'Admin',
}

export const SO_STATUS_LABEL: Record<SOStatus, string> = {
  draft: 'Draf',
  submitted: 'Menunggu Persetujuan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  closed: 'Selesai',
  cancelled: 'Dibatalkan',
}

export const SJ_STATUS_LABEL: Record<SJStatus, string> = {
  issued: 'Diterbitkan',
  acknowledged: 'Diterima Terminal',
  loaded: 'Selesai Muat',
  returned: 'Dokumen Kembali',
  verified: 'Terverifikasi',
  closed: 'Ditutup',
  cancelled: 'Dibatalkan',
}

export const VARIANCE_LABEL: Record<VarianceStatus, string> = {
  none: 'Tidak ada selisih',
  pending: 'Selisih — menunggu review',
  approved: 'Selisih disetujui',
  rejected: 'Selisih ditolak',
}

export const todayISODate = (now = new Date()) =>
  new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10)
