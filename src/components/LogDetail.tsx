import { useStore } from '../store'
import { fmtDateTime } from '../format'
import { LevelBadge } from './LevelBadge'

export function LogDetail() {
  const entry = useStore((s) => s.selectedEntry)
  const selectEntry = useStore((s) => s.selectEntry)

  return (
    <div className="card dash--detail">
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <h2 className="card__title" style={{ flex: 1 }}>ログ詳細</h2>
        {entry && (
          <button
            className="file-item__remove"
            style={{ color: 'var(--text-muted)', fontSize: 16 }}
            onClick={() => selectEntry(null)}
            aria-label="詳細を閉じる"
          >
            ×
          </button>
        )}
      </div>
      {!entry ? (
        <div className="detail__placeholder">
          ログ一覧の行をクリックすると詳細を表示します
        </div>
      ) : (
        <>
          <div className="detail__rows">
            <span className="detail__label">時刻</span>
            <span className="detail__value">{fmtDateTime(entry.timestamp)}</span>
            <span className="detail__label">レベル</span>
            <span className="detail__value"><LevelBadge level={entry.level} /></span>
            <span className="detail__label">スレッド名</span>
            <span className="detail__value">{entry.thread || '—'}</span>
            <span className="detail__label">クラス名</span>
            <span className="detail__value">{entry.logger || '—'}</span>
            <span className="detail__label">メッセージ</span>
            <span className="detail__value">{entry.message || '—'}</span>
          </div>
          {entry.detail && (
            <>
              <h3 className="card__title" style={{ marginBottom: 6 }}>スタックトレース / 詳細</h3>
              <pre className="detail__stack">{entry.detail}</pre>
            </>
          )}
        </>
      )}
    </div>
  )
}
