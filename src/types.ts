/** 正規化後のログレベル */
export type LogLevel = 'ERROR' | 'WARN' | 'INFO' | 'DEBUG' | 'TRACE'

export const LOG_LEVELS: LogLevel[] = ['ERROR', 'WARN', 'INFO', 'DEBUG', 'TRACE']

/** アプリログ(catalina.out 等)の 1 エントリ */
export interface LogEntry {
  /** ファイル内での通し番号 */
  id: number
  /** エポックミリ秒 */
  timestamp: number
  level: LogLevel
  thread: string
  /** クラス名 / ロガー名 */
  logger: string
  message: string
  /** スタックトレース等の継続行(存在する場合) */
  detail?: string
}

/** アクセスログの 1 エントリ */
export interface AccessLogEntry {
  id: number
  timestamp: number
  remoteHost: string
  user: string
  method: string
  uri: string
  protocol: string
  status: number
  /** 送信バイト数('-' は 0) */
  bytes: number
  referer?: string
  userAgent?: string
  /** 応答時間(ミリ秒)。ログに含まれない場合は undefined */
  responseTimeMs?: number
}

export type LogFileKind = 'app' | 'access'

/** アップロード・パース済みのファイル */
export interface ParsedFile {
  id: string
  name: string
  size: number
  kind: LogFileKind
  /** 判定に使ったフォーマット名(表示用) */
  formatName: string
  entries: LogEntry[]
  accessEntries: AccessLogEntry[]
  totalLines: number
  unparsedLines: number
  /** データの時刻範囲(エポックミリ秒) */
  timeRange: { start: number; end: number } | null
  /** catalina.out の起動ログから拾えた場合のみ */
  tomcatVersion?: string
}

/** Worker → メイン のメッセージ */
export type WorkerResponse =
  | { type: 'progress'; fileId: string; bytesRead: number; totalBytes: number }
  | { type: 'done'; fileId: string; file: ParsedFile }
  | { type: 'error'; fileId: string; message: string }

/** メイン → Worker のメッセージ */
export interface WorkerRequest {
  fileId: string
  file: File
}
