import type { ErrorGroup } from '../analysis/errorRanking'
import { useStore } from '../store'
import { fmtInt, fmtTime } from '../format'

export function ErrorRanking({ groups }: { groups: ErrorGroup[] }) {
  const selectEntry = useStore((s) => s.selectEntry)

  return (
    <div className="card dash--third">
      <h2 className="card__title">エラー上位</h2>
      {groups.length === 0 ? (
        <div className="detail__placeholder">エラーはありません</div>
      ) : (
        <table className="mini-table">
          <thead>
            <tr>
              <th>エラー内容</th>
              <th style={{ textAlign: 'right' }}>件数</th>
              <th style={{ textAlign: 'right' }}>初回発生</th>
              <th style={{ textAlign: 'right' }}>最終発生</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr
                key={g.key}
                onClick={() => selectEntry(g.sample)}
                style={{ cursor: 'pointer' }}
                title="クリックで代表ログの詳細を表示"
              >
                <td>{g.key}</td>
                <td className="num">{fmtInt(g.count)}</td>
                <td className="num">{fmtTime(g.firstSeen)}</td>
                <td className="num">{fmtTime(g.lastSeen)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
