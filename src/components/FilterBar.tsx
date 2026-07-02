import { useState } from 'react'
import { useStore, type PeriodFilter } from '../store'
import { LOG_LEVELS, type LogLevel } from '../types'
import type { ParsedFile } from '../types'

const PERIODS: { value: PeriodFilter; label: string }[] = [
  { value: 'all', label: '全期間' },
  { value: 1, label: '直近 1 時間' },
  { value: 3, label: '直近 3 時間' },
  { value: 6, label: '直近 6 時間' },
  { value: 12, label: '直近 12 時間' },
  { value: 24, label: '直近 24 時間' },
]

export function FilterBar({ appFiles }: { appFiles: ParsedFile[] }) {
  const fileFilter = useStore((s) => s.fileFilter)
  const period = useStore((s) => s.period)
  const levelFilter = useStore((s) => s.levelFilter)
  const keyword = useStore((s) => s.keyword)
  const setFileFilter = useStore((s) => s.setFileFilter)
  const setPeriod = useStore((s) => s.setPeriod)
  const setLevelFilter = useStore((s) => s.setLevelFilter)
  const setKeyword = useStore((s) => s.setKeyword)
  const clearFilters = useStore((s) => s.clearFilters)

  const [kwInput, setKwInput] = useState(keyword)

  const apply = () => setKeyword(kwInput)
  const clear = () => {
    setKwInput('')
    clearFilters()
  }

  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <h2 className="card__title">ログ検索フィルター</h2>
      <div className="filter-bar">
        <div className="filter-bar__field">
          <label className="filter-bar__label" htmlFor="f-file">ログファイル</label>
          <select
            id="f-file"
            value={fileFilter}
            onChange={(e) => setFileFilter(e.target.value)}
          >
            <option value="all">すべてのアプリログ</option>
            {appFiles.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>
        <div className="filter-bar__field">
          <label className="filter-bar__label" htmlFor="f-period">期間</label>
          <select
            id="f-period"
            value={String(period)}
            onChange={(e) =>
              setPeriod(e.target.value === 'all' ? 'all' : (Number(e.target.value) as PeriodFilter))
            }
          >
            {PERIODS.map((p) => (
              <option key={String(p.value)} value={String(p.value)}>{p.label}</option>
            ))}
          </select>
        </div>
        <div className="filter-bar__field">
          <label className="filter-bar__label" htmlFor="f-level">レベル</label>
          <select
            id="f-level"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as LogLevel | 'all')}
          >
            <option value="all">すべて</option>
            {LOG_LEVELS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>
        <div className="filter-bar__field" style={{ flex: 1, minWidth: 220 }}>
          <label className="filter-bar__label" htmlFor="f-keyword">キーワード</label>
          <input
            id="f-keyword"
            type="text"
            placeholder="例) Exception, ERROR, UserService"
            value={kwInput}
            onChange={(e) => setKwInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && apply()}
            style={{ width: '100%' }}
          />
        </div>
        <button className="btn btn--primary" onClick={apply}>検索</button>
        <button className="btn" onClick={clear}>クリア</button>
      </div>
    </div>
  )
}
