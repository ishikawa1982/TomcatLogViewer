import { useMemo } from 'react'
import { useStore } from './store'
import {
  getAppEntries,
  getPeriodRange,
  filterAppEntries,
  countByLevel,
  chooseBucketSize,
  bucketize,
  type TimeBucket,
} from './analysis/stats'
import { rankErrors, type ErrorGroup } from './analysis/errorRanking'
import {
  getAccessEntries,
  filterByRange,
  summarizeAccess,
  accessBuckets,
  rankSlowUris,
  type AccessSummary,
  type AccessBucket,
  type SlowUri,
} from './analysis/accessStats'
import type { LogEntry, LogLevel, ParsedFile } from './types'

export interface DashboardData {
  hasAppLog: boolean
  hasAccessLog: boolean
  /** フィルター適用後のアプリログ */
  filteredEntries: LogEntry[]
  levelCounts: Record<LogLevel, number>
  errorTrend: { buckets: TimeBucket[]; bucketMs: number }
  errorRanking: ErrorGroup[]
  accessSummary: AccessSummary
  accessTrend: AccessBucket[]
  slowUris: SlowUri[]
  /** アクセスログに応答時間フィールドがあるか(≒ %D/%T 設定済みか) */
  accessHasResponseTime: boolean
  appFiles: ParsedFile[]
}

export function useDashboardData(): DashboardData {
  const files = useStore((s) => s.files)
  const fileFilter = useStore((s) => s.fileFilter)
  const period = useStore((s) => s.period)
  const levelFilter = useStore((s) => s.levelFilter)
  const keyword = useStore((s) => s.keyword)

  return useMemo(() => {
    const appEntries = getAppEntries(files, fileFilter)
    const range = getPeriodRange(appEntries, period)
    const filteredEntries = filterAppEntries(appEntries, {
      range,
      level: levelFilter,
      keyword,
    })

    // エラー推移: フィルター後の ERROR をバケット集計(範囲は期間 or データ範囲)
    let errorTrend: DashboardData['errorTrend'] = { buckets: [], bucketMs: 60_000 }
    const trendRange =
      range ??
      (filteredEntries.length > 0
        ? {
            start: filteredEntries[0].timestamp,
            end: filteredEntries[filteredEntries.length - 1].timestamp,
          }
        : null)
    if (trendRange && trendRange.end > trendRange.start) {
      const bucketMs = chooseBucketSize(trendRange.start, trendRange.end)
      const errorTs = filteredEntries
        .filter((e) => e.level === 'ERROR')
        .map((e) => e.timestamp)
      errorTrend = { buckets: bucketize(errorTs, trendRange, bucketMs), bucketMs }
    }

    // アクセスログは全アクセスファイルを対象に期間だけ適用
    const accessAll = getAccessEntries(files)
    const accessRange = getPeriodRange(accessAll, period)
    const access = filterByRange(accessAll, accessRange)

    return {
      hasAppLog: files.some((f) => f.kind === 'app'),
      hasAccessLog: files.some((f) => f.kind === 'access'),
      filteredEntries,
      levelCounts: countByLevel(filteredEntries),
      errorTrend,
      errorRanking: rankErrors(filteredEntries),
      accessSummary: summarizeAccess(access),
      accessTrend: accessBuckets(access),
      slowUris: rankSlowUris(access),
      accessHasResponseTime: access.some((e) => e.responseTimeMs !== undefined),
      appFiles: files.filter((f) => f.kind === 'app'),
    }
  }, [files, fileFilter, period, levelFilter, keyword])
}
