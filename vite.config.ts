import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // GitHub Pages のプロジェクトページ(https://<user>.github.io/TomcatLogViewer/)配信用
  base: '/TomcatLogViewer/',
  plugins: [react()],
})
