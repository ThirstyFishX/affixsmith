import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { CEILING, createGuard } from '../src/core/guard.ts'
import { readyAt } from '../src/core/limits.ts'
import { createTrade } from '../src/main/trade.ts'
import { createWire } from '../src/main/wire.ts'

/** Uygulamanın kendi sınırı yoktur (0.33.0'a kadar vardı): bekleten yalnızca sitedir. Buradakiler hem fazladan bekletmediğini hem de sitenin sözünün geçtiğini denetler. */
const IDS = Array.from({ length: 23 }, (_, i) => String(i).padStart(64, 'a'))
function desk(status = () => 200, /** Aramanın bulduğu ilan sayısı. */ finds = () => 23) {
  const clock = { now: 1e12 }, sent: string[] = [], file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rights-')), 'limit.json'); let n = 0
  const make = () => createTrade({ file, now: () => clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: async (url) => {
    const kind = url.includes('/search/') ? 'search' : url.includes('/exchange/') ? 'exchange' : 'fetch', code = status(); sent.push(kind)
    return { status: code, headers: { get: (h) => (h === 'content-type' ? 'application/json' : h === 'x-rate-limit-rules' ? 'Ip' : null) }, text: async () => JSON.stringify(kind === 'search' ? { id: 'Abc', total: finds(), result: IDS.slice(0, finds()) } : kind === 'exchange' ? { id: 'B', total: 0, result: {} } : { result: [] }) }
  } })
  const t = { trade: make(), file, sent, clock, reopen() { t.trade = make() }, look: () => t.trade.search('Standard', JSON.stringify({ query: { status: { option: 'any' }, n: n++ } })) }
  return t
}

test('sınır: itemler üst üste aranabilir; ne on ikinci ne on dördüncü aramada durulur', async () => {
  const d = desk()
  for (let i = 0; i < 27; i++) { assert.ok((await d.look()).ok, `${i + 1}. arama`); assert.equal(d.trade.state().lock, null); d.clock.now += 5000 }
  assert.equal(d.sent.filter((x) => x === 'search').length, 27); assert.equal((await d.look()).ok, false, 'sitenin beş dakikadaki 30 sınırının onda dokuzu')
  const s = d.trade.state(); assert.deepEqual([s.lock, s.resting, s.until], [null, null, 1e12 + 300_000]); d.clock.now = s.until; assert.ok((await d.look()).ok, 'ilk arama beş dakikalık olunca yenisi gider')
})
test('sınır: site altı saatlik sınırını düşürürse (2026-12-30: 300) beklemenin nedeni yazar', async () => {
  const d = desk(); await d.look(); const raw = JSON.parse(fs.readFileSync(d.file, 'utf8')), at = d.clock.now; raw.search.tiers = [{ rule: 'Ip', max: 300, window: 21_600_000, hits: Array.from({ length: 295 }, (_, i) => at - 10_000_000 + i * 30_000) }]; fs.writeFileSync(d.file, JSON.stringify(raw)); d.reopen()
  const { lock } = d.trade.state(); assert.equal(lock?.why, 'long'); assert.equal(lock!.until, at - 10_000_000 + 21_600_000)
})
test('sınır: altı saatlikte başkası da arasa son beşe kadar gidilir; yazı başkasını değil sınırı söyler; site 600 yazarsa 595', async () => {
  const at = 1e12, tier = (max: number, own: number, web: number) => ({ tiers: [{ rule: 'Ip', max, window: 21_600_000, hits: Array.from({ length: own }, (_, i) => at - 19_000_000 + i * 30_000), theirs: Array.from({ length: web }, () => at - 60_000) }], until: 0 })
  assert.equal(readyAt(tier(300, 292, 2), at), 0); assert.ok(readyAt(tier(300, 293, 2), at) > at); assert.equal(readyAt(tier(600, 594, 0), at), 0); assert.ok(readyAt(tier(600, 595, 0), at) > at)
  const d = desk(); await d.look(); const raw = JSON.parse(fs.readFileSync(d.file, 'utf8')); raw.search = tier(300, 293, 2); fs.writeFileSync(d.file, JSON.stringify(raw)); d.reopen(); assert.equal(d.trade.state().lock?.why, 'long')
})
test('sınır: tavan, site hiç sınır yazmasa da sitenin sınırlarının onda dokuzudur; altı saatlikte son beşi kalır', () => {
  const site = { search: [[5, 10], [15, 60], [30, 300], [600, 21_600]], fetch: [[12, 4], [16, 12], [50, 300], [1000, 21_600]] } as const
  for (const kind of ['search', 'fetch'] as const) assert.deepEqual(CEILING[kind], site[kind].map(([max, sec]) => [sec === 21_600 ? max - 5 : Math.floor(max * 0.9), sec]))
})
test('sınır: kapatıp açmak sayacı sıfırlamaz', async () => {
  const d = desk(); for (let i = 0; i < 4; i++) await d.look(); const before = d.sent.length
  for (let i = 0; i < 9; i++) { d.clock.now += 1000; d.reopen(); assert.equal((await d.look()).ok, false); assert.equal((await d.trade.bulk('Standard', 'orb')).ok, false) }
  assert.equal(d.sent.length, before); d.clock.now += 1000; assert.ok((await d.look()).ok)
})
test('sınır: eski sürümün koyduğu uzun ara güncellemeyle biter; sitenin istediği süre sürer', () => {
  const T0 = 1e12, left = (more: object) => createGuard({ sent: { search: [], fetch: [] }, faults: [T0 - 5000], silent: 0, ...more }, T0).readyAt('search', T0) - T0
  assert.equal(left({ until: T0 + 21_000_000, firm: [T0 - 5000] }), 605_000, 'altı saatlik kilitten en çok on dakika kalır'); assert.equal(left({ until: T0 + 400_000 }), 400_000, 'kısası olduğu gibi sürer'); assert.equal(left({ until: 0, lock: T0 + 500_000 }), -T0, 'eski kilit alanı okunmaz')
  assert.equal(left({ until: T0 + 1_800_000, from: T0, why: 'limit' }), 1_800_000, 'yeni sürümde sitenin süresi, uygulama kapanıp açılınca da kısalmaz')
})
test('sınır: 24 saat oynayan biri uygulamanın internet kapısına da takılmaz; hiç ret almaz', async () => {
  const site: Record<string, [number, number][]> = { search: [[5, 10], [15, 60], [30, 300], [600, 21_600]], fetch: [[12, 4], [16, 12], [50, 300], [1000, 21_600]] }, hits: Record<string, number[]> = { search: [], fetch: [] }
  const clock = { now: 1e12 }, start = clock.now; let refused = 0, n = 0, fused = 0
  const within = (a: number[], s: number) => { let i = a.length; while (i && a[i - 1]! > clock.now - s * 1000) i--; return a.length - i }
  const wire = createWire({ now: () => clock.now, log: () => { fused++ }, fetch: async (url) => {
    const kind = url.includes('/search/') ? 'search' : 'fetch', list = hits[kind]!; list.push(clock.now); const bad = site[kind]!.some(([max, s]) => within(list, s) > max); if (bad) refused++
    return new Response(JSON.stringify(kind === 'search' ? { id: 'Abc', total: 10, result: IDS.slice(0, 10) } : { result: [] }), { status: bad ? 429 : 200, headers: { 'content-type': 'application/json', 'x-rate-limit-rules': 'Ip', 'x-rate-limit-ip': site[kind]!.map(([m, s]) => `${m}:${s}:60`).join(), 'x-rate-limit-ip-state': site[kind]!.map(([, s]) => `${within(list, s)}:${s}:0`).join() } })
  } })
  const trade = createTrade({ file: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rights-')), 'limit.json'), now: () => clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: (u, i) => wire(u, i) })
  while (clock.now < start + 86_400_000) { const a = await trade.search('Standard', JSON.stringify({ query: { n: n++ } })); if (a.ok) assert.ok(!a.problem, 'ilanları da gelir'); clock.now += clock.now < start + 600_000 ? 2600 : 50_000 } // önce olabildiğince hızlı, sonra 50 saniyede bir item
  assert.deepEqual([refused, fused], [0, 0]); assert.ok(hits.search!.length > 1700, `${hits.search!.length} arama`)
})
test('sınır: sitenin sınırı dolduysa site ne kadar istediyse o kadar beklenir; kaçıncı olursa olsun uzamaz', () => {
  const T0 = 1e12; let g = createGuard(undefined, T0), now = T0
  g.limited(now, 30_000); assert.equal(g.readyAt('search', now), now + 35_000); assert.equal(g.readyAt('fetch', now), now + 35_000); assert.equal(g.lock(now), null, 'kısa bekleme kilit değildir'); assert.equal(g.resting(now), 'limit')
  g.limited(now + 1000, 30_000); assert.equal(g.readyAt('search', now), now + 36_000, 'aynı anda yoldaki iki arama tek reddir')
  now += 60_000; g = createGuard(JSON.parse(JSON.stringify(g.state(now))), now); g.limited(now, 600_000); assert.deepEqual(g.lock(now), { until: now + 605_000, why: 'site' }, 'site 10 dakika istediyse 10 dakikadır'); now += 605_001
  for (let i = 0; i < 8; i++) { g = createGuard(JSON.parse(JSON.stringify(g.state(now))), now); g.limited(now, 30_000); assert.equal(g.readyAt('search', now), now + 35_000, `${i + 3}. kez`); now += 35_001 }
  // Yolda iki arama: önce kesin ret, sonra kısa süreli sınır. Süre de neden de ilk retteki gibi kalır
  g = createGuard(undefined, T0); g.fault(T0, true); g.limited(T0 + 2000, 10_000); assert.equal(g.lock(T0 + 2000), null); assert.equal(g.readyAt('search', T0 + 2000), T0 + 17_000); g.fine(T0 + 3000); assert.equal(g.readyAt('search', T0 + 3000), T0 + 17_000, 'uzun olan geçerlidir')
})
test('sınır: site süre yazmadan hayır derse uygulama 5 dakika kapanmaz: 15 saniye, 30 saniye, en çok bir dakika; sitenin istediği hiç kısalmaz', () => {
  const T0 = 1e12, wait = (g: ReturnType<typeof createGuard>, now: number) => (g.readyAt('search', now) - now) / 1000
  let g = createGuard(undefined, T0), now = T0; const got: number[] = []
  for (let i = 0; i < 6; i++) { g.fault(now, true); assert.equal(g.lock(now), null, 'ekran kapanmaz'); got.push(wait(g, now)); const until = g.readyAt('search', now); g = createGuard(JSON.parse(JSON.stringify(g.state(now))), now); assert.equal(g.readyAt('search', now), until, 'kapatıp açmak süreyi değiştirmez'); now = until + 1 }
  assert.deepEqual(got, [15, 30, 60, 60, 60, 60])
  g = createGuard(undefined, T0); g.fault(T0, true, 1_800_000); assert.equal(wait(g, T0), 1800, 'site 30 dakika istediyse 30 dakikadır'); g.fault(T0 + 1000, true, 5000); assert.equal(wait(g, T0), 1800)
  g = createGuard(undefined, T0); g.fault(T0, true); g.fault(T0 + 2000, true); g.fault(T0 + 400_000, true); assert.equal(g.state(T0 + 400_000).firm!.length, 2, 'aynı anda yoldaki iki arama tek reddir')
  now = T0 + 1_100_000; g.fault(now, true); assert.equal(wait(g, now), 15, 'on dakika sonra baştan başlar')
  assert.equal(createGuard({ sent: { search: [], fetch: [] }, faults: [T0], firm: [T0], silent: 0, until: T0 + 900_000, from: T0, why: 'no' }, T0).readyAt('search', T0), T0 + 60_000, '0.35.0\'ın başlattığı 15 dakika da kısalır')
})
test('sınır: dolan sınır ve bağlantı kopması kilit sayılmaz; filtre hatası hiç bekletmez', async () => {
  let code = 200; const q = desk(() => code); await q.look(); q.clock.now += 4000; code = 429; await q.look(); assert.equal(q.trade.state().lock, null); assert.equal(q.trade.state().until, q.clock.now + 65_000, 'süre yazmıyorsa bir dakika')
  code = 200; const d = desk(() => code); await d.look(); d.clock.now += 4000; code = 403
  assert.equal((await d.look()).ok, false); assert.equal(d.trade.state().lock, null); assert.equal(d.trade.state().resting, 'no'); assert.equal(d.trade.state().until - d.clock.now, 15_000)
  const f = desk(() => 400); await f.look(); assert.deepEqual([f.trade.state().lock, f.trade.state().until], [null, 0])
  const e = desk(() => code); code = 503; const gaps: number[] = []; for (let i = 0; i < 6; i++) { await e.look(); const s = e.trade.state(); assert.equal(s.lock, null); assert.equal(s.resting, 'down'); gaps.push((s.until - e.clock.now) / 1000); e.clock.now = s.until + 10_000 } assert.deepEqual(gaps, [5, 10, 30, 60, 60, 60], 'en çok bir dakika')
})
test('sınır: en hızlı kullanımda bile sitenin sınırının onda dokuzu, altı saatlikte son beşten öncesi aşılmaz; altı saatlik sınır dolunca neden beklendiği yazar', async () => {
  const d = desk(), at: number[] = []; let long = 0
  for (let s = 0; s < 40_000; s++) { const n = d.sent.filter((x) => x !== 'fetch').length, st = d.trade.state(); if (st.lock) { assert.equal(st.lock.why, 'long'); long++ } if (!st.until) await d.look(); if (d.sent.filter((x) => x !== 'fetch').length > n) at.push(d.clock.now); d.clock.now += 1000 }
  for (const [sec, site] of [[10, 5], [60, 15], [300, 30], [21_600, 600]] as const) for (const t of at) { const n = at.filter((x) => x <= t && x > t - sec * 1000).length; assert.ok(n <= (sec === 21_600 ? site - 5 : Math.floor(site * 0.9)), `${sec} sn: ${n}/${site}`) }
  assert.ok(long > 0); for (const [max, sec] of CEILING.search) for (let i = max; i < at.length; i++) assert.ok(at[i]! - at[i - max]! >= sec * 1000, `${max}/${sec} sn aşıldı`)
})
test('sınır: sitenin beğenmediği aramalar gün boyu birikip uygulamayı kapatmaz', () => {
  const T0 = 1e12, g = createGuard(undefined, T0); let now = T0
  for (let i = 0; i < 80; i++) { g.fault(now); assert.equal(g.lock(now), null); assert.equal(g.readyAt('search', now), 0, 'seyrek gelen bekletmez'); now += 300_000 }
  let sent = 0; const start = now; while (now < start + 3_600_000) { g.fault(now); sent++; assert.equal(g.lock(now), null); now = Math.max(now + 1000, g.readyAt('search', now)) } assert.ok(sent <= 80, `üst üste basınca bir saatte ${sent}`)
})
