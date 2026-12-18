import esbuild from 'esbuild'
import fs from 'node:fs'

fs.rmSync('dist', { recursive: true, force: true })
const common = { bundle: true, logLevel: 'warning', sourcemap: false }
await Promise.all([
  esbuild.build({ ...common, entryPoints: ['src/main/main.ts'], outfile: 'dist/main.cjs', platform: 'node', format: 'cjs', target: 'node20', external: ['electron', 'uiohook-napi', 'koffi'] }),
  esbuild.build({ ...common, entryPoints: ['src/data/update-worker.ts'], outfile: 'dist/update-worker.cjs', platform: 'node', format: 'cjs', target: 'node20' }),
  esbuild.build({ ...common, entryPoints: ['src/main/ocr-worker.ts'], outfile: 'dist/ocr-worker.cjs', platform: 'node', format: 'cjs', target: 'node20', minify: true }),
  esbuild.build({ ...common, entryPoints: ['src/main/preload.ts'], outfile: 'dist/preload.cjs', platform: 'node', format: 'cjs', external: ['electron'] }),
  esbuild.build({ ...common, entryPoints: ['src/ui/route-worker.ts'], outfile: 'dist/route-worker.js', platform: 'browser', format: 'iife', target: 'chrome120', minify: true }),
  esbuild.build({ ...common, entryPoints: ['src/ui/app.tsx'], outfile: 'dist/app.js', platform: 'browser', format: 'iife', target: 'chrome120', jsx: 'automatic', jsxImportSource: 'preact', loader: { '.svg': 'text' }, minify: true }),
])
fs.copyFileSync('assets/icon.ico', 'dist/icon.ico')
for (const f of ['index.html', 'styles.css']) fs.copyFileSync(`src/ui/${f}`, `dist/${f}`)
// The Runeshape reader ships with the app and downloads nothing while it runs
fs.mkdirSync('dist/ocr')
fs.copyFileSync('node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm', 'dist/ocr/reader.wasm')
fs.copyFileSync('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'dist/ocr/eng.gz')
fs.copyFileSync('node_modules/tesseract.js-core/LICENSE', 'dist/ocr/LICENSE')
console.log('dist/ is ready')
