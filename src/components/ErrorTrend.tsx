import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import type { TimeBucket } from '../analysis/stats'
import { CHART, LEVEL_COLORS } from '../palette'
import { fmtBucketLabel, fmtInt } from '../format'

interface Props {
  buckets: TimeBucket[]
  bucketMs: number
}

export function ErrorTrend({ buckets, bucketMs }: Props) {
  return (
    <div className="card dash--trend">
      <h2 className="card__title">エラー発生推移(件)</h2>
      {buckets.length === 0 ? (
        <div className="detail__placeholder">データがありません</div>
      ) : (
        <div style={{ width: '100%', height: 150 }}>
          <ResponsiveContainer>
            <LineChart data={buckets} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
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
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <div className="chart-tooltip">
                      <div className="chart-tooltip__title">
                        {fmtBucketLabel(label as number, bucketMs)}
                      </div>
                      ERROR {fmtInt(payload[0].value as number)} 件
                    </div>
                  ) : null
                }
              />
              <Line
                type="monotone"
                dataKey="count"
                stroke={LEVEL_COLORS.ERROR}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, stroke: CHART.surface, strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
