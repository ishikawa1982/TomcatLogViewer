export function fmtInt(n: number): string {
  return n.toLocaleString('ja-JP')
}

function pad(n: number, len = 2): string {
  return String(n).padStart(len, '0')
}

/** `2024-05-15 11:59:58.123` */
export function fmtDateTime(ts: number): string {
  const d = new Date(ts)
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`
  )
}

/** `11:59:58` */
export function fmtTime(ts: number): string {
  const d = new Date(ts)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** バケット幅に応じた軸ラベル(1日以上なら日付、それ未満は時刻) */
export function fmtBucketLabel(ts: number, bucketMs: number): string {
  const d = new Date(ts)
  if (bucketMs >= 24 * 3_600_000) return `${d.getMonth() + 1}/${d.getDate()}`
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fmtMs(ms: number): string {
  return `${fmtInt(Math.round(ms))} ms`
}

export function fmtBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function fmtPercent(ratio: number, digits = 1): string {
  return `${(ratio * 100).toFixed(digits)} %`
}
