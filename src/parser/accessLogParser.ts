import type { AccessLogEntry } from '../types'

const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
}

// common:   %h %l %u %t "%r" %s %b
// combined: common + "referer" "user-agent"
// 末尾に応答時間 %D(ミリ秒・整数)や %T(秒・小数)が付く形式にも対応
export const ACCESS_LOG_REGEX =
  /^(\S+) (\S+) (\S+) \[([^\]]+)\] "([^"]*)" (\d{3}) (\S+)(?: "([^"]*)" "([^"]*)")?(?: (\d+(?:\.\d+)?))?\s*$/

/** `15/May/2024:06:00:01 +0900` をエポックミリ秒に変換 */
export function parseAccessLogDate(ts: string): number {
  const m = ts.match(
    /^(\d{2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})$/,
  )
  if (!m || !(m[2] in MONTHS)) return NaN
  const utc = Date.UTC(+m[3], MONTHS[m[2]], +m[1], +m[4], +m[5], +m[6])
  const offsetMin = (+m[8] * 60 + +m[9]) * (m[7] === '+' ? 1 : -1)
  return utc - offsetMin * 60_000
}

export interface AccessLogParseResult {
  entries: AccessLogEntry[]
  unparsedLines: number
  /** 応答時間フィールドがログに含まれていたか */
  hasResponseTime: boolean
}

/** 行単位のインクリメンタルなアクセスログパーサー */
export class AccessLogParser {
  private entries: AccessLogEntry[] = []
  private unparsed = 0
  private hasResponseTime = false
  private nextId = 0

  pushLine(line: string): void {
    if (line.trim() === '') return
    const m = line.match(ACCESS_LOG_REGEX)
    if (!m) {
      this.unparsed++
      return
    }
    const timestamp = parseAccessLogDate(m[4])
    if (Number.isNaN(timestamp)) {
      this.unparsed++
      return
    }
    // %r = "GET /path HTTP/1.1"。壊れたリクエスト行はメソッドのみ '-' として扱う
    const reqParts = m[5].split(' ')
    const [method, uri, protocol] =
      reqParts.length >= 3 ? [reqParts[0], reqParts.slice(1, -1).join(' '), reqParts[reqParts.length - 1]]
      : reqParts.length === 2 ? [reqParts[0], reqParts[1], '']
      : ['-', m[5], '']

    let responseTimeMs: number | undefined
    if (m[10] !== undefined) {
      this.hasResponseTime = true
      // 小数付きは %T(秒)、整数は %D(ミリ秒)とみなす
      responseTimeMs = m[10].includes('.') ? parseFloat(m[10]) * 1000 : parseInt(m[10], 10)
    }

    this.entries.push({
      id: this.nextId++,
      timestamp,
      remoteHost: m[1],
      user: m[3] === '-' ? '' : m[3],
      method,
      uri,
      protocol,
      status: +m[6],
      bytes: m[7] === '-' ? 0 : parseInt(m[7], 10) || 0,
      referer: m[8] === undefined || m[8] === '-' ? undefined : m[8],
      userAgent: m[9] === undefined || m[9] === '-' ? undefined : m[9],
      responseTimeMs,
    })
  }

  finish(): AccessLogParseResult {
    return {
      entries: this.entries,
      unparsedLines: this.unparsed,
      hasResponseTime: this.hasResponseTime,
    }
  }
}
