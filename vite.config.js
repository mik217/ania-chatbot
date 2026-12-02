import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// base: './' – zbudowana strona działa z dowolnego folderu i na GitHub Pages
// Dwie strony: index.html (Ania) i atak.html (Tester ataków – drugi projekt)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, 'index.html'), atak: resolve(import.meta.dirname, 'atak.html') },
    },
  },
  test: { environment: 'node' },
})
