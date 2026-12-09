import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

/** Every file under `dir`, as posix paths relative to `dir`. */
function listFiles(dir: string, prefix = ''): string[] {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listFiles(path.join(dir, e.name), `${prefix}${e.name}/`) : [`${prefix}${e.name}`],
  )
}

/**
 * Fills the placeholders of public/sw.js after the build:
 * __BUILD_ID__  hash of index.html + every built asset name (changes on every deploy, so browsers
 *               see a new service worker and offer "Reload")
 * __DATA_ID__   hash of public/pyq/index.json (changes when the question bank is rebuilt)
 * PRECACHE      the app shell: index.html, all built JS/CSS chunks, icons, manifest
 */
function pwaServiceWorker(): Plugin {
  let outDir = 'dist'
  let publicDir = 'public'
  return {
    name: 'rrb-pwa-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
      publicDir = config.publicDir || 'public'
    },
    closeBundle() {
      const sw = path.resolve(outDir, 'sw.js')
      if (!fs.existsSync(sw)) return
      const assets = listFiles(path.resolve(outDir, 'assets')).map((f) => `assets/${f}`)
      const shell = [
        './',
        'index.html',
        'manifest.webmanifest',
        'favicon.svg',
        ...listFiles(path.resolve(outDir, 'icons')).map((f) => `icons/${f}`),
        ...assets,
      ]
      const index = path.resolve(outDir, 'index.html')
      const buildId = createHash('sha1')
        .update(fs.readFileSync(sw)) // the worker itself: a logic change also refreshes the shell cache
        .update(fs.existsSync(index) ? fs.readFileSync(index) : '')
        .update(assets.join('|'))
        .digest('hex')
        .slice(0, 10)
      const pyqIndex = path.resolve(publicDir, 'pyq', 'index.json')
      const dataId = fs.existsSync(pyqIndex)
        ? createHash('sha1').update(fs.readFileSync(pyqIndex)).digest('hex').slice(0, 10)
        : 'none'
      const src = fs
        .readFileSync(sw, 'utf8')
        .replace('__BUILD_ID__', buildId)
        .replace('__DATA_ID__', dataId)
        .replace('/*__PRECACHE__*/ []', JSON.stringify(shell))
      fs.writeFileSync(sw, src)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), pwaServiceWorker()],
})
