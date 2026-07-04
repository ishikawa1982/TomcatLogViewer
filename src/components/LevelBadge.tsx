import type { LogLevel } from '../types'
import { LEVEL_COLORS, LEVEL_TEXT_COLORS } from '../palette'

export function LevelBadge({ level }: { level: LogLevel }) {
  return (
    <span
      className="level-badge"
      style={{ background: LEVEL_COLORS[level], color: LEVEL_TEXT_COLORS[level] }}
    >
      {level}
    </span>
  )
}
