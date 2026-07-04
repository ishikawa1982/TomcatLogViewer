/** ファイル選択ダイアログを開いてログファイルを渡す */
export function pickLogFiles(onFiles: (files: File[]) => void): void {
  const input = document.createElement('input')
  input.type = 'file'
  input.multiple = true
  input.onchange = () => {
    if (input.files && input.files.length > 0) onFiles([...input.files])
  }
  input.click()
}

const SAMPLE_FILES = ['catalina.out', 'localhost_access_log.2024-05-15.txt']

/** 同梱のサンプルログを取得して File として渡す */
export async function loadSampleData(onFiles: (files: File[]) => void): Promise<void> {
  const files = await Promise.all(
    SAMPLE_FILES.map(async (name) => {
      const res = await fetch(`${import.meta.env.BASE_URL}sample-logs/${name}`)
      if (!res.ok) throw new Error(`サンプルの取得に失敗しました: ${name}`)
      const blob = await res.blob()
      return new File([blob], name, { type: 'text/plain' })
    }),
  )
  onFiles(files)
}
