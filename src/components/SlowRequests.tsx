import type { SlowUri } from '../analysis/accessStats'
import { fmtInt, fmtMs } from '../format'

interface Props {
  slowUris: SlowUri[]
  hasAccessLog: boolean
  hasResponseTime: boolean
}

export function SlowRequests({ slowUris, hasAccessLog, hasResponseTime }: Props) {
  return (
    <div className="card dash--third">
      <h2 className="card__title">スローリクエスト上位(平均レスポンス時間)</h2>
      {!hasAccessLog ? (
        <div className="detail__placeholder">
          アクセスログをアップロードすると表示されます
        </div>
      ) : !hasResponseTime ? (
        <div className="detail__placeholder">
          アクセスログに応答時間が含まれていません。
          <br />
          AccessLogValve の pattern に %D(ミリ秒)を追加すると表示できます
        </div>
      ) : (
        <table className="mini-table">
          <thead>
            <tr>
              <th>URI</th>
              <th style={{ textAlign: 'right' }}>平均時間</th>
              <th style={{ textAlign: 'right' }}>最大時間</th>
              <th style={{ textAlign: 'right' }}>件数</th>
            </tr>
          </thead>
          <tbody>
            {slowUris.map((s) => (
              <tr key={s.uri}>
                <td>{s.uri}</td>
                <td className="num">{fmtMs(s.avgMs)}</td>
                <td className="num">{fmtMs(s.maxMs)}</td>
                <td className="num">{fmtInt(s.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
