import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { FORM, reportOf, type About } from '../src/main/report.ts'
import { MAX_URL } from '../src/main/site.ts'
import * as S from './samples.ts'

const about: About = { version: '1.2.3', setup: true, data: '1.0.0.5.3', lang: 'tr', terms: 'en', game: 'tr' }, OWN = '1.2.3 (setup), game data 1.0.0.5.3, app tr, terms en, game tr'
const asked = (url: string) => Object.fromEntries(new URL(url).searchParams)

test('sorun bildir: formda sürüm ile item hazır gelir, metin yolda bozulmaz', () => {
  for (const [name, item] of [['ROBE', S.ROBE], ['SCREAM', S.SCREAM], ['WAND_REAL', S.WAND_REAL], ['Gem', 'Rarity: Gem\r\nFrost Bomb\r\n--------\r\nLevel: 14 & 100% + 5 # “x” ışık']] as const) {
    const r = reportOf(about, item), plain = item.replace(/\r/g, '').trim()
    assert.ok(r.url.startsWith('https://github.com/ThirstyFishX/affixsmith/issues/new?template=bug.yml&'), name); assert.ok(!r.cut && r.url.length <= MAX_URL, `${name}: ${r.url.length}`)
    assert.deepEqual(asked(r.url), { template: 'bug.yml', version: OWN, item: plain }); assert.equal(r.text, `${OWN}\n\n${plain}`)
  }
  assert.deepEqual(asked(reportOf({ ...about, setup: false }, null).url), { template: 'bug.yml', version: OWN.replace('setup', 'zip') })
})
test('sorun bildir: altı modlu, runelu bir Rare sığar; sığmayan item yarım gitmez, kullanıcıya söylenir', () => {
  const mods = Array.from({ length: 6 }, (_, i) => `{ ${i < 3 ? 'Prefix' : 'Suffix'} Modifier "Unassailable" (Tier: ${i + 1}) — Defences, Energy Shield }\r\n${100 + i}(92-1${i}0)% increased Armour and Energy Shield`)
  const big = ['Item Class: Body Armours', 'Rarity: Rare', 'Grim Carapace', 'Sacramental Robe', '--------', 'Quality: +20% (augmented)', 'Armour: 512 (augmented)', 'Energy Shield: 684 (augmented)', '--------', 'Requires: Level 75, 121 Str, 121 Int', '--------', 'Sockets: S S ', '--------', 'Item Level: 82', '--------', '18% increased Armour and Energy Shield (rune)', '+12% to Fire Resistance (rune)', '--------', ...mods, '--------', 'Corrupted'].join('\r\n')
  const r = reportOf(about, big); assert.ok(!r.cut, String(r.url.length))
  const long = `${S.ROBE}\r\n${'ışık '.repeat(200)}`, c = reportOf(about, long)
  assert.ok(c.cut); assert.deepEqual(asked(c.url), { template: 'bug.yml', version: OWN }); assert.ok(c.text.includes('ışık '.repeat(199)), 'kutuda tamamı durur, oradan yapıştırılır')
})
test('sorun bildir: item olmayan bir metin ne kutuya ne adrese girer', () => {
  for (const x of ['my password', 'user: a\npass: b\n--------\nx', 'x Item Class: Rings', 42, null, undefined, { toString: () => 'Item Class: Rings' }]) { const r = reportOf(about, x); assert.equal(r.text, OWN); assert.equal(asked(r.url).item, undefined) }
  assert.match(reportOf({ ...about, data: 'x&item=evil' }, null).text, /game data unknown/)
  const app = fs.readFileSync('src/ui/app.tsx', 'utf8'); assert.deepEqual(app.match(/^.*seen\.current = .*$/gm)?.map((l) => l.trim()), ["if (r.ok || r.why === 'unsupported') seen.current = text", 'if (text) seen.current = text // read as an item or a thing before'])
  // The second one is an item called back from the row of the last ones: its text comes from tell(), and only what was read gets there
  assert.match(app, /const recall = [^\n]+\n +const text = textOf\(of\)\n/)
  assert.deepEqual(app.match(/\btell\([^;]+;?/g), ['tell(i, text)\n    if (same) setTrials([]);', 'tell(t, text)\n        setPanel(null);', 'tell(again.item, last.current!);'])
  const show = app.slice(app.indexOf('const show = (text: string'), app.indexOf('showText = show')), gone = show.slice(0, show.indexOf('tell(t, text)')); assert.match(gone, /r\.why === 'not-item'\) \{[^\n]+return \}/); assert.match(gone, /else if \(r\.why === 'language'\) setMessage/)
})
test('sorun bildir: yayındaki sürümler formun bu adlarını ister, form onları taşır', () => {
  const form = fs.readFileSync('.github/ISSUE_TEMPLATE/bug.yml', 'utf8'), ids = [...form.matchAll(/^ {4}id: (\w+)$/gm)].map((m) => m[1])
  assert.deepEqual(FORM, { template: 'bug.yml', version: 'version', item: 'item' }); for (const f of [FORM.version, FORM.item]) assert.ok(ids.includes(f), f)
})
test('kural: sorun bildirmek yalnızca tarayıcıda form açar; onu da yalnızca düğme, uygulama bir şey göndermez', () => {
  const ui = fs.readFileSync('src/ui/report.tsx', 'utf8'), main = fs.readFileSync('src/main/main.ts', 'utf8'), own = fs.readFileSync('src/main/report.ts', 'utf8')
  assert.equal(ui.match(/helper\.report\(own, data, true\)/g)!.length, 1); assert.match(ui, /onClick=\{\(\) => void window\.helper\.report\(own, data, true\)\}/)
  for (const s of [ui, own]) assert.doesNotMatch(s, /fetch\(|writeText|clipboard\.|readFile|localStorage/)
  const handler = main.slice(main.indexOf("ipcMain.handle('report'"), main.indexOf("ipcMain.on('lang'")); assert.match(handler, /if \(open === true && /); assert.equal(handler.match(/openExternal\(r\.url\)/g)!.length, 1); assert.doesNotMatch(handler, /wire|net\.|readFile|logFile|log\([^)]*(?:item|text)\b[^)]*\$\{/)
})
