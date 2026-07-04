import { APP_LOG_FORMATS, type AppLogFormat } from './appLogParser'
import { ACCESS_LOG_REGEX } from './accessLogParser'
import type { LogFileKind } from '../types'

export interface DetectedFormat {
  kind: LogFileKind
  formatName: string
  appFormat?: AppLogFormat
}

/** 判定に使うサンプル行数 */
export const DETECT_SAMPLE_LINES = 200

/**
 * 先頭のサンプル行からログ種別(アプリ/アクセス)とフォーマットを自動判定する。
 * 各フォーマットのマッチ行数を数え、最多のものを採用。どれにも当たらなければ null。
 */
export function detectFormat(sampleLines: string[]): DetectedFormat | null {
  const lines = sampleLines.filter((l) => l.trim() !== '')
  if (lines.length === 0) return null

  let accessMatches = 0
  const appMatches = new Map<AppLogFormat, number>()

  for (const line of lines) {
    if (ACCESS_LOG_REGEX.test(line)) accessMatches++
    for (const fmt of APP_LOG_FORMATS) {
      if (fmt.regex.test(line)) {
        appMatches.set(fmt, (appMatches.get(fmt) ?? 0) + 1)
      }
    }
  }

  let bestApp: AppLogFormat | null = null
  let bestAppCount = 0
  // APP_LOG_FORMATS の順序が優先度(同数なら先に定義した具体的な形式を採用)
  for (const fmt of APP_LOG_FORMATS) {
    const count = appMatches.get(fmt) ?? 0
    if (count > bestAppCount) {
      bestApp = fmt
      bestAppCount = count
    }
  }

  if (accessMatches === 0 && bestAppCount === 0) return null

  if (accessMatches >= bestAppCount) {
    return { kind: 'access', formatName: 'アクセスログ (common/combined)' }
  }
  return { kind: 'app', formatName: bestApp!.name, appFormat: bestApp! }
}
