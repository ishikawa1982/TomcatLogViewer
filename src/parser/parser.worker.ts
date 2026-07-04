import { detectFormat, DETECT_SAMPLE_LINES, type DetectedFormat } from './detect'
import { AppLogParser } from './appLogParser'
import { AccessLogParser } from './accessLogParser'
import type { ParsedFile, WorkerRequest, WorkerResponse } from '../types'

function post(msg: WorkerResponse) {
  self.postMessage(msg)
}

/** ファイルをストリームで読み、行単位でコールバックする。進捗も通知する */
async function readLines(
  file: File,
  fileId: string,
  onLine: (line: string) => void,
): Promise<number> {
  const reader = file.stream().getReader()
  const decoder = new TextDecoder()
  let leftover = ''
  let bytesRead = 0
  let lineCount = 0
  let lastProgress = 0

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    bytesRead += value.byteLength
    const text = leftover + decoder.decode(value, { stream: true })
    const lines = text.split(/\r?\n/)
    leftover = lines.pop() ?? ''
    for (const line of lines) {
      onLine(line)
      lineCount++
    }
    // 進捗は 5% 刻み程度に間引く
    if (bytesRead - lastProgress > file.size / 20) {
      lastProgress = bytesRead
      post({ type: 'progress', fileId, bytesRead, totalBytes: file.size })
    }
  }
  const tail = leftover + decoder.decode()
  if (tail !== '') {
    onLine(tail)
    lineCount++
  }
  return lineCount
}

async function parseFile(fileId: string, file: File): Promise<ParsedFile> {
  // 1パス目相当の検出はサンプル行が溜まるまで行を保留して行う
  let detected: DetectedFormat | null = null
  let appParser: AppLogParser | null = null
  let accessParser: AccessLogParser | null = null
  let pending: string[] = []

  const feed = (line: string) => {
    if (appParser) appParser.pushLine(line)
    else if (accessParser) accessParser.pushLine(line)
  }

  const startParsing = () => {
    if (!detected) return
    if (detected.kind === 'app') appParser = new AppLogParser(detected.appFormat!, file.name)
    else accessParser = new AccessLogParser()
    for (const line of pending) feed(line)
    pending = []
  }

  const totalLines = await readLines(file, fileId, (line) => {
    if (!detected) {
      pending.push(line)
      if (pending.filter((l) => l.trim() !== '').length >= DETECT_SAMPLE_LINES) {
        detected = detectFormat(pending)
        if (detected) startParsing()
        // 検出失敗時は pending を保持したまま末尾でもう一度試す
      }
    } else {
      feed(line)
    }
  })

  if (!detected) {
    detected = detectFormat(pending)
    if (detected) startParsing()
  }
  if (!detected) {
    throw new Error(
      'ログ形式を判定できませんでした。Tomcat(JULI)・logback/log4j のアプリログ、または common/combined 形式のアクセスログに対応しています。',
    )
  }

  // Math.min(...arr) は要素数が多いとスタックを溢れさせるためループで求める
  const timeRangeOf = (items: { timestamp: number }[]) => {
    if (items.length === 0) return null
    let start = Infinity
    let end = -Infinity
    for (const it of items) {
      if (it.timestamp < start) start = it.timestamp
      if (it.timestamp > end) end = it.timestamp
    }
    return { start, end }
  }

  const base = {
    id: fileId,
    name: file.name,
    size: file.size,
    kind: detected.kind,
    formatName: detected.formatName,
    totalLines,
  }

  if (appParser) {
    const r = (appParser as AppLogParser).finish()
    const entries = r.entries
    return {
      ...base,
      entries,
      accessEntries: [],
      unparsedLines: r.unparsedLines,
      tomcatVersion: r.tomcatVersion,
      timeRange: timeRangeOf(entries),
    }
  }

  const r = (accessParser as unknown as AccessLogParser).finish()
  const entries = r.entries
  return {
    ...base,
    entries: [],
    accessEntries: entries,
    unparsedLines: r.unparsedLines,
    timeRange: timeRangeOf(entries),
  }
}

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const { fileId, file } = e.data
  try {
    const parsed = await parseFile(fileId, file)
    post({ type: 'done', fileId, file: parsed })
  } catch (err) {
    post({
      type: 'error',
      fileId,
      message: err instanceof Error ? err.message : String(err),
    })
  }
}
