import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// Scripts the manifest points at by fixed name (no hash).
const fixedNameEntries = new Set(['background', 'content'])

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(import.meta.dirname, 'popup.html'),
        options: resolve(import.meta.dirname, 'options.html'),
        background: resolve(import.meta.dirname, 'src/background/index.js'),
        content: resolve(import.meta.dirname, 'src/content/index.js'),
      },
      output: {
        entryFileNames: (chunk) =>
          fixedNameEntries.has(chunk.name) ? '[name].js' : 'assets/[name]-[hash].js',
      },
    },
  },
})
