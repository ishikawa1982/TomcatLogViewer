import { useState } from 'react'
import { useStore } from '../store'
import { loadSampleData, pickLogFiles } from '../upload'

export function UploadDropzone() {
  const addFiles = useStore((s) => s.addFiles)
  const [over, setOver] = useState(false)
  const [sampleError, setSampleError] = useState<string | null>(null)

  return (
    <div
      className={`dropzone ${over ? 'dropzone--over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        if (e.dataTransfer.files.length > 0) addFiles([...e.dataTransfer.files])
      }}
    >
      <p className="dropzone__title">ログファイルをドラッグ&ドロップ</p>
      <p className="dropzone__hint">
        catalina.out などのアプリログ、localhost_access_log などのアクセスログに対応しています。
        <br />
        ファイルはブラウザ内で解析され、外部には送信されません。
      </p>
      <div className="dropzone__actions">
        <button className="btn btn--primary" onClick={() => pickLogFiles(addFiles)}>
          ファイルを選択
        </button>
        <button
          className="btn"
          onClick={() => {
            setSampleError(null)
            loadSampleData(addFiles).catch((e) =>
              setSampleError(e instanceof Error ? e.message : String(e)),
            )
          }}
        >
          サンプルデータを読み込む
        </button>
      </div>
      {sampleError && (
        <p style={{ color: 'var(--error)', fontSize: 12, marginTop: 12 }}>{sampleError}</p>
      )}
    </div>
  )
}
