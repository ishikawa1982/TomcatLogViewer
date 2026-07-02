import type { LogEntry } from '../types'

export interface ErrorGroup {
  /** グルーピングキー(例外クラス名 or メッセージ先頭) */
  key: string
  count: number
  firstSeen: number
  lastSeen: number
  /** 代表エントリ(詳細表示用) */
  sample: LogEntry
}

const EXCEPTION_RE = /\b([a-zA-Z_$][\w$]*(?:\.[a-zA-Z_$][\w$]*)+(?:Exception|Error|Throwable))\b/

/** エラーエントリのグルーピングキーを決める(例外 FQCN を優先) */
export function errorGroupKey(e: LogEntry): string {
  const fromDetail = e.detail?.match(EXCEPTION_RE)
  if (fromDetail) return fromDetail[1]
  const fromMessage = e.message.match(EXCEPTION_RE)
  if (fromMessage) return fromMessage[1]
  const msg = e.message.trim()
  return msg.length > 80 ? msg.slice(0, 80) + '…' : msg || '(メッセージなし)'
}

/** ERROR エントリを内容でグルーピングし件数降順で返す */
export function rankErrors(entries: LogEntry[], limit = 5): ErrorGroup[] {
  const groups = new Map<string, ErrorGroup>()
  for (const e of entries) {
    if (e.level !== 'ERROR') continue
    const key = errorGroupKey(e)
    const g = groups.get(key)
    if (g) {
      g.count++
      if (e.timestamp < g.firstSeen) g.firstSeen = e.timestamp
      if (e.timestamp > g.lastSeen) g.lastSeen = e.timestamp
    } else {
      groups.set(key, {
        key,
        count: 1,
        firstSeen: e.timestamp,
        lastSeen: e.timestamp,
        sample: e,
      })
    }
  }
  return [...groups.values()].sort((a, b) => b.count - a.count).slice(0, limit)
}
