import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { buildActions } from '../src/core/actions.ts'
import { HOUR, isGone, leagueFor, costOf, money, priceBook, readDigest, type Digest, type Trade } from '../src/core/price.ts'
import { typed } from '../src/core/scrub.ts'
import type { Dataset } from '../src/core/types.ts'
import { PRICE_URL, createPrices } from '../src/main/prices.ts'

const L = 'Lig', EX = 'CurrencyAddModToRare', DIV = 'CurrencyModValues'
const day = (id: number, ...trades: Trade[]): Digest => ({ id, trades })
const market = (a: string, b: string, va: number, vb: number, league = L) => ({ league, market_pair: [`Metadata/Items/Currency/${a}`, `Metadata/Items/Currency/${b}`], volume_traded: { [`Metadata/Items/Currency/${a}`]: va, [`Metadata/Items/Currency/${b}`]: vb } })

test('fiyat: yanıt iki yönlü okunur, kapanmamış saat ve boş işlem atılır, bozuk yanıt hata verir', () => {
  const d = readDigest(HOUR, { next_change_id: 2 * HOUR, markets: [market('X', DIV, 10, 2), market('Y', EX, 0, 0), market('X', 'Y', 3, 4)] })!
  assert.deepEqual(d.trades, [[L, 'X', DIV, 10, 2]], 'para birimi olmayan takas fiyat vermez')
  assert.equal(readDigest(HOUR, { next_change_id: HOUR, markets: [] }), null)
  assert.throws(() => readDigest(HOUR, { error: 'x' })); assert.throws(() => readDigest(HOUR, null))
})
test('fiyat: Divine ile satılan eşya Exalted\'a çevrilir, başka lig karışmaz', () => {
  const b = priceBook([day(HOUR, [L, DIV, EX, 100, 15000], [L, 'Omen', DIV, 40, 80], ['Başka', 'Omen', EX, 100, 1])], L)!
  assert.equal(b.divine, 150); assert.equal(b.items.Omen!.p, 300); assert.equal(b.items[EX]!.p, 1)
  assert.equal(b.at, 2 * HOUR); assert.deepEqual(b.leagues, [L, 'Başka'])
  assert.deepEqual(Object.keys(priceBook([day(HOUR, [L, 'Omen', EX, 1, 1])], 'Yok')!.items), [EX])
  assert.equal(priceBook([], L), null)
})
test('fiyat: tek saçma işlem sonucu kaydırmaz, yeterli satış varsa eski saat sayılmaz', () => {
  const odd = priceBook([day(3 * HOUR, ['Lig', 'A', EX, 1, 5000]), day(2 * HOUR, [L, 'A', EX, 8, 80]), day(HOUR, [L, 'A', EX, 9, 99])], L)!
  assert.equal(odd.items.A!.p, 11); assert.equal(odd.items.A!.n, 18)
  const fresh = priceBook([day(2 * HOUR, [L, 'A', EX, 50, 1000]), day(HOUR, [L, 'A', EX, 5000, 5000])], L)!
  assert.equal(fresh.items.A!.p, 20)
})
test('fiyat: Divine\'ın tek kuru var; son saatte takas olmadıysa fiyat kendi saatini söyler', () => {
  const CHAOS = 'CurrencyRerollRare', b = priceBook([day(3 * HOUR, [L, DIV, EX, 100, 15000], [L, CHAOS, EX, 500, 5000], [L, DIV, CHAOS, 400, 5200]), day(HOUR, [L, 'Az', EX, 5, 50])], L)!
  assert.equal(b.divine, 150); assert.equal(b.items[DIV]!.p, b.divine, 'listede ve hesapta aynı'); assert.equal(b.items[CHAOS]!.p, 10)
  assert.equal(b.at, 4 * HOUR); assert.equal(b.items[DIV]!.t, b.at); assert.equal(b.items.Az!.t, 2 * HOUR, 'iki saat önceki takas son saatin sayılmaz')
})
test('oranlar: Divine, Chaos ve Exalted kendi takaslarından gelir, Exalted üzerinden hesaplanmaz; bir gün öncesi biliniyorsa değişimi de', () => {
  const CHAOS = 'CurrencyRerollRare', at = (h: number, div: number, chaos: number, both: number) => day(h * HOUR, [L, DIV, EX, 100, 100 * div], [L, CHAOS, EX, 1000, 1000 * chaos], [L, DIV, CHAOS, 400, 400 * both]), say = (d: Digest[]) => priceBook(d, L)!.rates.map((r) => [r.of, r.for, r.p, r.d === null ? null : Math.round(r.d * 100)])
  assert.deepEqual(say([at(30, 360, 15, 25), at(29, 300, 15, 25), at(6, 300, 12, 20)]), [['Divine Orb', 'Chaos Orb', 25, 25], ['Divine Orb', 'Exalted Orb', 360, 20], ['Chaos Orb', 'Exalted Orb', 15, 25]], '360 / 15 = 24, takaslar 25 diyor')
  assert.deepEqual(say([at(30, 360, 15, 25), at(20, 300, 12, 20)]).map((r) => r[3]), [null, null, null], 'on saat bir gün değildir')
  assert.deepEqual(priceBook([day(HOUR, [L, DIV, EX, 100, 15000])], L)!.rates.map((r) => r.of + r.for), ['Divine OrbExalted Orb'], 'takası olmayan çift yazılmaz')
  assert.deepEqual(priceBook([at(30, 360, 15, 25), day(6 * HOUR, [L, DIV, CHAOS, 2, 200])], L)!.rates[0]!.d, null, 'iki takaslık bir saatle karşılaştırılmaz')
  const old = priceBook([day(30 * HOUR, [L, 'Az', EX, 5, 50]), at(28, 360, 15, 25)], L)!; assert.equal(old.rates[0]!.t, 29 * HOUR, 'kendi saatini söyler')
})
test('sayı alanı: virgül ve nokta ondalıktır, binlik ayırınca bin sayılır', () => {
  assert.deepEqual(['1,5', '1.5', ' 12 ', '0,125', '-3,5', '1.25'].map(typed), [1.5, 1.5, 12, 0.125, -3.5, 1.25]); assert.deepEqual(['1,500', '1.500', '12,000', '1.250.000', '-1,500'].map(typed), [1500, 1500, 12000, 1250000, -1500])
  assert.deepEqual(['', ' ', 'x', '1,5,2', '-'].map(typed), [undefined, undefined, undefined, undefined, undefined])
})
test('fiyat: toplam, eksik fiyat ve gösterim', () => {
  const p = (n: string) => ({ a: { p: 200, n: 50 }, b: { p: 100, n: 3 } })[n] ?? null
  assert.deepEqual(costOf(p, ['a', 'b', 'c']), { ex: 300, missing: ['c'], thin: 3 })
  assert.deepEqual(money(300, 150), { amount: '2', unit: 'Divine Orb' }); assert.deepEqual(money(1.46, 150), { amount: '1,5', unit: 'Exalted Orb' })
  assert.equal(money(300, null).unit, 'Exalted Orb')
  // Satıcılar gibi: 1 divine'dan başlayarak divine, 1 chaos'tan başlayarak chaos, altı exalted; chaos 1 exalted'dan ucuzsa hiç yazılmaz
  assert.deepEqual([1382.93, 348, 347, 65.7, 27.3, 27, 1.1].map((ex) => { const m = money(ex, 348, 27.3); return `${m.amount} ${m.unit}` }), ['4 Divine Orb', '1 Divine Orb', '13 Chaos Orb', '2,4 Chaos Orb', '1 Chaos Orb', '27 Exalted Orb', '1,1 Exalted Orb'])
  assert.equal(money(5, 150, 0.4).unit, 'Exalted Orb'); assert.equal(money(300, null, 20).unit, 'Chaos Orb')
})
test('fiyat: craft eşyalarının oyun kimliği bulunur', () => {
  const ds: Dataset = JSON.parse(fs.readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8')), known = new Set(Object.values(ds.priceIds))
  assert.equal(ds.priceIds[EX], 'Exalted Orb'); assert.equal(ds.priceIds[DIV], 'Divine Orb'); assert.equal(ds.priceIds.CurrencyRerollRare, 'Chaos Orb')
  for (const n of ['Simulacrum Splinter', 'Breachstone', 'Twilight Reliquary Key', "Uul-Netol's Embrace"]) { assert.ok(ds.others?.[n], `${n}: resmi`); assert.ok(known.has(n), `${n}: fiyatı`) }
  const lost = [...new Set(buildActions(ds).filter((a) => ds.currencies[a.name] || a.id.startsWith('rune:')).flatMap((a) => [a.name, ...a.omens]))].filter((n) => !known.has(n))
  assert.deepEqual(lost, [])
})

function rig(reply: (id: number) => { status: number; body?: unknown; after?: string; cut?: boolean }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fiyat-')), asked: string[] = [], logs: string[] = []
  let now = 100 * HOUR * 1000 + 5 * 60_000
  const make = () => createPrices({ dir, log: (s) => logs.push(s), now: () => now, wait: async () => {}, onChange: () => {}, fetch: async (url) => { asked.push(url); const r = reply(Number(url.slice(PRICE_URL.length))); return { ok: r.status === 200, status: r.status, headers: { get: () => r.after ?? null }, text: async () => { if (r.cut) throw new Error('yarıda kaldı'); return JSON.stringify(r.body) } } } })
  return { dir, asked, logs, make, go: (ms: number) => { now += ms } }
}
const good = (id: number) => ({ status: 200, body: { next_change_id: id + HOUR, markets: [market(DIV, EX, 100, 15000)] } })

test('indirici: yalnızca resmi adresi, kapanmış saatleri ve her saati bir kez ister', async () => {
  const r = rig(good), p = r.make()
  await p.refresh()
  assert.equal(r.asked.length, 12); assert.ok(r.asked.every((u) => u.startsWith('https://web.poecdn.com/api/currency-exchange/poe2/')))
  assert.equal(r.asked[0], PRICE_URL + 99 * HOUR, 'içinde bulunulan saat istenmez')
  await p.refresh(); await r.make().refresh()
  assert.equal(r.asked.length, 12, 'saklanan saat yeniden istenmez')
  r.go(HOUR * 1000); await p.refresh()
  assert.equal(r.asked.length, 13); assert.equal(p.book(L)!.divine, 150)
})
test('indirici: oranlar indirilen saatlerden gelir; "bir günde" en çok bir gün öncesiyle karşılaştırır', async () => {
  const r = rig((id) => ({ status: 200, body: { next_change_id: id + HOUR, markets: [market(DIV, EX, 100, id < 90 * HOUR ? 10000 : 15000)] } })), p = r.make(), rate = () => p.book(L)!.rates.map((x) => [x.of, x.for, x.p, x.d])
  await p.refresh(); assert.deepEqual(rate(), [['Divine Orb', 'Exalted Orb', 150, null]], 'ilk açılışta yalnız on iki saat var')
  r.go(12 * HOUR * 1000); await p.refresh(); assert.deepEqual(rate(), [['Divine Orb', 'Exalted Orb', 150, 0.5]])
  r.go(4 * HOUR * 1000); await p.refresh(); assert.deepEqual(rate(), [['Divine Orb', 'Exalted Orb', 150, 0]], 'bir günden eski saat atıldı, onunla karşılaştırılmaz')
})
test('indirici: site reddederse durur ve bekler, kapalıyken hiç istek atmaz', async () => {
  const r = rig(() => ({ status: 429, after: '7200' })), p = r.make()
  await p.refresh(); await p.refresh(); r.go(HOUR * 1000); await p.refresh()
  assert.equal(r.asked.length, 1); assert.equal(p.book(L), null); assert.match(r.logs[0]!, /429/)
  r.go(1.1 * HOUR * 1000); await p.refresh(); assert.equal(r.asked.length, 2)
  const off = rig(good), q = off.make(); q.enable(false); await q.refresh()
  assert.equal(off.asked.length, 0); assert.equal(q.book(L), null)
})
test('indirici: son saat henüz yayınlanmadıysa (404 veya boş liste) eskilerle yetinir, on dakika sonra yeniden sorar', async () => {
  for (const status of [404, 200]) {
    let late = true
    const r = rig((id) => (late && id === 99 * HOUR ? { status, body: { next_change_id: id, markets: [] } } : good(id))), p = r.make()
    await p.refresh(); assert.equal(r.asked.length, 12); assert.equal(p.book(L)!.at, 99 * HOUR)
    await p.refresh(); assert.equal(r.asked.length, 12)
    late = false; r.go(10 * 60_000); await p.refresh()
    assert.equal(r.asked.length, 13); assert.equal(p.book(L)!.at, 100 * HOUR)
  }
})
test('indirici: kaynak tümden kalkarsa (hep 404) az istekle bekler', async () => {
  const r = rig(() => ({ status: 404 })), p = r.make()
  await p.refresh(); assert.equal(r.asked.length, 3); assert.equal(p.book(L), null)
})
test('indirici: yarıda kalan bir saat diğerlerini engellemez ve seyrek denenir', async () => {
  const bad = 96 * HOUR, r = rig((id) => ({ ...good(id), cut: id === bad })), p = r.make(), tries = () => r.asked.filter((u) => u === PRICE_URL + bad).length
  await p.refresh()
  assert.equal(r.asked.length, 12); assert.equal(fs.readdirSync(r.dir).length, 11); assert.equal(p.book(L)!.at, 100 * HOUR)
  await p.refresh(); assert.equal(tries(), 1)
  for (let i = 0; i < 18; i++) { r.go(10 * 60_000); await p.refresh() } // üç saat boyunca on dakikada bir
  assert.ok(tries() >= 3 && tries() <= 5, `${tries()} deneme`); assert.equal(p.book(L)!.at, 103 * HOUR)
})
test('indirici: internet yokken iki denemeden sonra durur, gelince toparlar', async () => {
  let off = true
  const r = rig((id) => ({ ...good(id), cut: off })), p = r.make()
  await p.refresh(); assert.equal(r.asked.length, 2); assert.equal(p.book(L), null)
  off = false; r.go(10 * 60_000); await p.refresh()
  assert.equal(p.book(L)!.at, 100 * HOUR); assert.equal(fs.readdirSync(r.dir).length, 12)
})

test('lig: yeni lig listeye kendiliğinden girer, kayıtlı seçim hiçbir zaman kendiliğinden değişmez', () => {
  const trade = (l: string): [string, string, string, number, number] => [l, 'CurrencyRerollRare', 'CurrencyAddModToRare', 5, 10], day = (n: number, ...l: string[]) => Array.from({ length: n }, (_, i) => ({ id: (i + 1) * HOUR, trades: l.map(trade) }))
  const b = priceBook(day(6, 'Yeni Lig', 'Yeni Lig', 'Standard', 'Arkadaşlar (PL123)'), 'Standard')!
  assert.deepEqual([b.leagues, b.hours], [['Yeni Lig', 'Standard'], 6]) // özel lig listelenmez
  assert.equal(leagueFor('Biten Lig', false, b), 'Yeni Lig', 'yeni kurulum eski varsayılanda kalmaz'); assert.equal(leagueFor('Biten Lig', true, b), 'Biten Lig', 'kullanıcının seçimi kalır'); assert.ok(isGone('Biten Lig', b)); assert.equal(leagueFor('Standard', false, b), 'Standard')
  assert.equal(leagueFor('HC Standard', false, priceBook(day(2, 'Yeni Lig'), 'HC Standard')!), 'HC Standard', 'az veriyle seçim değişmez'); assert.equal(leagueFor('X', false, { leagues: [], hours: 12 }), 'X')
})
