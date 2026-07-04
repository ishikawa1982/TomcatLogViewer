import type { LogEntry, LogLevel, ParsedFile } from '../types'
import type { PeriodFilter } from '../store'

/** フィルター対象のアプリログエントリを取得(複数ファイルはタイムスタンプでマージ) */
export function getAppEntries(
  files: ParsedFile[],
  fileFilter: string | 'all',
): LogEntry[] {
  const appFiles = files.filter(
    (f) => f.kind === 'app' && (fileFilter === 'all' || f.id === fileFilter),
  )
  if (appFiles.length === 0) return []
  if (appFiles.length === 1) return appFiles[0].entries
  return appFiles
    .flatMap((f) => f.entries)
    .sort((a, b) => a.timestamp - b.timestamp)
}

/**
 * 期間フィルターの時刻範囲。アップロードされた過去ログを扱うため、
 * 「直近 N 時間」は現在時刻ではなくデータの最終時刻から遡る。
 */
export function getPeriodRange(
  entries: { timestamp: number }[],
  period: PeriodFilter,
): { start: number; end: number } | null {
  if (period === 'all' || entries.length === 0) return null
  let end = -Infinity
  for (const e of entries) if (e.timestamp > end) end = e.timestamp
  return { start: end - period * 3_600_000, end }
}

export interface AppFilter {
  range: { start: number; end: number } | null
  level: LogLevel | 'all'
  keyword: string
}

export function filterAppEntries(entries: LogEntry[], f: AppFilter): LogEntry[] {
  const kw = f.keyword.trim().toLowerCase()
  return entries.filter((e) => {
    if (f.range && (e.timestamp < f.range.start || e.timestamp > f.range.end)) return false
    if (f.level !== 'all' && e.level !== f.level) return false
    if (kw !== '') {
      const hit =
        e.message.toLowerCase().includes(kw) ||
        e.logger.toLowerCase().includes(kw) ||
        e.thread.toLowerCase().includes(kw) ||
        (e.detail?.toLowerCase().includes(kw) ?? false)
      if (!hit) return false
    }
    return true
  })
}

export function countByLevel(entries: LogEntry[]): Record<LogLevel, number> {
  const counts: Record<LogLevel, number> = {
    ERROR: 0, WARN: 0, INFO: 0, DEBUG: 0, TRACE: 0,
  }
  for (const e of entries) counts[e.level]++
  return counts
}

/** データ範囲からおよそ 20〜60 個になるバケット幅(ミリ秒)を選ぶ */
export function chooseBucketSize(start: number, end: number): number {
  const span = Math.max(end - start, 1)
  const candidates = [
    60_000, 5 * 60_000, 10 * 60_000, 30 * 60_000,
    3_600_000, 3 * 3_600_000, 6 * 3_600_000, 24 * 3_600_000,
  ]
  for (const c of candidates) {
    if (span / c <= 60) return c
  }
  return candidates[candidates.length - 1]
}

export interface TimeBucket {
  /** バケット開始時刻(エポックミリ秒) */
  time: number
  count: number
}

/** タイムスタンプ列を時間バケットに集計(空バケットは 0 で埋める) */
export function bucketize(
  timestamps: number[],
  range: { start: number; end: number },
  bucketMs: number,
): TimeBucket[] {
  const base = Math.floor(range.start / bucketMs) * bucketMs
  const numBuckets = Math.floor((range.end - base) / bucketMs) + 1
  const counts = new Array<number>(numBuckets).fill(0)
  for (const ts of timestamps) {
    const i = Math.floor((ts - base) / bucketMs)
    if (i >= 0 && i < numBuckets) counts[i]++
  }
  return counts.map((count, i) => ({ time: base + i * bucketMs, count }))
}
