import { defineConfig } from 'vite'
// The Android app serves this folder from its assets, so paths must be relative.
export default defineConfig({
  // The rulebook reads its text from the skill, which sits outside this folder.
  server: { fs: { allow: ['..'] } },
  base: './',
  build: { outDir: '../app/src/main/assets/web', emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
})
