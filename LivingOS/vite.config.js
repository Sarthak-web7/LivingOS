import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// The manifest points at these two scripts by fixed name, so they get no hash.
const fixedNameEntries = new Set(['background', 'content'])
const here = (path) => resolve(import.meta.dirname, path)

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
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
})
