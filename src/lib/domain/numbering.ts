import type { NumberingConfig } from './types'

export type DocType = 'SO' | 'SJ'

export function formatDocNumber(pattern: string, branchCode: string, date: Date, seq: number, padding: number) {
  const yyyy = String(date.getUTCFullYear())
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0')
  return pattern
    .replaceAll('{BR}', branchCode)
    .replaceAll('{YYYY}', yyyy)
    .replaceAll('{YY}', yyyy.slice(2))
    .replaceAll('{MM}', mm)
    .replaceAll('{SEQ}', String(seq).padStart(padding, '0'))
}

/** Returns the next number and the updated counters (sequence resets per branch per year). */
export function nextDocNumber(config: NumberingConfig, type: DocType, branchCode: string, isoDate: string) {
  const date = new Date(isoDate)
  const key = `${type}|${branchCode}|${date.getUTCFullYear()}`
  const seq = (config.counters[key] ?? 0) + 1
  const pattern = type === 'SO' ? config.soPattern : config.sjPattern
  return {
    number: formatDocNumber(pattern, branchCode, date, seq, config.seqPadding),
    counters: { ...config.counters, [key]: seq },
  }
}

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
export function makeTrackingCode() {
  const bytes = new Uint8Array(8)
  globalThis.crypto.getRandomValues(bytes)
  return 'BBT-' + Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')
}

export function makeId(prefix: string) {
  return `${prefix}_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`
}
