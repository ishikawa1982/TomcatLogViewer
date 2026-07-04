import type { LogEntry, LogLevel } from '../types'

const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
}

/** java.util.logging / log4j のレベル表記(日本語ロケール含む)を正規化する */
export function normalizeLevel(raw: string): LogLevel | null {
  switch (raw.toUpperCase()) {
    case 'SEVERE':
    case 'FATAL':
    case 'ERROR':
    case '重大':
    case '致命的':
      return 'ERROR'
    case 'WARNING':
    case 'WARN':
    case '警告':
      return 'WARN'
    case 'INFO':
    case 'CONFIG':
    case '情報':
    case '構成':
      return 'INFO'
    case 'FINE':
    case 'DEBUG':
    case '詳細':
      return 'DEBUG'
    case 'FINER':
    case 'FINEST':
    case 'TRACE':
    case 'より詳細':
    case '最も詳細':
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
  /** timeOnly の場合は「その日の経過ミリ秒」を返し、日付は AppLogParser 側で補完する */
  parseTimestamp: (ts: string) => number
  /** 時刻のみでタイムスタンプに日付が含まれない形式(procrun stdout 等) */
  timeOnly?: boolean
}

const ISO_TS = String.raw`\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:[.,]\d{1,3})?`
const JULI_TS = String.raw`\d{2}-[A-Za-z]{3}-\d{4} \d{2}:\d{2}:\d{2}(?:\.\d{1,3})?`
const TIME_TS = String.raw`\d{2}:\d{2}:\d{2}(?:[.,]\d{1,3})?`
// 日本語はJULI(重大/警告/情報/構成/詳細/より詳細/最も詳細)と log4j(致命的)のロケール表記。
// 「最も詳細/より詳細」は「詳細」より先に置く(前方一致で短い方が勝たないように)
const LEVEL = String.raw`SEVERE|WARNING|CONFIG|FINEST|FINER|FINE|FATAL|ERROR|WARN|INFO|DEBUG|TRACE|最も詳細|より詳細|重大|警告|情報|構成|詳細|致命的`

/** `11:59:45` / `11:59:45.123` をその日の経過ミリ秒に変換 */
function parseTimeOfDay(ts: string): number {
  const m = ts.match(/^(\d{2}):(\d{2}):(\d{2})(?:[.,](\d{1,3}))?/)
  if (!m) return NaN
  return (
    (+m[1] * 3600 + +m[2] * 60 + +m[3]) * 1000 +
    (m[4] ? +m[4].padEnd(3, '0') : 0)
  )
}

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
  {
    // 日付なし・時刻のみ(Windows サービスの procrun stdout 等):
    // 11:59:45  INFO com.example.Foo.bar(Foo.java:32) - メッセージ
    // 日付は procrun ヘッダー行・ファイル名から推定し、日またぎで繰り上げる
    name: 'time-only (LEVEL logger)',
    regex: new RegExp(
      String.raw`^(?<ts>${TIME_TS}) +(?<level>${LEVEL}) +(?<logger>\S+?) *(?:- (?<message>.*))?$`,
    ),
    parseTimestamp: parseTimeOfDay,
    timeOnly: true,
  },
]

/** procrun ヘッダー等の `2026-02-17 11:59:24 ...` 行から基準日(ローカル0時)を得る */
export function extractBaseDate(line: string): number | null {
  const m = line.match(/^(\d{4})-(\d{2})-(\d{2}) \d{2}:\d{2}:\d{2}\b/)
  if (!m) return null
  return new Date(+m[1], +m[2] - 1, +m[3]).getTime()
}

/** ファイル名の `20260217` 等の日付部分から基準日(ローカル0時)を得る */
export function baseDateFromFileName(fileName: string): number | null {
  const m = fileName.match(/(20\d{2})[-._]?(\d{2})[-._]?(\d{2})/)
  if (!m) return null
  const month = +m[2]
  const day = +m[3]
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return new Date(+m[1], month - 1, day).getTime()
}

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
  /** timeOnly 形式用: 基準日(ローカル0時)と直前エントリの時刻 */
  private baseDate: number | null = null
  private lastMsOfDay: number | null = null

  constructor(
    private format: AppLogFormat,
    private fileName = '',
  ) {}

  /** 時刻のみの値に基準日を補完し、日またぎ(1時間以上の逆行)で繰り上げる */
  private resolveTimeOnly(msOfDay: number): number {
    if (this.baseDate === null) {
      this.baseDate =
        baseDateFromFileName(this.fileName) ?? new Date().setHours(0, 0, 0, 0)
    }
    if (this.lastMsOfDay !== null && msOfDay < this.lastMsOfDay - 3_600_000) {
      this.baseDate += 86_400_000
    }
    this.lastMsOfDay = msOfDay
    return this.baseDate + msOfDay
  }

  pushLine(line: string): void {
    if (line.trim() === '') return
    const m = line.match(this.format.regex)
    if (m && m.groups) {
      this.flushCurrent()
      let ts = this.format.parseTimestamp(m.groups.ts)
      const level = normalizeLevel(m.groups.level)
      if (Number.isNaN(ts) || level === null) {
        this.unparsed++
        return
      }
      if (this.format.timeOnly) {
        ts = this.resolveTimeOnly(ts)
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
      // エントリ出現前の不一致行: procrun ヘッダー(`2026-02-17 11:59:24 Commons Daemon ...`)
      // があれば timeOnly 形式の基準日として使う(ファイル名より優先)
      if (this.format.timeOnly && this.baseDate === null) {
        this.baseDate = extractBaseDate(line)
      }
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
