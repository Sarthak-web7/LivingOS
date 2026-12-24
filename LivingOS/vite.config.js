import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv } from 'vite'

// The manifest points at these two scripts by fixed name, so they get no hash.
const fixedNameEntries = new Set(['background', 'content'])
const here = (path) => resolve(import.meta.dirname, path)

// Google Calendar sync needs a Google client of your own (docs/google-calendar.md). With GOOGLE_CLIENT_ID in
// .env.local the built manifest carries it; without one the extension is built with no calendar sync.
function calendarClient(clientId) {
  let outDir
  return {
    name: 'livingos-calendar-client',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      if (!clientId) return
      const manifest = JSON.parse(readFileSync(here('public/manifest.json'), 'utf8'))
      manifest.oauth2 = { client_id: clientId, scopes: ['https://www.googleapis.com/auth/calendar'] }
      writeFileSync(resolve(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), calendarClient(loadEnv(mode, import.meta.dirname, 'GOOGLE_').GOOGLE_CLIENT_ID)],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    license: { fileName: 'third-party-licenses.md' }, // the libraries' notices, which have to ship with their code
    rollupOptions: {
      input: {
        newtab: here('newtab.html'),
        gate: here('gate.html'),
        popup: here('popup.html'),
        background: here('src/background/index.js'),
        content: here('src/content/index.js'),
      },
      output: {
        entryFileNames: (chunk) =>
          fixedNameEntries.has(chunk.name) ? '[name].js' : 'assets/[name]-[hash].js',
      },
    },
  },
}))
