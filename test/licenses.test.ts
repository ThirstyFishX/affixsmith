import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const read = (f: string) => fs.readFileSync(f, 'utf8')
const notices = read('THIRD-PARTY-NOTICES.md')
const lock = (JSON.parse(read('package-lock.json')) as { packages: Record<string, { license?: string; dev?: boolean }> }).packages
const name = (p: string) => p.slice(p.lastIndexOf('node_modules/') + 13)

test('pakete giren her paket: lisansı serbest kullanıma açık ve bildirimlerde adı geçiyor', () => {
  const shipped = Object.entries(lock).filter(([p, v]) => p && !v.dev)
  assert.ok(shipped.length > 2)
  for (const [p, v] of shipped) {
    assert.ok(['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0'].includes(v.license ?? ''), `${name(p)}: ${v.license}`)
    assert.ok(notices.includes(name(p).startsWith('@koromix/koffi-') ? 'koffi' : name(p)), `${name(p)} bildirimlerde yok`)
  }
  // Derlemede uygulamanın içine karışanlar kilit dosyasında geliştirme paketi sayılır
  for (const n of ['preact', 'tesseract.js-core', '@tesseract.js-data/eng', '@tesseract.js-data/tur', 'electron']) { assert.ok(notices.includes(n), n); assert.ok(['MIT', 'Apache-2.0'].includes(lock[`node_modules/${n}`]?.license ?? ''), n) }
})

test('uygulamanın içine yalnızca bilinen paketler karışır', () => {
  const known = new Set(['electron', 'koffi', 'uiohook-napi', 'preact', 'tesseract.js-core'])
  const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : [])
  for (const f of walk('src')) for (const m of read(f).matchAll(/(?:from|import|require\()\s*'([^'.][^']*)'/g)) {
    const from = m[1]!
    if (!from.startsWith('node:')) assert.ok(known.has(from.startsWith('@') ? from.split('/').slice(0, 2).join('/') : from.split('/')[0]!), `${f}: ${from}`)
  }
})

test('lisans metinleri uygulamayla birlikte gider', () => {
  const files = (JSON.parse(read('package.json')) as { build: { extraFiles: (string | { from: string })[] } }).build.extraFiles.map((x) => typeof x === 'string' ? x : x.from)
  for (const f of ['LICENSE', 'THIRD-PARTY-NOTICES.md', 'licenses/**/*', 'data/README.md']) assert.ok(files.includes(f), f)
  for (const m of notices.matchAll(/\]\((licenses\/[^)]+)\)/g)) assert.ok(fs.statSync(m[1]!).size > 500, m[1])
  for (const n of ['Leptonica', 'libjpeg', 'libpng', 'LibTIFF', 'libwebp', 'GIFLIB', 'zlib', 'OpenLibm', 'Emscripten']) assert.ok(read('licenses/text-reader.txt').includes(`\n${n}`), n)
  assert.match(read('data/README.md'), /CC BY-NC-SA 3\.0/)
})
