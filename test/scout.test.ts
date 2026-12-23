import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { parseItem } from '../src/core/parse.ts'
import { readDays, readScout } from '../src/core/scout.ts'
import type { Dataset } from '../src/core/types.ts'
import { SCOUT_URL, createScout } from '../src/main/scout.ts'

const NOW = Date.parse('2026-12-18T10:00:00Z'), H = 3_600_000, at = (h: number) => new Date(NOW - h * H).toISOString()
const ITEMS = [
  { ItemId: 1, CategoryApiId: 'weapon', Text: 'Deneme Bow', Name: 'Deneme', Type: 'Bow', CurrentPrice: 50 }, { ItemId: 2, CategoryApiId: 'currency', ApiId: 'divine', Text: 'Divine Orb', Name: null, CurrentPrice: 280 },
  { ItemId: 3, CategoryApiId: 'ritual', ApiId: 'omen-of-x', Text: 'Omen of X', CurrentPrice: 0 }, { ItemId: 4, CategoryApiId: 'yeni', Text: 'Yeni Eşya', CurrentPrice: '7.5' }, null, { ItemId: 5 }, { ItemId: 6, CategoryApiId: 'armour', Text: 'adsız', Name: null, CurrentPrice: 3 },
  ...Array.from({ length: 60 }, (_, i) => ({ ItemId: 100 + i, CategoryApiId: 'runes', Text: `Rune ${i}`, CurrentPrice: i + 1 })),
]
const LOGS = { ItemHistories: [{ ItemId: 1, History: [{ Price: 40, Time: at(30), Quantity: 5 }, { Price: 60, Time: at(4), Quantity: 12 }, { Price: 55, Time: at(14), Quantity: 9 }] }, { ItemId: 4, History: null }, { ItemId: 100, History: [{ Price: 2, Time: at(1), Quantity: 3 }, { Price: 1, Time: at(90), Quantity: 3 }] }] }

const DAILY = { DailyStats: [{ Time: '2026-12-18', Average: 4, Volume: 9.6 }, { Time: '2026-12-17', Average: '2', Volume: 5 }, { Time: 'bozuk', Average: 1 }, null, { Time: '2026-12-16', Average: 0 }] }

test('piyasa: en yeni ölçüm, saati, ilan sayısı ve bir günlük değişim okunur; fiyatsız ve adsız kayıt atılır', () => {
  const b = readScout('Standard', ITEMS, LOGS, NOW), by = (n: string) => b.quotes.find((q) => q.n === n)
  assert.deepEqual(by('Deneme'), { n: 'Deneme', k: 'Unique', p: 60, t: NOW - 4 * H, q: 12, d: 0.5, b: 'Bow' })
  assert.deepEqual([b.divine, by('Yeni Eşya')!.k, by('Yeni Eşya')!.p, by('Omen of X'), by('adsız'), by('Rune 0')!.d], [280, 'Other', 7.5, undefined, undefined, null])
  for (const [i, h] of [[{}, LOGS], [ITEMS, []], [[], LOGS], [ITEMS.slice(0, 4), LOGS]]) assert.throws(() => readScout('x', i, h, NOW))
})
function site(reply: (u: string) => { status: number } | null = () => null) {
  const s = { now: NOW, calls: [] as string[], log: [] as string[], changes: 0 }, file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'scout-')), 'm.json')
  const make = () => createScout({ file, now: () => s.now, log: (l) => { s.log.push(l) }, onChange: () => { s.changes++ }, fetch: async (u) => { s.calls.push(u); const r = reply(u); return { ok: !r, status: r?.status ?? 200, headers: { get: () => null }, text: async () => JSON.stringify(u.includes('DailyStats') ? DAILY : u.endsWith('PriceHistory') ? LOGS : ITEMS) } } })
  return { s, make, file }
}
const settle = () => new Promise((r) => setTimeout(r, 20))
test('piyasa: yalnızca sorulunca ve on dakikada en çok bir kez indirir; istekte lig adından başka bilgi yok', async () => {
  const { s, make } = site(), a = make()
  await settle(); assert.equal(s.calls.length, 0, 'kendiliğinden istek atmaz')
  assert.equal(a.book('Conquerors of Wraeclast'), null); await settle()
  assert.deepEqual(s.calls, ['', '/PriceHistory'].map((x) => `${SCOUT_URL}Conquerors%20of%20Wraeclast/Items${x}`)); assert.equal(s.changes, 1)
  assert.ok(a.book('Conquerors of Wraeclast')!.quotes.length > 50); s.now += 9 * 60_000; await a.refresh(); assert.equal(s.calls.length, 2)
  s.now += 2 * 60_000; await a.refresh(); assert.equal(s.calls.length, 4)
  const again = make(); assert.ok(again.book('Conquerors of Wraeclast')); await settle(); assert.equal(s.calls.length, 4, 'yeniden açılınca saklanan kullanılır')
  assert.equal(again.book('../x'), null); await settle(); assert.equal(s.calls.length, 4)
})
test('piyasa: site hata verirse üstelemez, eldeki fiyat kalır; kapalıyken istek atmaz', async () => {
  let down = false; const { s, make } = site(() => (down ? { status: 503 } : null)), a = make()
  a.book('Standard'); await settle(); down = true; s.now += 11 * 60_000
  for (let i = 0; i < 5; i++) { await a.refresh(); s.now += 60_000 }
  assert.equal(s.calls.length, 3); assert.ok(a.book('Standard')!.quotes.length); await settle()
  a.enable(false); s.now += 24 * H; await a.refresh(); assert.equal(s.calls.length, 3); assert.equal(a.book('Standard'), null)
})
test('piyasa: bilgisayarın saati ileriyken gelen fiyat, saat düzelince yeniden sorulur', async () => {
  const { s, make } = site(), a = make(); s.now += 24 * H; a.book('Standard'); await settle(); assert.equal(s.calls.length, 2)
  s.now -= 24 * H; await a.refresh(); assert.equal(s.calls.length, 4); s.now += 60_000; await a.refresh(); assert.equal(s.calls.length, 4, 'düzeldikten sonra yine on dakikada bir')
})
test('craftlanmayan eşya: adı, seviyesi ve yığın adedi fiyat için okunur', () => {
  const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset
  const r = (t: string) => { const x = parseItem(ds, t); assert.ok(!x.ok); return [x.why, x.names, x.stack] }
  assert.deepEqual(r('Item Class: Stackable Currency\r\nRarity: Currency\r\nDivine Orb\r\n--------\r\nStack Size: 1,234/10\r\n--------\r\nRandomises'), ['unsupported', ['Divine Orb'], 1234])
  assert.deepEqual(r('Item Class: Uncut Skill Gems\nRarity: Currency\nUncut Skill Gem\n--------\nLevel: 19\n--------\nx'), ['unsupported', ['Uncut Skill Gem (Level 19)', 'Uncut Skill Gem'], 1])
})
test('piyasa: eşyanın sitedeki kodu yalnızca toplu satılanlarda vardır; fiyatı bilinmeyen de bulunur', () => {
  const gem = { ItemId: 70, CategoryApiId: 'lineagesupportgems', ApiId: 'x-gem', Text: 'X Gem', CurrentPrice: 4 }, b = readScout('Standard', [...ITEMS, gem], LOGS, NOW)
  assert.deepEqual([b.refs['Divine Orb'], b.refs['Omen of X'], b.refs.Deneme, b.refs['X Gem']], [[2, 'divine'], [3, 'omen-of-x'], [1, null], [70, null]])
})
test('piyasa: günlük geçmiş sıralanır, bozuk satır atılır; bir saat saklanır, yalnızca lig ve numara gider', async () => {
  assert.deepEqual(readDays(DAILY), [{ d: '2026-12-17', p: 2, v: 5 }, { d: '2026-12-18', p: 4, v: 10 }])
  for (const x of [null, {}, { DailyStats: 'x' }, []]) assert.deepEqual(readDays(x), [])
  const { s, make } = site(), a = make()
  assert.equal((await a.days('Standard', 2))?.length, 2); assert.deepEqual(s.calls, [`${SCOUT_URL}Standard/Items/2/DailyStatsHistory?dayCount=8`])
  s.now += 50 * 60_000; await a.days('Standard', 2); assert.equal(s.calls.length, 1); s.now += 11 * 60_000; await a.days('Standard', 2); assert.equal(s.calls.length, 2)
  for (const [l, i] of [['../x', 2], ['Standard', '2/../..'], ['Standard', -1], ['Standard', 1.5]]) assert.ok(!(await a.days(l as string, i as number))?.length)
  assert.equal(s.calls.length, 2)
})
test('piyasa: lig değişince öbür ligin fiyatı karışmaz; geri dönünce yeniden indirilmez', async () => {
  const { s, make } = site(), a = make(); a.book('Standard'); await settle()
  assert.equal(a.book('Hardcore'), null, 'başka ligin fiyatı gösterilmez'); await settle(); assert.equal(a.book('Hardcore')!.league, 'Hardcore'); assert.equal(s.calls.length, 4)
  assert.equal(a.book('Standard')!.league, 'Standard'); await settle(); assert.equal(s.calls.length, 4)
})
