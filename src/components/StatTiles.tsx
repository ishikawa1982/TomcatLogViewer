import { fmtInt } from '../format'
import { LEVEL_COLORS } from '../palette'
import type { LogLevel } from '../types'

interface Props {
  total: number
  counts: Record<LogLevel, number>
}

const TILE_LEVELS: LogLevel[] = ['ERROR', 'WARN', 'INFO', 'DEBUG']

export function StatTiles({ total, counts }: Props) {
  return (
    <div className="card dash--tiles" style={{ padding: '8px 0' }}>
      <div className="tiles">
        <div className="tile">
          <span className="tile__label">総ログ件数</span>
          <span className="tile__value">{fmtInt(total)}</span>
          <span className="tile__unit">件</span>
        </div>
        {TILE_LEVELS.map((level) => (
          <div className="tile" key={level}>
            <span className="tile__label" style={{ color: LEVEL_COLORS[level] }}>
              {level}
            </span>
            <span className="tile__value" style={{ color: LEVEL_COLORS[level] }}>
              {fmtInt(counts[level])}
            </span>
            <span className="tile__unit">件</span>
          </div>
        ))}
      </div>
    </div>
  )
}
