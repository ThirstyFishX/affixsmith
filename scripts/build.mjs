import esbuild from 'esbuild'
import fs from 'node:fs'
import { words } from './turkish.mjs'

fs.rmSync('dist', { recursive: true, force: true })
/** A build for yourself while the repository is private: it builds its own craft data, because the published one can't be reached. */
const SOLO = process.env.AFFIXSMITH_SOLO === '1'
const common = { bundle: true, logLevel: 'warning', sourcemap: false }
await Promise.all([
  esbuild.build({ ...common, entryPoints: ['src/main/main.ts'], outfile: 'dist/main.cjs', define: { SOLO: String(SOLO) }, platform: 'node', format: 'cjs', target: 'node20', external: ['electron', 'uiohook-napi', 'koffi'] }),
  esbuild.build({ ...common, entryPoints: ['src/data/update-worker.ts'], outfile: 'dist/update-worker.cjs', platform: 'node', format: 'cjs', target: 'node20' }),
  ...(SOLO ? [esbuild.build({ ...common, entryPoints: ['src/data/solo-worker.ts'], outfile: 'dist/solo-worker.cjs', platform: 'node', format: 'cjs', target: 'node20' })] : []),
  esbuild.build({ ...common, entryPoints: ['src/main/ocr-worker.ts'], outfile: 'dist/ocr-worker.cjs', platform: 'node', format: 'cjs', target: 'node20', minify: true }),
  esbuild.build({ ...common, entryPoints: ['src/main/preload.ts'], outfile: 'dist/preload.cjs', platform: 'node', format: 'cjs', external: ['electron'] }),
  esbuild.build({ ...common, entryPoints: ['src/ui/route-worker.ts'], outfile: 'dist/route-worker.js', platform: 'browser', format: 'iife', target: 'chrome120', minify: true }),
  esbuild.build({ ...common, entryPoints: ['src/ui/stash-worker.ts'], outfile: 'dist/stash-worker.js', platform: 'browser', format: 'iife', target: 'chrome120', minify: true }),
  esbuild.build({ ...common, entryPoints: ['src/ui/army-worker.ts'], outfile: 'dist/army-worker.js', platform: 'browser', format: 'iife', target: 'chrome120', minify: true }),
  esbuild.build({ ...common, entryPoints: ['src/ui/temple-worker.ts'], outfile: 'dist/temple-worker.js', platform: 'browser', format: 'iife', target: 'chrome120', minify: true }),
  esbuild.build({ ...common, entryPoints: ['src/ui/app.tsx'], outfile: 'dist/app.js', platform: 'browser', format: 'iife', target: 'chrome120', jsx: 'automatic', jsxImportSource: 'preact', loader: { '.svg': 'text' }, minify: true }),
])
fs.copyFileSync('assets/icon.ico', 'dist/icon.ico')
for (const f of ['index.html', 'styles.css', 'start.js']) fs.copyFileSync(`src/ui/${f}`, `dist/${f}`)
// The game's words in Turkish; loaded only by a window that shows them
fs.writeFileSync('dist/turkish.js', `globalThis.TURKISH=${JSON.stringify(words())}`)
// The Runeshape reader ships with the app and downloads nothing while it runs
fs.mkdirSync('dist/ocr')
fs.copyFileSync('node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm', 'dist/ocr/reader.wasm')
for (const l of ['eng', 'tur']) fs.copyFileSync(`node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`, `dist/ocr/${l}.gz`)
fs.copyFileSync('node_modules/tesseract.js-core/LICENSE', 'dist/ocr/LICENSE')
console.log(`dist/ is ready${SOLO ? ' (builds its own data)' : ''}`)
