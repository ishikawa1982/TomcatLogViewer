import type { LogLevel } from './types'

/**
 * ログレベルの色(dataviz カテゴリカルパレット検証済み: ΔE 37.7)。
 * 色はレベルに固定で追従させる(フィルターで並びが変わっても再割当しない)。
 */
export const LEVEL_COLORS: Record<LogLevel, string> = {
  ERROR: '#e34948',
  WARN: '#eda100',
  INFO: '#2a78d6',
  DEBUG: '#1baf7a',
  TRACE: '#898781',
}

/** バッジ文字色(明るい背景色のみ濃色文字にする) */
export const LEVEL_TEXT_COLORS: Record<LogLevel, string> = {
  ERROR: '#ffffff',
  WARN: '#3d2e00',
  INFO: '#ffffff',
  DEBUG: '#00341f',
  TRACE: '#ffffff',
}

/** チャートのインク・チューム(ライトサーフェス用) */
export const CHART = {
  surface: '#ffffff',
  grid: '#e1e0d9',
  axis: '#c3c2b7',
  muted: '#898781',
  textSecondary: '#52514e',
  requests: '#2a78d6',
  errors: '#e34948',
}
