/** Builds and downloads a CSV (semicolon-separated for Indonesian Excel locale, UTF-8 BOM). */
export function toCSV(rows: (string | number | undefined | null)[][]) {
  const esc = (v: string | number | undefined | null) => {
    const s = v == null ? '' : String(v)
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return rows.map((r) => r.map(esc).join(';')).join('\r\n')
}

export function downloadCSV(filename: string, rows: (string | number | undefined | null)[][]) {
  const blob = new Blob(['﻿' + toCSV(rows)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/** Decimal comma for spreadsheet-friendly numbers in id-ID locale. */
export const csvNum = (n: number | undefined | null) => (n == null ? '' : String(n).replace('.', ','))
