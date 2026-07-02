import { useMemo } from 'react'
import { useStore } from '../store'
import type { LogEntry } from '../types'
import { fmtDateTime, fmtInt } from '../format'
import { LevelBadge } from './LevelBadge'

interface Props {
  entries: LogEntry[]
  /** 一覧特化画面で詳細未表示のとき全幅にする */
  full?: boolean
}

export function LogTable({ entries, full = false }: Props) {
  const page = useStore((s) => s.page)
  const pageSize = useStore((s) => s.pageSize)
  const setPage = useStore((s) => s.setPage)
  const setPageSize = useStore((s) => s.setPageSize)
  const selectedEntry = useStore((s) => s.selectedEntry)
  const selectEntry = useStore((s) => s.selectEntry)

  // 新しい順に表示
  const sorted = useMemo(() => [...entries].reverse(), [entries])
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const clampedPage = Math.min(page, totalPages)
  const rows = sorted.slice((clampedPage - 1) * pageSize, clampedPage * pageSize)

  return (
    <div className={`card ${full ? 'dash--table-full' : 'dash--table'}`}>
      <h2 className="card__title">ログ一覧({fmtInt(entries.length)} 件)</h2>
      <div className="table-scroll">
        <table className="log-table">
          <thead>
            <tr>
              <th>時刻</th>
              <th>レベル</th>
              <th>スレッド名</th>
              <th>クラス / ログ名</th>
              <th>メッセージ</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>
                  条件に一致するログがありません
                </td>
              </tr>
            ) : (
              rows.map((e) => (
                <tr
                  key={e.id}
                  className={selectedEntry === e ? 'selected' : ''}
                  onClick={() => selectEntry(e)}
                >
                  <td className="nowrap">{fmtDateTime(e.timestamp)}</td>
                  <td className="nowrap"><LevelBadge level={e.level} /></td>
                  <td className="nowrap">{e.thread}</td>
                  <td>{e.logger}</td>
                  <td className="msg" title={e.message}>{e.message}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="pagination">
        <button
          className="pagination__btn"
          disabled={clampedPage <= 1}
          onClick={() => setPage(clampedPage - 1)}
          aria-label="前のページ"
        >
          ‹
        </button>
        <span>
          {fmtInt(clampedPage)} / {fmtInt(totalPages)} ページ
        </span>
        <button
          className="pagination__btn"
          disabled={clampedPage >= totalPages}
          onClick={() => setPage(clampedPage + 1)}
          aria-label="次のページ"
        >
          ›
        </button>
        <select
          value={pageSize}
          onChange={(e) => setPageSize(Number(e.target.value) as 10 | 50 | 100)}
          aria-label="1ページの表示件数"
        >
          <option value={10}>10 件/ページ</option>
          <option value={50}>50 件/ページ</option>
          <option value={100}>100 件/ページ</option>
        </select>
      </div>
    </div>
  )
}
