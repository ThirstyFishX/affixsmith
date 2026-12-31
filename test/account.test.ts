import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { OFFICIAL } from '../src/main/site.ts'

test('giriş yok sayfası: yalnız bilinen üç adres tarayıcıda açılır, uygulama onlara gitmez', () => {
  assert.deepEqual(Object.values(OFFICIAL).map((u) => new URL(u).host), ['pathofexile2.com', 'www.pathofexile.com', 'www.pathofexile.com'])
  const main = fs.readFileSync('src/main/main.ts', 'utf8'), all = [...main.matchAll(/OFFICIAL/g)].length
  assert.match(main, /Object\.hasOwn\(OFFICIAL, page\)\) void shell\.openExternal\(OFFICIAL\[page as Official\]\)/); assert.equal(all, 3)
  const ui = fs.readFileSync('src/ui/account.tsx', 'utf8'); assert.doesNotMatch(ui, /<input|password=|type="password"/, 'giriş alanı yok'); for (const k of Object.keys(OFFICIAL)) assert.ok(ui.includes(`to="${k}"`), k)
})
