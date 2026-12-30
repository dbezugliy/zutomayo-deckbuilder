import { defineConfig } from 'vite'
// The Android app serves this folder from its assets, so paths must be relative.
export default defineConfig({
  base: './',
  build: { outDir: '../app/src/main/assets/web', emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
})
