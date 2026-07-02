import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { LEVEL_COLORS, CHART } from '../palette'
import { fmtInt, fmtPercent } from '../format'
import { LOG_LEVELS, type LogLevel } from '../types'

interface Props {
  counts: Record<LogLevel, number>
  total: number
}

export function LevelDonut({ counts, total }: Props) {
  // 色はレベルに固定(0 件のレベルは描画から外れるが色割当は不変)
  const data = LOG_LEVELS.filter((l) => counts[l] > 0).map((level) => ({
    name: level,
    value: counts[level],
  }))

  return (
    <div className="card dash--donut">
      <h2 className="card__title">ログレベル分布</h2>
      {total === 0 ? (
        <div className="detail__placeholder">データがありません</div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 130, height: 130, flex: 'none' }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="62%"
                  outerRadius="100%"
                  paddingAngle={2}
                  stroke={CHART.surface}
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {data.map((d) => (
                    <Cell key={d.name} fill={LEVEL_COLORS[d.name as LogLevel]} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <div className="chart-tooltip">
                        <div className="chart-tooltip__title">{payload[0].name}</div>
                        {fmtInt(payload[0].value as number)} 件(
                        {fmtPercent((payload[0].value as number) / total)})
                      </div>
                    ) : null
                  }
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="legend">
            {LOG_LEVELS.filter((l) => counts[l] > 0).map((level) => (
              <div className="legend__item" key={level}>
                <span className="legend__swatch" style={{ background: LEVEL_COLORS[level] }} />
                <span>{level}</span>
                <span className="legend__value">
                  {fmtPercent(counts[level] / total)}({fmtInt(counts[level])})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
