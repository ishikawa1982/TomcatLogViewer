import { describe, it, expect } from 'vitest'
import {
  filterAppEntries,
  countByLevel,
  chooseBucketSize,
  bucketize,
  getPeriodRange,
} from '../stats'
import { rankErrors, errorGroupKey } from '../errorRanking'
import { summarizeAccess, rankSlowUris } from '../accessStats'
import type { AccessLogEntry, LogEntry } from '../../types'

const T0 = Date.UTC(2024, 4, 15, 6, 0, 0)

function entry(over: Partial<LogEntry>): LogEntry {
  return {
    id: 0, timestamp: T0, level: 'INFO', thread: 't', logger: 'com.example.Foo',
    message: 'msg', ...over,
  }
}

function access(over: Partial<AccessLogEntry>): AccessLogEntry {
  return {
    id: 0, timestamp: T0, remoteHost: 'h', user: '', method: 'GET', uri: '/a',
    protocol: 'HTTP/1.1', status: 200, bytes: 0, ...over,
  }
}

describe('filterAppEntries / countByLevel', () => {
  const entries = [
    entry({ level: 'ERROR', message: 'NullPointerException 発生' }),
    entry({ level: 'WARN', timestamp: T0 + 1000 }),
    entry({ level: 'INFO', timestamp: T0 + 2000, detail: 'stack with keyword' }),
  ]

  it('レベルで絞り込む', () => {
    expect(filterAppEntries(entries, { range: null, level: 'ERROR', keyword: '' })).toHaveLength(1)
  })
  it('キーワードは message と detail を対象にする', () => {
    expect(filterAppEntries(entries, { range: null, level: 'all', keyword: 'nullpointer' })).toHaveLength(1)
    expect(filterAppEntries(entries, { range: null, level: 'all', keyword: 'keyword' })).toHaveLength(1)
  })
  it('期間で絞り込む', () => {
    const r = filterAppEntries(entries, {
      range: { start: T0 + 500, end: T0 + 1500 }, level: 'all', keyword: '',
    })
    expect(r).toHaveLength(1)
    expect(r[0].level).toBe('WARN')
  })
  it('レベル別件数を数える', () => {
    const c = countByLevel(entries)
    expect(c.ERROR).toBe(1)
    expect(c.INFO).toBe(1)
  })
})

describe('getPeriodRange', () => {
  it('データ末尾から遡った範囲を返す', () => {
    const r = getPeriodRange([{ timestamp: T0 }, { timestamp: T0 + 3_600_000 }], 1)
    expect(r).toEqual({ start: T0, end: T0 + 3_600_000 })
  })
  it("'all' は null", () => {
    expect(getPeriodRange([{ timestamp: T0 }], 'all')).toBeNull()
  })
})

describe('bucketize', () => {
  it('6時間分は 10 分バケットになり件数が入る', () => {
    const span = 6 * 3_600_000
    expect(chooseBucketSize(T0, T0 + span)).toBe(10 * 60_000)
    const buckets = bucketize([T0, T0 + 60_000, T0 + span], { start: T0, end: T0 + span }, 10 * 60_000)
    expect(buckets[0].count).toBe(2)
    expect(buckets[buckets.length - 1].count).toBe(1)
    expect(buckets.reduce((s, b) => s + b.count, 0)).toBe(3)
  })
})

describe('rankErrors', () => {
  it('例外クラス名でグルーピングし件数降順で返す', () => {
    const entries = [
      entry({ level: 'ERROR', message: 'x', detail: 'java.lang.NullPointerException\n\tat a.b(A.java:1)' }),
      entry({ level: 'ERROR', message: 'y', detail: 'java.lang.NullPointerException\n\tat c.d(C.java:2)', timestamp: T0 + 5000 }),
      entry({ level: 'ERROR', message: 'com.example.pos.exception.PaymentException: 決済失敗' }),
      entry({ level: 'INFO', message: 'not error' }),
    ]
    const ranked = rankErrors(entries)
    expect(ranked).toHaveLength(2)
    expect(ranked[0].key).toBe('java.lang.NullPointerException')
    expect(ranked[0].count).toBe(2)
    expect(ranked[0].firstSeen).toBe(T0)
    expect(ranked[0].lastSeen).toBe(T0 + 5000)
    expect(ranked[1].key).toBe('com.example.pos.exception.PaymentException')
  })
  it('例外名が無ければメッセージ先頭をキーにする', () => {
    expect(errorGroupKey(entry({ level: 'ERROR', message: 'DB接続に失敗しました' }))).toBe('DB接続に失敗しました')
  })
})

describe('accessStats', () => {
  it('リクエスト数・平均応答・エラー率を集計する', () => {
    const s = summarizeAccess([
      access({ status: 200, responseTimeMs: 100 }),
      access({ status: 500, responseTimeMs: 300 }),
      access({ status: 404 }),
      access({ status: 200 }),
    ])
    expect(s.requestCount).toBe(4)
    expect(s.avgResponseMs).toBe(200)
    expect(s.errorRate).toBe(0.5)
  })
  it('応答時間が無いログでは avgResponseMs は null', () => {
    expect(summarizeAccess([access({})]).avgResponseMs).toBeNull()
  })
  it('スローURI をクエリ除去+平均降順で返す', () => {
    const slow = rankSlowUris([
      access({ uri: '/pos/report?m=1', responseTimeMs: 3000 }),
      access({ uri: '/pos/report?m=2', responseTimeMs: 1000 }),
      access({ uri: '/pos/list', responseTimeMs: 500 }),
    ])
    expect(slow[0]).toEqual({ uri: '/pos/report', avgMs: 2000, maxMs: 3000, count: 2 })
    expect(slow[1].uri).toBe('/pos/list')
  })
})
