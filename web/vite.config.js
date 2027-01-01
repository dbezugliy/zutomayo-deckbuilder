import { defineConfig } from 'vite'
// The Android app serves this folder from its assets, so paths must be relative.
/** The minifier joins font and font-stretch into a shorthand that no browser accepts, and the text silently loses its style. */
const fontGuard = { name: 'font-guard', generateBundle(_, files) { for (const f of Object.values(files)) if (f.fileName.endsWith('.css')) { const bad = String(f.source).match(/font:[^;}]*\d% [\d.]+(px|cqw|em|vw)[^;}]*/g); if (bad) this.error('Broken font shorthand in the built CSS: ' + bad.join(' | ')) } } }
export default defineConfig({
  plugins: [fontGuard],
  // The rulebook reads its text from the skill, which sits outside this folder.
  server: { fs: { allow: ['..'] } },
  base: './',
  build: { outDir: '../app/src/main/assets/web', emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
})
