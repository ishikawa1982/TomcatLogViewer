import { describe, it, expect } from 'vitest'
import { AccessLogParser, parseAccessLogDate } from '../accessLogParser'

function parseAll(lines: string[]) {
  const parser = new AccessLogParser()
  for (const line of lines) parser.pushLine(line)
  return parser.finish()
}

describe('parseAccessLogDate', () => {
  it('タイムゾーン付き日時をエポックに変換する', () => {
    const ts = parseAccessLogDate('15/May/2024:06:00:01 +0900')
    expect(ts).toBe(Date.UTC(2024, 4, 14, 21, 0, 1))
  })
  it('負のオフセットも扱える', () => {
    const ts = parseAccessLogDate('15/May/2024:06:00:01 -0500')
    expect(ts).toBe(Date.UTC(2024, 4, 15, 11, 0, 1))
  })
})

describe('AccessLogParser', () => {
  it('common 形式をパースする', () => {
    const { entries, hasResponseTime } = parseAll([
      '192.168.1.10 - admin [15/May/2024:06:00:01 +0900] "GET /pos/order/search?id=1 HTTP/1.1" 200 1234',
    ])
    expect(entries).toHaveLength(1)
    const e = entries[0]
    expect(e.remoteHost).toBe('192.168.1.10')
    expect(e.user).toBe('admin')
    expect(e.method).toBe('GET')
    expect(e.uri).toBe('/pos/order/search?id=1')
    expect(e.status).toBe(200)
    expect(e.bytes).toBe(1234)
    expect(e.responseTimeMs).toBeUndefined()
    expect(hasResponseTime).toBe(false)
  })

  it('combined 形式 + %D(ミリ秒)をパースする', () => {
    const { entries, hasResponseTime } = parseAll([
      '10.0.0.1 - - [15/May/2024:06:00:01 +0900] "POST /pos/payment/confirm HTTP/1.1" 500 89 "http://example.com/pos" "Mozilla/5.0" 3456',
    ])
    expect(entries).toHaveLength(1)
    const e = entries[0]
    expect(e.referer).toBe('http://example.com/pos')
    expect(e.userAgent).toBe('Mozilla/5.0')
    expect(e.responseTimeMs).toBe(3456)
    expect(hasResponseTime).toBe(true)
  })

  it('%T(秒・小数)はミリ秒に変換する', () => {
    const { entries } = parseAll([
      '10.0.0.1 - - [15/May/2024:06:00:01 +0900] "GET /pos HTTP/1.1" 200 10 0.245',
    ])
    expect(entries[0].responseTimeMs).toBeCloseTo(245)
  })

  it('バイト数 "-" は 0 として扱う', () => {
    const { entries } = parseAll([
      '10.0.0.1 - - [15/May/2024:06:00:01 +0900] "GET /pos HTTP/1.1" 304 -',
    ])
    expect(entries[0].bytes).toBe(0)
  })

  it('パースできない行は unparsedLines に数える', () => {
    const { entries, unparsedLines } = parseAll([
      'not an access log line',
      '10.0.0.1 - - [15/May/2024:06:00:01 +0900] "GET /pos HTTP/1.1" 200 10',
    ])
    expect(entries).toHaveLength(1)
    expect(unparsedLines).toBe(1)
  })
})
