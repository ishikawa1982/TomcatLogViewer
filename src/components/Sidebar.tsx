import { useStore, type View } from '../store'
import { fmtBytes, fmtDateTime, fmtInt } from '../format'
import { pickLogFiles } from '../upload'
import { LEVEL_COLORS } from '../palette'

const NAV_ITEMS: { label: string; view?: View; soon?: boolean }[] = [
  { label: 'ダッシュボード', view: 'dashboard' },
  { label: 'ログ検索', view: 'search' },
  { label: 'リアルタイムログ', soon: true },
  { label: 'エラーログ', soon: true },
  { label: 'アクセスログ', soon: true },
  { label: 'スロークエリ', soon: true },
  { label: '設定', soon: true },
]

export function Sidebar() {
  const view = useStore((s) => s.view)
  const setView = useStore((s) => s.setView)
  const files = useStore((s) => s.files)
  const uploading = useStore((s) => s.uploading)
  const fileFilter = useStore((s) => s.fileFilter)
  const setFileFilter = useStore((s) => s.setFileFilter)
  const removeFile = useStore((s) => s.removeFile)
  const addFiles = useStore((s) => s.addFiles)

  const selected =
    files.find((f) => f.id === fileFilter) ??
    (files.length === 1 ? files[0] : undefined)

  return (
    <aside className="sidebar">
      <nav>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.label}
            className={`nav-item ${
              item.view === view ? 'nav-item--active' : item.view ? '' : 'nav-item--disabled'
            }`}
            disabled={!item.view}
            title={item.soon ? '今後のバージョンで対応予定です' : undefined}
            onClick={() => item.view && setView(item.view)}
          >
            {item.label}
            {item.soon && <span className="nav-item__soon">予定</span>}
          </button>
        ))}
      </nav>

      <div className="sidebar__section-title">ログファイル</div>
      {files.map((f) => (
        <div
          key={f.id}
          className={`file-item ${fileFilter === f.id ? 'file-item--active' : ''}`}
          onClick={() => f.kind === 'app' && setFileFilter(f.id)}
          role="button"
          title={`${f.formatName} / ${fmtBytes(f.size)}`}
        >
          <span
            className="file-item__dot"
            style={{
              background: f.kind === 'app' ? LEVEL_COLORS.DEBUG : LEVEL_COLORS.INFO,
            }}
          />
          <span className="file-item__name">{f.name}</span>
          <button
            className="file-item__remove"
            title="このファイルを削除"
            onClick={(e) => {
              e.stopPropagation()
              removeFile(f.id)
            }}
          >
            ×
          </button>
        </div>
      ))}
      {uploading.map((u) =>
        u.error ? (
          <div key={u.id}>
            <div className="file-item">
              <span className="file-item__name">{u.name}</span>
              <button className="file-item__remove" onClick={() => removeFile(u.id)}>
                ×
              </button>
            </div>
            <div className="sidebar__error">{u.error}</div>
          </div>
        ) : (
          <div key={u.id} className="file-item" title="解析中…">
            <span className="file-item__name">{u.name}</span>
            <span className="file-item__progress">
              <span
                className="file-item__progress-bar"
                style={{ width: `${Math.round(u.progress * 100)}%` }}
              />
            </span>
          </div>
        ),
      )}
      <button className="sidebar__add" onClick={() => pickLogFiles(addFiles)}>
        ＋ ログファイルを追加
      </button>

      {selected && (
        <div className="sidebar__info">
          <div className="sidebar__section-title" style={{ padding: '0 0 6px' }}>
            ファイル情報
          </div>
          <div className="sidebar__info-row">
            <span className="sidebar__info-label">形式</span>
            <span className="sidebar__info-value">{selected.formatName}</span>
          </div>
          <div className="sidebar__info-row">
            <span className="sidebar__info-label">行数</span>
            <span className="sidebar__info-value">{fmtInt(selected.totalLines)}</span>
          </div>
          {selected.unparsedLines > 0 && (
            <div className="sidebar__info-row">
              <span className="sidebar__info-label">解析不能行</span>
              <span className="sidebar__info-value">{fmtInt(selected.unparsedLines)}</span>
            </div>
          )}
          {selected.timeRange && (
            <>
              <div className="sidebar__info-row">
                <span className="sidebar__info-label">開始</span>
                <span className="sidebar__info-value">
                  {fmtDateTime(selected.timeRange.start).slice(0, 19)}
                </span>
              </div>
              <div className="sidebar__info-row">
                <span className="sidebar__info-label">終了</span>
                <span className="sidebar__info-value">
                  {fmtDateTime(selected.timeRange.end).slice(0, 19)}
                </span>
              </div>
            </>
          )}
          {selected.tomcatVersion && (
            <div className="sidebar__info-row">
              <span className="sidebar__info-label">Tomcat</span>
              <span className="sidebar__info-value">{selected.tomcatVersion}</span>
            </div>
          )}
        </div>
      )}
    </aside>
  )
}
