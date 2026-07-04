import type { AccessLogEntry, ParsedFile } from '../types'
import { bucketize, chooseBucketSize } from './stats'

/** 全アクセスログファイルのエントリをマージして返す */
export function getAccessEntries(files: ParsedFile[]): AccessLogEntry[] {
  const accessFiles = files.filter((f) => f.kind === 'access')
  if (accessFiles.length === 0) return []
  if (accessFiles.length === 1) return accessFiles[0].accessEntries
  return accessFiles
    .flatMap((f) => f.accessEntries)
    .sort((a, b) => a.timestamp - b.timestamp)
}

export function filterByRange<T extends { timestamp: number }>(
  entries: T[],
  range: { start: number; end: number } | null,
): T[] {
  if (!range) return entries
  return entries.filter((e) => e.timestamp >= range.start && e.timestamp <= range.end)
}

export interface AccessSummary {
  requestCount: number
  /** 応答時間がログに無い場合は null */
  avgResponseMs: number | null
  /** 4xx / 5xx の割合(0..1) */
  errorRate: number
  errorCount: number
}

export function summarizeAccess(entries: AccessLogEntry[]): AccessSummary {
  let sumMs = 0
  let msCount = 0
  let errors = 0
  for (const e of entries) {
    if (e.responseTimeMs !== undefined) {
      sumMs += e.responseTimeMs
      msCount++
    }
    if (e.status >= 400) errors++
  }
  return {
    requestCount: entries.length,
    avgResponseMs: msCount > 0 ? sumMs / msCount : null,
    errorRate: entries.length > 0 ? errors / entries.length : 0,
    errorCount: errors,
  }
}

export interface AccessBucket {
  time: number
  requests: number
  errors: number
}

/** 時間帯別のリクエスト数・エラー数 */
export function accessBuckets(entries: AccessLogEntry[]): AccessBucket[] {
  if (entries.length === 0) return []
  let start = Infinity
  let end = -Infinity
  for (const e of entries) {
    if (e.timestamp < start) start = e.timestamp
    if (e.timestamp > end) end = e.timestamp
  }
  const bucketMs = chooseBucketSize(start, end)
  const range = { start, end }
  const all = bucketize(entries.map((e) => e.timestamp), range, bucketMs)
  const errs = bucketize(
    entries.filter((e) => e.status >= 400).map((e) => e.timestamp),
    range,
    bucketMs,
  )
  return all.map((b, i) => ({
    time: b.time,
    requests: b.count,
    errors: errs[i]?.count ?? 0,
  }))
}

export interface SlowUri {
  uri: string
  avgMs: number
  maxMs: number
  count: number
}

/** URI 別(クエリ文字列除去)の応答時間集計。平均の降順 */
export function rankSlowUris(entries: AccessLogEntry[], limit = 5): SlowUri[] {
  const groups = new Map<string, { sum: number; max: number; count: number }>()
  for (const e of entries) {
    if (e.responseTimeMs === undefined) continue
    const uri = e.uri.split('?')[0]
    const g = groups.get(uri)
    if (g) {
      g.sum += e.responseTimeMs
      g.count++
      if (e.responseTimeMs > g.max) g.max = e.responseTimeMs
    } else {
      groups.set(uri, { sum: e.responseTimeMs, max: e.responseTimeMs, count: 1 })
    }
  }
  return [...groups.entries()]
    .map(([uri, g]) => ({ uri, avgMs: g.sum / g.count, maxMs: g.max, count: g.count }))
    .sort((a, b) => b.avgMs - a.avgMs)
    .slice(0, limit)
}
