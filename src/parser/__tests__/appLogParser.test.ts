import { describe, it, expect } from 'vitest'
import {
  APP_LOG_FORMATS,
  AppLogParser,
  normalizeLevel,
  extractTomcatVersion,
  extractBaseDate,
  baseDateFromFileName,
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

describe('日本語ロケールの JULI 形式 (procrun stderr)', () => {
  it('日本語レベルを正規化する', () => {
    expect(normalizeLevel('重大')).toBe('ERROR')
    expect(normalizeLevel('致命的')).toBe('ERROR')
    expect(normalizeLevel('警告')).toBe('WARN')
    expect(normalizeLevel('情報')).toBe('INFO')
    expect(normalizeLevel('構成')).toBe('INFO')
    expect(normalizeLevel('詳細')).toBe('DEBUG')
    expect(normalizeLevel('より詳細')).toBe('TRACE')
    expect(normalizeLevel('最も詳細')).toBe('TRACE')
  })

  it('日本語レベルの JULI 行をパースする', () => {
    const { entries } = parseAll('Tomcat (JULI)', [
      '17-Feb-2026 11:59:29.384 情報 [main] org.apache.catalina.startup.VersionLoggerListener.log Server version:        Apache Tomcat/9.0.12',
      '17-Feb-2026 12:00:01.000 警告 [main] org.apache.catalina.util.SessionIdGeneratorBase.createSecureRandom 時間がかかりました',
      '17-Feb-2026 12:00:02.000 重大 [main] org.apache.catalina.core.StandardContext.startInternal 起動に失敗しました',
    ])
    expect(entries.map((e) => e.level)).toEqual(['INFO', 'WARN', 'ERROR'])
  })

  it('procrun ヘッダー + 日本語 JULI で検出できる', () => {
    const d = detectFormat([
      '2026-02-17 11:59:24 Commons Daemon procrun stderr initialized',
      '17-Feb-2026 11:59:29.384 情報 [main] org.apache.catalina.startup.VersionLoggerListener.log Server version:        Apache Tomcat/9.0.12',
      '17-Feb-2026 11:59:29.389 情報 [main] org.apache.catalina.startup.VersionLoggerListener.log OS Name:               Windows Server 2019',
    ])
    expect(d?.kind).toBe('app')
    expect(d?.formatName).toBe('Tomcat (JULI)')
  })
})

describe('時刻のみ形式 (procrun stdout)', () => {
  const HEADER = '2026-02-17 11:59:24 Commons Daemon procrun stdout initialized'
  const fmt = () => APP_LOG_FORMATS.find((f) => f.name === 'time-only (LEVEL logger)')!

  function parseTimeOnly(lines: string[], fileName = '') {
    const parser = new AppLogParser(fmt(), fileName)
    for (const line of lines) parser.pushLine(line)
    return parser.finish()
  }

  it('検出できる', () => {
    const d = detectFormat([
      HEADER,
      '11:59:45  INFO com.tap.web.pos.controller.TaxController.StartUpdate(TaxController.java:32) - 更新スレッドを開始しました。',
      '11:59:45  INFO com.tap.web.pos.controller.TaxController.StartUpdate(TaxController.java:40) - 更新処理開始',
    ])
    expect(d?.kind).toBe('app')
    expect(d?.formatName).toBe('time-only (LEVEL logger)')
  })

  it('procrun ヘッダーの日付を基準にタイムスタンプを補完する', () => {
    const { entries, unparsedLines } = parseTimeOnly([
      HEADER,
      '11:59:45  INFO com.tap.Foo.bar(Foo.java:32) - 開始',
    ])
    expect(unparsedLines).toBe(1) // ヘッダー行
    expect(entries).toHaveLength(1)
    expect(entries[0].timestamp).toBe(new Date(2026, 1, 17, 11, 59, 45).getTime())
    expect(entries[0].logger).toBe('com.tap.Foo.bar(Foo.java:32)')
    expect(entries[0].message).toBe('開始')
  })

  it('ヘッダーが無ければファイル名の日付を使う', () => {
    const { entries } = parseTimeOnly(
      ['23:30:00 ERROR com.tap.Foo.bar(Foo.java:73) - 失敗'],
      'u3051spmstdout.20260217.log',
    )
    expect(entries[0].timestamp).toBe(new Date(2026, 1, 17, 23, 30, 0).getTime())
  })

  it('日またぎで日付を繰り上げる(複数日)', () => {
    const { entries } = parseTimeOnly([
      HEADER,
      '23:59:46  INFO com.tap.Foo.a(Foo.java:1) - day1',
      '00:00:02  INFO com.tap.Foo.a(Foo.java:1) - day2',
      '23:30:01  INFO com.tap.Foo.a(Foo.java:1) - day2b',
      '00:00:00  INFO com.tap.Foo.a(Foo.java:1) - day3',
    ])
    expect(entries.map((e) => e.timestamp)).toEqual([
      new Date(2026, 1, 17, 23, 59, 46).getTime(),
      new Date(2026, 1, 18, 0, 0, 2).getTime(),
      new Date(2026, 1, 18, 23, 30, 1).getTime(),
      new Date(2026, 1, 19, 0, 0, 0).getTime(),
    ])
  })

  it('数秒の時刻逆行(スレッド交錯)では繰り上げない', () => {
    const { entries } = parseTimeOnly([
      HEADER,
      '12:00:01  INFO com.tap.Foo.a(Foo.java:1) - a',
      '12:00:00  INFO com.tap.Foo.a(Foo.java:1) - b',
    ])
    expect(entries[1].timestamp).toBe(new Date(2026, 1, 17, 12, 0, 0).getTime())
  })

  it('ERROR 直後のスタックトレースを結合する', () => {
    const { entries } = parseTimeOnly([
      HEADER,
      '03:29:46 ERROR com.tap.TaxController.StartUpdate(TaxController.java:73) - nested exception is TooManyResultsException',
      'org.mybatis.spring.MyBatisSystemException: nested exception is org.apache.ibatis.exceptions.TooManyResultsException',
      '\tat org.mybatis.spring.MyBatisExceptionTranslator.translateExceptionIfPossible(MyBatisExceptionTranslator.java:79)',
      '03:29:47  INFO com.tap.Foo.a(Foo.java:1) - 次',
    ])
    expect(entries).toHaveLength(2)
    expect(entries[0].level).toBe('ERROR')
    expect(entries[0].detail).toContain('MyBatisSystemException')
  })
})

describe('extractBaseDate / baseDateFromFileName', () => {
  it('procrun ヘッダー行から日付を取る', () => {
    expect(extractBaseDate('2026-02-17 11:59:24 Commons Daemon procrun stderr initialized')).toBe(
      new Date(2026, 1, 17).getTime(),
    )
    expect(extractBaseDate('ふつうのログ行')).toBeNull()
  })
  it('ファイル名から日付を取る', () => {
    expect(baseDateFromFileName('u3051spmstdout.20260217.log')).toBe(new Date(2026, 1, 17).getTime())
    expect(baseDateFromFileName('app.2026-02-17.log')).toBe(new Date(2026, 1, 17).getTime())
    expect(baseDateFromFileName('catalina.out')).toBeNull()
    expect(baseDateFromFileName('build-20269999.log')).toBeNull()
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
