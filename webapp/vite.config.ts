import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Writes /sw.js with the list of files the app needs without a network:
 * everything but the 3D opening and other files marked as extra, which are
 * kept after their first use.
 */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const extra = /(^|\/)(opening|three|sql-wasm|sql)[-.]/i
      const files = Object.values(bundle)
        .filter((item) => !item.fileName.endsWith('.map') && !extra.test(item.fileName) && !fromOpening(item))
        .map((item) => `/${item.fileName}`)
      const list = [...new Set([...files, '/index.html', '/manifest.json', '/logo.png', '/favicon.png'])].sort()
      const version = createHash('sha256')
      for (const item of Object.values(bundle)) version.update(item.fileName).update(item.type === 'chunk' ? item.code : item.source)
      const source = readFileSync(new URL('src/worker/sw.js', import.meta.url), 'utf8')
        .replace('__PRECACHE__', JSON.stringify(list))
        .replace('__VERSION__', version.digest('hex').slice(0, 12))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

const fromOpening = (item: object) => {
  const names = [
    ...('originalFileNames' in item ? (item.originalFileNames as string[]) : []),
    ...('moduleIds' in item ? (item.moduleIds as string[]).slice(-1) : []),
  ]
  return names.some((name) => name.replaceAll('\\', '/').includes('screens/opening/') && !name.endsWith('credits.ts'))
}

export default defineConfig({
  plugins: [react(), serviceWorker()],
  build: {
    // Safari 16.4, the first iPhone version that installs web apps with a worker.
    target: ['es2022', 'safari16.4', 'chrome111', 'firefox115'],
    assetsInlineLimit: 1024,
    chunkSizeWarningLimit: 900,
  },
  // The nutrition data lives next to this folder and is shared with the Android app.
  server: { port: 5173, fs: { allow: ['..'] }, proxy: { '/api': 'http://localhost:8787' } },
  preview: { port: 4173 },
})
