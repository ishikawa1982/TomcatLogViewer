import { create } from 'zustand'
import type {
  LogEntry,
  LogLevel,
  ParsedFile,
  WorkerRequest,
  WorkerResponse,
} from './types'

/** 期間フィルター: 'all' または「データ末尾から遡る時間数」 */
export type PeriodFilter = 'all' | 1 | 3 | 6 | 12 | 24

/** 表示画面: ダッシュボード / 一覧特化のログ検索 */
export type View = 'dashboard' | 'search'

export interface UploadingFile {
  id: string
  name: string
  progress: number // 0..1
  error?: string
}

interface AppState {
  view: View
  files: ParsedFile[]
  uploading: UploadingFile[]
  /** フィルター: 対象アプリログファイル('all' = 全アプリログ) */
  fileFilter: string | 'all'
  period: PeriodFilter
  levelFilter: LogLevel | 'all'
  keyword: string
  /** 詳細パネルに表示中のエントリ */
  selectedEntry: LogEntry | null
  pageSize: 10 | 50 | 100
  page: number

  setView: (v: View) => void
  addFiles: (files: File[]) => void
  removeFile: (id: string) => void
  setFileFilter: (v: string | 'all') => void
  setPeriod: (v: PeriodFilter) => void
  setLevelFilter: (v: LogLevel | 'all') => void
  setKeyword: (v: string) => void
  selectEntry: (e: LogEntry | null) => void
  setPageSize: (n: 10 | 50 | 100) => void
  setPage: (n: number) => void
  clearFilters: () => void
}

let worker: Worker | null = null
let nextFileId = 1

function getWorker(handle: (msg: WorkerResponse) => void): Worker {
  if (!worker) {
    worker = new Worker(new URL('./parser/parser.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => handle(e.data)
  }
  return worker
}

export const useStore = create<AppState>((set, get) => {
  const handleWorkerMessage = (msg: WorkerResponse) => {
    if (msg.type === 'progress') {
      set({
        uploading: get().uploading.map((u) =>
          u.id === msg.fileId
            ? { ...u, progress: msg.totalBytes > 0 ? msg.bytesRead / msg.totalBytes : 0 }
            : u,
        ),
      })
    } else if (msg.type === 'done') {
      const state = get()
      const files = [...state.files, msg.file]
      set({
        files,
        uploading: state.uploading.filter((u) => u.id !== msg.fileId),
        // 最初のアプリログが来たらそれを選択状態にする
        fileFilter:
          state.fileFilter === 'all' && msg.file.kind === 'app' && !state.files.some((f) => f.kind === 'app')
            ? msg.file.id
            : state.fileFilter,
        page: 1,
      })
    } else {
      set({
        uploading: get().uploading.map((u) =>
          u.id === msg.fileId ? { ...u, error: msg.message } : u,
        ),
      })
    }
  }

  return {
    view: 'dashboard',
    files: [],
    uploading: [],
    fileFilter: 'all',
    period: 'all',
    levelFilter: 'all',
    keyword: '',
    selectedEntry: null,
    pageSize: 10,
    page: 1,

    setView: (v) => set({ view: v }),

    addFiles: (files) => {
      const w = getWorker(handleWorkerMessage)
      const newUploads: UploadingFile[] = []
      for (const file of files) {
        const id = `f${nextFileId++}`
        newUploads.push({ id, name: file.name, progress: 0 })
        w.postMessage({ fileId: id, file } satisfies WorkerRequest)
      }
      set({ uploading: [...get().uploading, ...newUploads] })
    },

    removeFile: (id) => {
      const state = get()
      set({
        files: state.files.filter((f) => f.id !== id),
        fileFilter: state.fileFilter === id ? 'all' : state.fileFilter,
        selectedEntry: null,
        uploading: state.uploading.filter((u) => u.id !== id),
        page: 1,
      })
    },

    setFileFilter: (v) => set({ fileFilter: v, page: 1, selectedEntry: null }),
    setPeriod: (v) => set({ period: v, page: 1 }),
    setLevelFilter: (v) => set({ levelFilter: v, page: 1 }),
    setKeyword: (v) => set({ keyword: v, page: 1 }),
    selectEntry: (e) => set({ selectedEntry: e }),
    setPageSize: (n) => set({ pageSize: n, page: 1 }),
    setPage: (n) => set({ page: n }),
    clearFilters: () =>
      set({ period: 'all', levelFilter: 'all', keyword: '', page: 1 }),
  }
})
