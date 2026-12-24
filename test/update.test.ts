import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { newer } from '../src/core/brand.ts'
import type { Dataset } from '../src/core/types.ts'
import { SCHEMA } from '../src/data/build.ts'
import { accept, readVersion, sha256 } from '../src/data/remote.ts'

const ds: Dataset = JSON.parse(fs.readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8'))
const pack = (d: Dataset) => { const b = gzipSync(JSON.stringify(d)); return [b, sha256(b)] as const }

test('yeni veri yalnızca sağlaması tutuyor, biçimi doğru ve eksiksizse kabul edilir', () => {
  const [same, hash] = pack({ ...ds, builtAt: '2030-01-01T00:00:00.000Z' })
  assert.equal(accept(ds, same, hash).changes, null, 'yalnızca tarihi yeni olan veri haber verilmez')
  assert.throws(() => accept(ds, same, hash.replace(/^./, (c) => (c === '0' ? '1' : '0'))), /checksum/)
  const [next, h2] = pack({ ...ds, gameVersion: '9.9.9' }); assert.equal(accept(ds, next, h2).changes?.version, '9.9.9')
  const [other, h3] = pack({ ...ds, schema: SCHEMA + 1 }); assert.throws(() => accept(ds, other, h3), /format/)
  const [half, h4] = pack({ ...ds, mods: ds.mods.slice(0, 900) }); assert.throws(() => accept(ds, half, h4), /incomplete/)
  const junk = Buffer.from('<html>404</html>'); assert.throws(() => accept(ds, junk, sha256(junk)))
})
test('sürüm dosyası: beklenmeyen içerik kullanılmaz', () => {
  const good = { schema: SCHEMA, builtAt: ds.builtAt, gameVersion: '1.0', sha256: 'a'.repeat(64), app: '1.2.3' }
  assert.deepEqual(readVersion(JSON.stringify({ ...good, made: 2 })), { ...good, made: 2 }); assert.deepEqual(readVersion(JSON.stringify(good)), { ...good, made: 0 }, 'numarasız dosya eski kodundur')
  assert.equal(readVersion(JSON.stringify({ ...good, app: 'https://evil.example' })).app, null)
  for (const bad of [{ ...good, schema: SCHEMA + 1 }, { ...good, sha256: 'x' }, { ...good, builtAt: 'dün' }, {}]) assert.throws(() => readVersion(JSON.stringify(bad)))
  assert.throws(() => readVersion('<html>'))
  assert.ok(newer('0.13.0', '0.12.9')); assert.ok(newer('1.0.0', '0.99.0')); assert.ok(newer('0.10.0', '0.9.1')); assert.ok(!newer('0.13.0', '0.13.0')); assert.ok(!newer('0.12.0', '0.13.0'))
})
