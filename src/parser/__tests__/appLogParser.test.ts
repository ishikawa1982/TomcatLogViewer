import { describe, it, expect } from 'vitest'
import {
  APP_LOG_FORMATS,
  AppLogParser,
  normalizeLevel,
  extractTomcatVersion,
} from '../appLogParser'
import { detectFormat } from '../detect'

function formatByName(name: string) {
  const fmt = APP_LOG_FORMATS.find((f) => f.name === name)
  if (!fmt) throw new Error(`format not found: ${name}`)
  return fmt
}

function parseAll(formatName: string, lines: string[]) {
  const parser = new AppLogParser(formatByName(formatName))
  for (const line of lines) parser.pushLine(line)
  return parser.finish()
}

describe('normalizeLevel', () => {
  it('JULI のレベルを正規化する', () => {
    expect(normalizeLevel('SEVERE')).toBe('ERROR')
    expect(normalizeLevel('WARNING')).toBe('WARN')
    expect(normalizeLevel('CONFIG')).toBe('INFO')
    expect(normalizeLevel('FINE')).toBe('DEBUG')
    expect(normalizeLevel('FINEST')).toBe('TRACE')
  })
  it('log4j/logback のレベルはそのまま', () => {
    expect(normalizeLevel('ERROR')).toBe('ERROR')
    expect(normalizeLevel('FATAL')).toBe('ERROR')
    expect(normalizeLevel('warn')).toBe('WARN')
  })
  it('不明なレベルは null', () => {
    expect(normalizeLevel('NOTICE')).toBeNull()
  })
})

describe('Tomcat JULI 形式', () => {
  it('基本行をパースする', () => {
    const { entries, unparsedLines } = parseAll('Tomcat (JULI)', [
      '15-May-2024 11:59:58.123 SEVERE [http-nio-8080-exec-23] com.example.pos.web.OrderServlet.doPost 注文処理でエラーが発生しました',
    ])
    expect(unparsedLines).toBe(0)
    expect(entries).toHaveLength(1)
    const e = entries[0]
    expect(e.level).toBe('ERROR')
    expect(e.thread).toBe('http-nio-8080-exec-23')
    expect(e.logger).toBe('com.example.pos.web.OrderServlet.doPost')
    expect(e.message).toBe('注文処理でエラーが発生しました')
    expect(new Date(e.timestamp).getMinutes()).toBe(59)
  })

  it('スタックトレースを直前エントリに結合する', () => {
    const { entries } = parseAll('Tomcat (JULI)', [
      '15-May-2024 11:59:58.123 SEVERE [exec-1] com.example.Foo.bar 例外発生',
      'java.lang.NullPointerException',
      '\tat com.example.pos.web.OrderServlet.doPost(OrderServlet.java:123)',
      'Caused by: java.lang.IllegalStateException',
      '15-May-2024 11:59:59.000 INFO [exec-2] com.example.Foo.baz 次のログ',
    ])
    expect(entries).toHaveLength(2)
    expect(entries[0].detail).toContain('NullPointerException')
    expect(entries[0].detail).toContain('Caused by')
    expect(entries[1].detail).toBeUndefined()
  })
})

describe('logback / log4j 形式', () => {
  it('[thread] LEVEL logger - message をパースする', () => {
    const { entries } = parseAll('logback ([thread] LEVEL logger)', [
      '2024-05-15 11:59:58.123 [http-nio-8080-exec-45] INFO com.example.pos.service.OrderService - 注文処理を開始します',
    ])
    expect(entries).toHaveLength(1)
    expect(entries[0].level).toBe('INFO')
    expect(entries[0].thread).toBe('http-nio-8080-exec-45')
    expect(entries[0].message).toBe('注文処理を開始します')
  })

  it('LEVEL [thread] logger - message(カンマミリ秒)をパースする', () => {
    const { entries } = parseAll('log4j (LEVEL [thread] logger)', [
      '2024-05-15 11:59:58,123 ERROR [main] com.example.App - 起動失敗',
    ])
    expect(entries).toHaveLength(1)
    expect(entries[0].level).toBe('ERROR')
    expect(new Date(entries[0].timestamp).getMilliseconds()).toBe(123)
  })
})

describe('detectFormat', () => {
  it('JULI 形式を検出する', () => {
    const d = detectFormat([
      '15-May-2024 08:21:10.000 INFO [main] org.apache.catalina.startup.Catalina.load サーバー初期化',
      '15-May-2024 08:21:11.123 INFO [main] org.apache.catalina.startup.Catalina.start 起動完了',
    ])
    expect(d?.kind).toBe('app')
    expect(d?.formatName).toBe('Tomcat (JULI)')
  })

  it('アクセスログを検出する', () => {
    const d = detectFormat([
      '192.168.1.10 - - [15/May/2024:06:00:01 +0900] "GET /pos/order/search HTTP/1.1" 200 1234',
      '192.168.1.11 - - [15/May/2024:06:00:02 +0900] "POST /pos/payment/confirm HTTP/1.1" 500 89',
    ])
    expect(d?.kind).toBe('access')
  })

  it('スタックトレース混じりでもアプリログと判定する', () => {
    const d = detectFormat([
      '2024-05-15 11:59:58.123 [exec-1] ERROR com.example.Foo - 例外',
      'java.lang.NullPointerException',
      '\tat com.example.Foo.bar(Foo.java:1)',
      '\tat com.example.Foo.baz(Foo.java:2)',
      '2024-05-15 11:59:59.000 [exec-1] INFO com.example.Foo - ok',
    ])
    expect(d?.kind).toBe('app')
    expect(d?.formatName).toBe('logback ([thread] LEVEL logger)')
  })

  it('不明な形式は null', () => {
    expect(detectFormat(['hello world', 'foo bar'])).toBeNull()
  })
})

describe('extractTomcatVersion', () => {
  it('起動ログからバージョンを抽出する', () => {
    expect(
      extractTomcatVersion(
        '15-May-2024 08:21:10.500 INFO [main] org.apache.catalina.startup.VersionLoggerListener.log Server version name:   Apache Tomcat/9.0.82',
      ),
    ).toBe('9.0.82')
  })
})
