import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { OFFICIAL } from '../src/main/site.ts'

test('giriş yok sayfası: yalnız bilinen dört adres tarayıcıda açılır, uygulama onlara gitmez', () => {
  assert.deepEqual(Object.values(OFFICIAL).map((u) => new URL(u).host), ['pathofexile2.com', 'www.pathofexile.com', 'www.pathofexile.com', 'github.com'])
  const main = fs.readFileSync('src/main/main.ts', 'utf8'), all = [...main.matchAll(/OFFICIAL/g)].length
  assert.match(main, /Object\.hasOwn\(OFFICIAL, page\)\) void shell\.openExternal\(OFFICIAL\[page as Official\]\)/); assert.equal(all, 3)
  const ui = fs.readFileSync('src/ui/account.tsx', 'utf8'); assert.doesNotMatch(ui, /<input|password=|type="password"/, 'giriş alanı yok'); for (const k of Object.keys(OFFICIAL)) if (k !== 'plus') assert.ok(ui.includes(`to="${k}"`), k)
})
test("Plus+'a geç: ayrı programın kurulumu yalnız üç onaydan sonra, basınca başlar; burada giriş yok, sorumluluk açıkça yazar", () => {
  assert.equal(OFFICIAL.plus, 'https://github.com/ThirstyFishX/affixsmith-plus')
  const ui = fs.readFileSync('src/ui/plus-offer.tsx', 'utf8'); assert.match(ui, /useState\(\[false, false, false\]\), yes = boxes\.every\(Boolean\)/); assert.match(ui, /if \(!yes \|\| busy\) return;/); assert.match(ui, /disabled=\{!yes \|\| busy\} onClick=\{\(\) => void go\(\)\}/); assert.equal(ui.match(/plusSwitch\(/g)!.length, 1)
  assert.doesNotMatch(ui, /type="(password|text)"|<textarea|fetch\(|ban-free|100%/); assert.match(ui, /Your account is at risk/); assert.match(ui, /You are responsible for what happens to your account/); assert.doesNotMatch(ui, /need a key|invited|Bir anahtar gerekir/); assert.match(fs.readFileSync('src/ui/app.tsx', 'utf8'), /<PlusOffer more=\{plus\} \/>/)
})
