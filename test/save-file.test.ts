import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { saveFile } from '../src/main/save-file.ts'

test('kayıt: yeni metin eskisinin yerini tek seferde alır, arkada yarım dosya kalmaz', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'save-')), f = path.join(dir, 'a.json')
  saveFile(f, '{"a":1}'); saveFile(f, '{"a":2}'); assert.equal(fs.readFileSync(f, 'utf8'), '{"a":2}'); assert.deepEqual(fs.readdirSync(dir), ['a.json'])
  const w = t.mock.method(fs, 'writeFileSync'); saveFile(f, '{"a":3}'); assert.deepEqual(w.mock.calls[0]!.arguments[2], { flush: true }, 'yer değiştirmeden önce diske iner')
})
test('kayıt: eski dosyanın yerine geçilemezse (virüs programı tutuyorsa) üstüne yazılır; disk doluysa eski dosyaya dokunulmaz', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'save-')), f = path.join(dir, 'a.json'); saveFile(f, 'eski')
  const m = t.mock.method(fs, 'renameSync', () => { throw Object.assign(new Error('EPERM'), { code: 'EPERM' }) }); saveFile(f, 'yeni'); m.mock.restore()
  assert.equal(fs.readFileSync(f, 'utf8'), 'yeni'); assert.deepEqual(fs.readdirSync(dir), ['a.json'])
  const full = t.mock.method(fs, 'writeFileSync', () => { throw new Error('ENOSPC') }); assert.throws(() => saveFile(f, 'x')); full.mock.restore(); assert.equal(fs.readFileSync(f, 'utf8'), 'yeni')
})
test('kayıt: ayarlar, arama sayacı ve fiyatlar yarım kalabilecek şekilde yazılmaz', () => {
  for (const f of ['trade', 'scout', 'prices', 'data']) assert.ok(!/fs\.writeFileSync\(/.test(fs.readFileSync(`src/main/${f}.ts`, 'utf8')), f)
  assert.ok(fs.readFileSync('src/main/main.ts', 'utf8').includes('saveFile(configFile()'))
})
