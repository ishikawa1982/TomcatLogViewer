import { Header } from './components/Header'
import { Sidebar } from './components/Sidebar'
import { FilterBar } from './components/FilterBar'
import { StatTiles } from './components/StatTiles'
import { LevelDonut } from './components/LevelDonut'
import { ErrorTrend } from './components/ErrorTrend'
import { LogTable } from './components/LogTable'
import { LogDetail } from './components/LogDetail'
import { ErrorRanking } from './components/ErrorRanking'
import { AccessPanel } from './components/AccessPanel'
import { SlowRequests } from './components/SlowRequests'
import { UploadDropzone } from './components/UploadDropzone'
import { useDashboardData } from './useDashboardData'
import { useStore } from './store'
import { fmtInt } from './format'

export default function App() {
  const data = useDashboardData()
  const files = useStore((s) => s.files)
  const uploading = useStore((s) => s.uploading)

  const empty = files.length === 0
  const unparsedTotal = files.reduce((s, f) => s + f.unparsedLines, 0)
  const parsedTotal = files.reduce(
    (s, f) => s + f.entries.length + f.accessEntries.length,
    0,
  )

  return (
    <div className="app">
      <Header />
      <Sidebar />
      <main className="main">
        {empty ? (
          <>
            <UploadDropzone />
            {uploading.length > 0 && (
              <p className="card__note" style={{ marginTop: 12 }}>
                解析中… サイドバーで進捗を確認できます
              </p>
            )}
          </>
        ) : (
          <>
            <FilterBar appFiles={data.appFiles} />
            {unparsedTotal > 0 && unparsedTotal > parsedTotal * 0.1 && (
              <div className="warn-banner">
                解析できなかった行が {fmtInt(unparsedTotal)} 行あります。未対応のログ形式が含まれている可能性があります。
              </div>
            )}
            <div className="dash">
              <StatTiles total={data.filteredEntries.length} counts={data.levelCounts} />
              <LevelDonut counts={data.levelCounts} total={data.filteredEntries.length} />
              <ErrorTrend buckets={data.errorTrend.buckets} bucketMs={data.errorTrend.bucketMs} />
              <LogTable entries={data.filteredEntries} />
              <LogDetail />
              <ErrorRanking groups={data.errorRanking} />
              <AccessPanel
                summary={data.accessSummary}
                buckets={data.accessTrend}
                hasAccessLog={data.hasAccessLog}
              />
              <SlowRequests
                slowUris={data.slowUris}
                hasAccessLog={data.hasAccessLog}
                hasResponseTime={data.accessHasResponseTime}
              />
            </div>
          </>
        )}
      </main>
    </div>
  )
}
