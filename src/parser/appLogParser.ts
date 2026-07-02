import type { LogEntry, LogLevel } from '../types'

const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
}

/** java.util.logging / log4j のレベル表記を正規化する */
export function normalizeLevel(raw: string): LogLevel | null {
  switch (raw.toUpperCase()) {
    case 'SEVERE':
    case 'FATAL':
    case 'ERROR':
      return 'ERROR'
    case 'WARNING':
    case 'WARN':
      return 'WARN'
    case 'INFO':
    case 'CONFIG':
      return 'INFO'
    case 'FINE':
    case 'DEBUG':
      return 'DEBUG'
    case 'FINER':
    case 'FINEST':
    case 'TRACE':
      return 'TRACE'
    default:
      return null
  }
}

/** `2024-05-15 11:59:58.123` / `,123` / `T` 区切り(ローカル時刻として解釈) */
function parseIsoLike(ts: string): number {
  const m = ts.match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:[.,](\d{1,3}))?/,
  )
  if (!m) return NaN
  return new Date(
    +m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], m[7] ? +m[7].padEnd(3, '0') : 0,
  ).getTime()
}

/** JULI 形式 `15-May-2024 11:59:58.123` */
function parseJuliDate(ts: string): number {
  const m = ts.match(
    /^(\d{2})-([A-Za-z]{3})-(\d{4}) (\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?/,
  )
  if (!m || !(m[2] in MONTHS)) return NaN
  return new Date(
    +m[3], MONTHS[m[2]], +m[1], +m[4], +m[5], +m[6], m[7] ? +m[7].padEnd(3, '0') : 0,
  ).getTime()
}

export interface AppLogFormat {
  name: string
  /** エントリ先頭行にマッチする正規表現。ts/level/thread/logger/message の named group を持つ */
  regex: RegExp
  parseTimestamp: (ts: string) => number
}

const ISO_TS = String.raw`\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:[.,]\d{1,3})?`
const JULI_TS = String.raw`\d{2}-[A-Za-z]{3}-\d{4} \d{2}:\d{2}:\d{2}(?:\.\d{1,3})?`
const LEVEL = String.raw`SEVERE|WARNING|CONFIG|FINEST|FINER|FINE|FATAL|ERROR|WARN|INFO|DEBUG|TRACE`

/** 対応フォーマット。detect で全行サンプルに対しマッチ数を比較して選ぶ */
export const APP_LOG_FORMATS: AppLogFormat[] = [
  {
    // Tomcat JULI (conf/logging.properties 既定):
    // 15-May-2024 11:59:58.123 SEVERE [http-nio-8080-exec-1] com.example.Foo.bar メッセージ
    name: 'Tomcat (JULI)',
    regex: new RegExp(
      String.raw`^(?<ts>${JULI_TS}) +(?<level>${LEVEL}) +\[(?<thread>[^\]]*)\] +(?<logger>\S+) +(?<message>.*)$`,
    ),
    parseTimestamp: parseJuliDate,
  },
  {
    // logback でよくある: 2024-05-15 11:59:58.123 [thread] ERROR com.example.Foo - メッセージ
    name: 'logback ([thread] LEVEL logger)',
    regex: new RegExp(
      String.raw`^(?<ts>${ISO_TS}) +\[(?<thread>[^\]]*)\] +(?<level>${LEVEL}) +(?<logger>\S+?) *(?:- (?<message>.*))?$`,
    ),
    parseTimestamp: parseIsoLike,
  },
  {
    // log4j / logback でよくある: 2024-05-15 11:59:58,123 ERROR [thread] com.example.Foo - メッセージ
    name: 'log4j (LEVEL [thread] logger)',
    regex: new RegExp(
      String.raw`^(?<ts>${ISO_TS}) +(?<level>${LEVEL}) +\[(?<thread>[^\]]*)\] +(?<logger>\S+?) *(?:- (?<message>.*))?$`,
    ),
    parseTimestamp: parseIsoLike,
  },
  {
    // スレッドなし: 2024-05-15 11:59:58.123 ERROR com.example.Foo - メッセージ
    name: 'simple (LEVEL logger)',
    regex: new RegExp(
      String.raw`^(?<ts>${ISO_TS}) +(?<level>${LEVEL}) +(?<logger>\S+?) *(?:- (?<message>.*))?$`,
    ),
    parseTimestamp: parseIsoLike,
  },
]

/** 起動ログから Tomcat バージョンを拾う */
export function extractTomcatVersion(line: string): string | undefined {
  const m = line.match(/Apache Tomcat\/([\d.]+[^\s\]]*)/)
  return m ? m[1] : undefined
}

export interface AppLogParseResult {
  entries: LogEntry[]
  unparsedLines: number
  tomcatVersion?: string
}

/**
 * 行単位のインクリメンタルなアプリログパーサー。
 * エントリ先頭行にマッチしない行は直前エントリの detail(スタックトレース等)として結合する。
 */
export class AppLogParser {
  private entries: LogEntry[] = []
  private unparsed = 0
  private tomcatVersion: string | undefined
  private current: LogEntry | null = null
  private detailLines: string[] = []
  private nextId = 0

  constructor(private format: AppLogFormat) {}

  pushLine(line: string): void {
    if (line.trim() === '') return
    const m = line.match(this.format.regex)
    if (m && m.groups) {
      this.flushCurrent()
      const ts = this.format.parseTimestamp(m.groups.ts)
      const level = normalizeLevel(m.groups.level)
      if (Number.isNaN(ts) || level === null) {
        this.unparsed++
        return
      }
      this.current = {
        id: this.nextId++,
        timestamp: ts,
        level,
        thread: m.groups.thread ?? '',
        logger: m.groups.logger ?? '',
        message: m.groups.message ?? '',
      }
      if (!this.tomcatVersion) {
        this.tomcatVersion = extractTomcatVersion(line)
      }
    } else if (this.current) {
      // スタックトレース・複数行メッセージの継続行
      this.detailLines.push(line)
      if (!this.tomcatVersion) {
        this.tomcatVersion = extractTomcatVersion(line)
      }
    } else {
      this.unparsed++
    }
  }

  private flushCurrent(): void {
    if (this.current) {
      if (this.detailLines.length > 0) {
        this.current.detail = this.detailLines.join('\n')
        this.detailLines = []
      }
      this.entries.push(this.current)
      this.current = null
    }
  }

  finish(): AppLogParseResult {
    this.flushCurrent()
    return {
      entries: this.entries,
      unparsedLines: this.unparsed,
      tomcatVersion: this.tomcatVersion,
    }
  }
}
