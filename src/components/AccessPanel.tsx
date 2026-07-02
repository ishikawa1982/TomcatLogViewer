import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import type { AccessBucket, AccessSummary } from '../analysis/accessStats'
import { CHART } from '../palette'
import { fmtBucketLabel, fmtInt, fmtMs, fmtPercent } from '../format'

interface Props {
  summary: AccessSummary
  buckets: AccessBucket[]
  hasAccessLog: boolean
}

export function AccessPanel({ summary, buckets, hasAccessLog }: Props) {
  const bucketMs = buckets.length >= 2 ? buckets[1].time - buckets[0].time : 60_000
  // 積み上げ用に成功分(リクエスト − エラー)を計算(2軸を避ける)
  const data = buckets.map((b) => ({ ...b, ok: b.requests - b.errors }))

  return (
    <div className="card dash--third">
      <h2 className="card__title">アクセス状況</h2>
      {!hasAccessLog ? (
        <div className="detail__placeholder">
          アクセスログ(localhost_access_log)をアップロードすると表示されます
        </div>
      ) : (
        <>
          <div className="access-summary">
            <div className="access-summary__item">
              <span className="access-summary__label">リクエスト数</span>
              <span className="access-summary__value">{fmtInt(summary.requestCount)}</span>
            </div>
            <div className="access-summary__item">
              <span className="access-summary__label">平均レスポンス時間</span>
              <span className="access-summary__value">
                {summary.avgResponseMs !== null ? fmtMs(summary.avgResponseMs) : '—'}
              </span>
            </div>
            <div className="access-summary__item">
              <span className="access-summary__label">エラー率(4xx/5xx)</span>
              <span
                className="access-summary__value"
                style={{ color: summary.errorRate > 0 ? CHART.errors : undefined }}
              >
                {fmtPercent(summary.errorRate, 2)}
              </span>
            </div>
          </div>
          <div className="legend legend--row" style={{ marginBottom: 4 }}>
            <div className="legend__item">
              <span className="legend__swatch" style={{ background: CHART.requests }} />
              <span>成功</span>
            </div>
            <div className="legend__item">
              <span className="legend__swatch" style={{ background: CHART.errors }} />
              <span>エラー(4xx/5xx)</span>
            </div>
          </div>
          <div style={{ width: '100%', height: 130 }}>
            <ResponsiveContainer>
              <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid stroke={CHART.grid} vertical={false} />
                <XAxis
                  dataKey="time"
                  tickFormatter={(t: number) => fmtBucketLabel(t, bucketMs)}
                  tick={{ fontSize: 11, fill: CHART.muted }}
                  stroke={CHART.axis}
                  tickLine={false}
                  minTickGap={40}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: CHART.muted }}
                  stroke="transparent"
                  width={46}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(42, 120, 214, 0.08)' }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null
                    const row = payload[0].payload as AccessBucket
                    return (
                      <div className="chart-tooltip">
                        <div className="chart-tooltip__title">
                          {fmtBucketLabel(label as number, bucketMs)}
                        </div>
                        <div>リクエスト {fmtInt(row.requests)} 件</div>
                        <div>エラー {fmtInt(row.errors)} 件</div>
                      </div>
                    )
                  }}
                />
                <Bar dataKey="ok" stackId="a" fill={CHART.requests} isAnimationActive={false} />
                <Bar
                  dataKey="errors"
                  stackId="a"
                  fill={CHART.errors}
                  isAnimationActive={false}
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  )
}
