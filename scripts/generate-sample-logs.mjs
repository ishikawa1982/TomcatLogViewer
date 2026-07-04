// POS アプリを想定したサンプルログを public/sample-logs/ に生成する
// 実行: node scripts/generate-sample-logs.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sample-logs')
mkdirSync(outDir, { recursive: true })

// 乱数は再現可能にする(生成のたびに差分が出ないように)
let seed = 20240515
function rand() {
  seed = (seed * 1103515245 + 12345) % 2 ** 31
  return seed / 2 ** 31
}
function pick(arr) {
  return arr[Math.floor(rand() * arr.length)]
}

const START = Date.UTC(2024, 4, 14, 21, 0, 0) // JST 2024-05-15 06:00
const END = Date.UTC(2024, 4, 15, 3, 0, 0) // JST 2024-05-15 12:00
const JST = 9 * 3600_000
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function pad(n, l = 2) {
  return String(n).padStart(l, '0')
}
function juliDate(ts) {
  const d = new Date(ts + JST)
  return (
    `${pad(d.getUTCDate())}-${MONTHS[d.getUTCMonth()]}-${d.getUTCFullYear()} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${pad(d.getUTCMilliseconds(), 3)}`
  )
}
function accessDate(ts) {
  const d = new Date(ts + JST)
  return (
    `${pad(d.getUTCDate())}/${MONTHS[d.getUTCMonth()]}/${d.getUTCFullYear()}:` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} +0900`
  )
}

// ===== catalina.out (JULI 形式) =====
const appLines = []
const threads = Array.from({ length: 12 }, (_, i) => `http-nio-8080-exec-${i + 1}`)

// 起動ログ
const bootTs = START - 40 * 60_000
appLines.push(
  `${juliDate(bootTs)} INFO [main] org.apache.catalina.startup.VersionLoggerListener.log Server version name:   Apache Tomcat/9.0.82`,
  `${juliDate(bootTs + 200)} INFO [main] org.apache.catalina.startup.VersionLoggerListener.log OS Name:               Windows Server 2019`,
  `${juliDate(bootTs + 3000)} INFO [main] org.apache.catalina.core.StandardService.startInternal サービス [Catalina] を起動しています`,
  `${juliDate(bootTs + 8000)} INFO [main] org.apache.catalina.startup.Catalina.start サーバーの起動に [8,214] ミリ秒かかりました`,
)

const infoTemplates = [
  ['com.example.pos.service.OrderService.createOrder', () => `注文処理を開始します。orderId=ORD-20240515-${pad(Math.floor(rand() * 999999), 6)}`],
  ['com.example.pos.service.PaymentService.confirm', () => `決済処理開始 paymentId=PAY-20240515-${pad(Math.floor(rand() * 999999), 6)}`],
  ['com.example.pos.web.LoginServlet.doPost', () => `ユーザーログイン成功 userId=${pick(['admin', 'cashier01', 'cashier02', 'manager01'])}`],
  ['com.example.pos.service.InventoryService.check', () => `在庫確認 itemCode=ITEM-${pad(Math.floor(rand() * 9999), 4)}`],
  ['org.apache.catalina.connector.AjpProcessor.service', () => 'AJPリクエストを受信しました'],
]
const debugTemplates = [
  ['com.example.pos.dao.OrderDao.findById', () => 'SQL実行: SELECT * FROM ORDERS WHERE ORDER_ID = ?'],
  ['com.example.pos.dao.InventoryDao.updateStock', () => 'SQL実行: UPDATE INVENTORY SET STOCK = ? WHERE ITEM_CODE = ?'],
  ['com.example.pos.util.CacheManager.get', () => `キャッシュヒット key=item:${pad(Math.floor(rand() * 9999), 4)}`],
]
const warnTemplates = [
  ['org.apache.tomcat.util.http.Parameters.processParameters', () => `リクエストパラメータ数が上限に近づいています(現在: ${900 + Math.floor(rand() * 90)})`],
  ['com.example.pos.service.SessionMonitor.check', () => `セッション数が閾値を超えています(現在: ${400 + Math.floor(rand() * 100)} / 500)`],
  ['com.zaxxer.hikari.pool.HikariPool.getConnection', () => `コネクション取得に時間がかかっています(${500 + Math.floor(rand() * 1500)} ms)`],
]

const errorDefs = [
  {
    logger: 'com.example.pos.web.OrderServlet.doPost',
    message: 'java.lang.NullPointerException',
    stack: [
      'java.lang.NullPointerException: Cannot invoke "com.example.pos.model.Order.getItems()" because "order" is null',
      '\tat com.example.pos.web.OrderServlet.doPost(OrderServlet.java:123)',
      '\tat javax.servlet.http.HttpServlet.service(HttpServlet.java:661)',
      '\tat javax.servlet.http.HttpServlet.service(HttpServlet.java:742)',
      '\tat org.apache.catalina.core.ApplicationFilterChain.internalDoFilter(ApplicationFilterChain.java:231)',
      '\tat org.apache.catalina.core.ApplicationFilterChain.doFilter(ApplicationFilterChain.java:166)',
      '\tat com.example.pos.filter.RequestLoggingFilter.doFilter(RequestLoggingFilter.java:45)',
    ],
    weight: 8,
  },
  {
    logger: 'com.example.pos.web.PaymentServlet.doPost',
    message: 'com.example.pos.exception.PaymentException: 決済処理に失敗しました',
    stack: [
      'com.example.pos.exception.PaymentException: 決済処理に失敗しました code=E4002',
      '\tat com.example.pos.service.PaymentService.confirm(PaymentService.java:88)',
      '\tat com.example.pos.web.PaymentServlet.doPost(PaymentServlet.java:54)',
      'Caused by: java.net.SocketTimeoutException: Read timed out',
      '\tat java.base/java.net.SocketInputStream.socketRead0(Native Method)',
    ],
    weight: 4,
  },
  {
    logger: 'com.example.pos.dao.OrderDao.insert',
    message: 'org.springframework.dao.DeadlockLoserDataAccessException が発生しました',
    stack: [
      'org.springframework.dao.DeadlockLoserDataAccessException: PreparedStatementCallback; SQL [INSERT INTO ORDERS ...]',
      '\tat org.springframework.jdbc.support.SQLErrorCodeSQLExceptionTranslator.doTranslate(SQLErrorCodeSQLExceptionTranslator.java:267)',
      '\tat com.example.pos.dao.OrderDao.insert(OrderDao.java:210)',
    ],
    weight: 2,
  },
  {
    logger: 'com.example.pos.dao.ReportDao.aggregate',
    message: 'java.sql.SQLTimeoutException: クエリがタイムアウトしました',
    stack: [
      'java.sql.SQLTimeoutException: ORA-01013: user requested cancel of current operation',
      '\tat oracle.jdbc.driver.T4CTTIfun.receive(T4CTTIfun.java:550)',
      '\tat com.example.pos.dao.ReportDao.aggregate(ReportDao.java:77)',
    ],
    weight: 1,
  },
  {
    logger: 'com.example.pos.service.InventoryService.reserve',
    message: 'com.example.pos.exception.StockNotEnoughException: 在庫が不足しています',
    stack: [
      'com.example.pos.exception.StockNotEnoughException: 在庫が不足しています itemCode=ITEM-0042',
      '\tat com.example.pos.service.InventoryService.reserve(InventoryService.java:132)',
    ],
    weight: 2,
  },
]
const weightedErrors = errorDefs.flatMap((d) => Array(d.weight).fill(d))

const N_APP = 6000
for (let i = 0; i < N_APP; i++) {
  const progress = i / N_APP
  const ts = Math.floor(START + (END - START) * progress + rand() * 1500)
  const thread = pick(threads)
  const r = rand()
  // 9時前後にエラーの山を作る
  const nearPeak = Math.abs(progress - 0.5) < 0.1
  if (r < (nearPeak ? 0.035 : 0.008)) {
    const def = pick(weightedErrors)
    appLines.push(`${juliDate(ts)} SEVERE [${thread}] ${def.logger} ${def.message}`)
    appLines.push(...def.stack)
  } else if (r < 0.03) {
    const [logger, msg] = pick(warnTemplates)
    appLines.push(`${juliDate(ts)} WARNING [${thread}] ${logger} ${msg()}`)
  } else if (r < 0.16) {
    const [logger, msg] = pick(debugTemplates)
    appLines.push(`${juliDate(ts)} FINE [${thread}] ${logger} ${msg()}`)
  } else {
    const [logger, msg] = pick(infoTemplates)
    appLines.push(`${juliDate(ts)} INFO [${thread}] ${logger} ${msg()}`)
  }
}
writeFileSync(join(outDir, 'catalina.out'), appLines.join('\n') + '\n')

// ===== localhost_access_log (combined + %D ミリ秒) =====
const uris = [
  { uri: '/pos/order/search', base: 1200, slow: 8000, weight: 20 },
  { uri: '/pos/customer/list', base: 900, slow: 6000, weight: 12 },
  { uri: '/pos/inventory/check', base: 700, slow: 4000, weight: 15 },
  { uri: '/pos/payment/confirm', base: 600, slow: 3400, weight: 10 },
  { uri: '/pos/report/sales/monthly', base: 2800, slow: 12000, weight: 3 },
  { uri: '/pos/login', base: 150, slow: 800, weight: 8 },
  { uri: '/pos/', base: 80, slow: 300, weight: 15 },
  { uri: '/pos/static/app.js', base: 20, slow: 100, weight: 25 },
]
const weightedUris = uris.flatMap((u) => Array(u.weight).fill(u))
const hosts = ['192.168.1.10', '192.168.1.11', '192.168.1.24', '10.0.2.15', '10.0.2.31']
const agents = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  'Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15',
  'POS-Terminal/2.4',
]

const accessLines = []
const N_ACCESS = 12000
for (let i = 0; i < N_ACCESS; i++) {
  const progress = i / N_ACCESS
  const ts = Math.floor(START + (END - START) * progress + rand() * 1500)
  const u = pick(weightedUris)
  const method = u.uri.includes('confirm') || u.uri === '/pos/login' ? 'POST' : 'GET'
  const nearPeak = Math.abs(progress - 0.5) < 0.1
  const r = rand()
  let status = 200
  if (r < (nearPeak ? 0.03 : 0.006)) status = 500
  else if (r < (nearPeak ? 0.045 : 0.018)) status = pick([404, 400, 403])
  else if (r < 0.06) status = 304
  const slowHit = rand() < 0.04
  const time = Math.floor(
    (slowHit ? u.slow : u.base) * (0.6 + rand() * 0.8) + (status === 500 ? 1500 : 0),
  )
  const bytes = status === 304 ? '-' : String(Math.floor(200 + rand() * 42000))
  const query = u.uri.includes('search') ? `?keyword=ITEM-${pad(Math.floor(rand() * 9999), 4)}` : ''
  accessLines.push(
    `${pick(hosts)} - ${rand() < 0.3 ? pick(['admin', 'cashier01', '-']) : '-'} [${accessDate(ts)}] ` +
      `"${method} ${u.uri}${query} HTTP/1.1" ${status} ${bytes} ` +
      `"http://pos-app-srv01/pos/" "${pick(agents)}" ${time}`,
  )
}
writeFileSync(join(outDir, 'localhost_access_log.2024-05-15.txt'), accessLines.join('\n') + '\n')

console.log(`generated: ${appLines.length} app lines, ${accessLines.length} access lines -> ${outDir}`)
