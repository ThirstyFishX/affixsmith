import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { BOTH, CEILING, RIGHTS, createGuard, markOf } from '../src/core/guard.ts'
import { createTrade } from '../src/main/trade.ts'
import { createWire } from '../src/main/wire.ts'

const IDS = Array.from({ length: 23 }, (_, i) => String(i).padStart(64, 'a'))
function desk(status = () => 200, /** Aramanın bulduğu ilan sayısı. */ finds = () => 23) {
  const clock = { now: 1e12 }, sent: string[] = [], file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rights-')), 'limit.json'); let n = 0
  const make = () => createTrade({ file, now: () => clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: async (url) => {
    const kind = url.includes('/search/') ? 'search' : url.includes('/exchange/') ? 'exchange' : 'fetch', code = status(); sent.push(kind)
    return { status: code, headers: { get: (h) => (h === 'content-type' ? 'application/json' : h === 'x-rate-limit-rules' ? 'Ip' : null) }, text: async () => JSON.stringify(kind === 'search' ? { id: 'Abc', total: finds(), result: IDS.slice(0, finds()) } : kind === 'exchange' ? { id: 'B', total: 0, result: {} } : { result: [] }) }
  } })
  const t = { trade: make(), sent, clock, reopen() { t.trade = make() }, look: () => t.trade.search('Standard', JSON.stringify({ query: { status: { option: 'any' }, n: n++ } })) }
  return t
}

test('hak: on iki item üst üste aranabilir, on saniyede dörtten hızlı olmamak şartıyla', async () => {
  const d = desk()
  for (let i = 0; i < RIGHTS.max - 1; i++) { assert.ok((await d.look()).ok, `${i + 1}. arama`); assert.equal(d.trade.state().lock, null); d.clock.now += 3400 }
  assert.ok(d.trade.state().rights.left >= 1)
})
test('hak: harcanan hak 15 saniyede bir, birer birer geri gelir', async () => {
  const use = async (d: ReturnType<typeof desk>, many: number) => { for (let i = 0; i < many; i++) { await d.look(); d.clock.now += 3400 } }, watch = (d: ReturnType<typeof desk>, many: number) => Array.from({ length: many }, () => { const n = d.trade.state().rights.left; d.clock.now += RIGHTS.every; return n })
  const d = desk(); await use(d, 2); assert.deepEqual(watch(d, 4), [10, 11, 12, 12]); d.clock.now += 300_000; assert.deepEqual([d.trade.state().rights.left, d.trade.state().rights.back], [12, []])
  const e = desk(); await use(e, 8); assert.deepEqual(watch(e, 5), [5, 6, 6, 6, 6], 'beş dakikada 14 arama: sekizi gittiyse altısı kalır'); e.clock.now += 300_000; assert.equal(e.trade.state().rights.left, 12)
})
test('hak: hızlı kullanımda beş dakikada 14 aramada durur; ekranda sayılan geri geliş gerçekle aynıdır', async () => {
  const d = desk(), searches = () => d.sent.filter((x) => x === 'search').length
  for (let s = 0; s < 240; s++) { if (!d.trade.state().until && d.trade.state().rights.left > 1) await d.look(); d.clock.now += 1000 }
  assert.equal(searches(), 13); const r = d.trade.state().rights, t0 = d.clock.now; assert.equal(r.left, 1); assert.equal(r.back.length, 11)
  for (let s = 0; s < 400; s++) { d.clock.now = t0 + s * 1000; assert.equal(d.trade.state().rights.left, 1 + r.back.filter((t) => t <= d.clock.now).length, `${s}. saniye`) }
})
test('hak: bitince kilit yok, yalnızca sıradaki hak beklenir; kapatıp açmak hak kazandırmaz', async () => {
  const d = desk(); let last
  while (d.trade.state().rights.left) { d.clock.now = Math.max(d.clock.now, d.trade.state().until); last = await d.look(); if (d.trade.state().rights.left) d.clock.now += 3400 }
  assert.ok(last?.ok); assert.equal(d.sent.at(-1), 'fetch', 'son aramanın ilanları gelir'); const s = d.trade.state(); assert.equal(s.lock, null); assert.equal(s.rights.left, 0)
  assert.equal(d.sent.length, BOTH.fetch); assert.ok(s.until > d.clock.now && s.until <= 1e12 + 300_000, 'ilk arama beş dakika sonra geri gelir'); const before = d.sent.length
  while (d.clock.now < s.until - 1000) { d.clock.now += 1000; d.reopen(); assert.equal((await d.look()).ok, false); assert.equal((await d.trade.bulk('Standard', 'orb')).ok, false) }
  assert.equal(d.sent.length, before); d.clock.now = s.until; assert.ok((await d.look()).ok); assert.equal(d.trade.state().lock, null)
})
test('hak: eski sürümün diskte bıraktığı 10 dakikalık kilit artık aramayı kapatmaz', () => {
  const g = createGuard({ sent: { search: [], fetch: [] }, faults: [], silent: 0, until: 0, lock: 1e12 + 500_000 }, 1e12); assert.equal(g.readyAt('search', 1e12), 0); assert.equal(g.lock(1e12), null)
})
test('hak: 24 saat oynayan biri günlük sınıra takılmaz, uygulamanın internet kapısına da; hiç ret almaz', async () => {
  const site: Record<string, [number, number][]> = { search: [[5, 10], [15, 60], [30, 300], [600, 21_600]], fetch: [[12, 4], [16, 12], [50, 300], [1000, 21_600]] }, hits: Record<string, number[]> = { search: [], fetch: [] }
  const clock = { now: 1e12 }, start = clock.now; let refused = 0, waited = 0, longest = 0, n = 0
  const within = (a: number[], s: number) => { let i = a.length; while (i && a[i - 1]! > clock.now - s * 1000) i--; return a.length - i }
  const wire = createWire({ now: () => clock.now, log: () => {}, fetch: async (url) => {
    const kind = url.includes('/search/') ? 'search' : 'fetch', list = hits[kind]!; list.push(clock.now); const bad = site[kind]!.some(([max, s]) => within(list, s) > max); if (bad) refused++
    return new Response(JSON.stringify(kind === 'search' ? { id: 'Abc', total: 10, result: IDS.slice(0, 10) } : { result: [] }), { status: bad ? 429 : 200, headers: { 'content-type': 'application/json', 'x-rate-limit-rules': 'Ip', 'x-rate-limit-ip': site[kind]!.map(([m, s]) => `${m}:${s}:60`).join(), 'x-rate-limit-ip-state': site[kind]!.map(([, s]) => `${within(list, s)}:${s}:0`).join() } })
  } })
  const trade = createTrade({ file: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rights-')), 'limit.json'), now: () => clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: (u, i) => wire(u, i) })
  while (clock.now < start + 86_400_000) { const a = await trade.search('Standard', JSON.stringify({ query: { n: n++ } })); if (a.ok) { longest = Math.max(longest, waited); waited = 0; assert.ok(!a.problem, 'ilanları da gelir') } else waited += 50; clock.now += 50_000 } // 50 saniyede bir item
  assert.equal(refused, 0); assert.ok(hits.search!.length > 1650, `${hits.search!.length} arama`); assert.ok(Math.max(longest, waited) <= 3600, `en uzun bekleme ${longest} sn`)
})
test('hak: sitenin sınırı dolduysa site ne kadar istediyse o kadar beklenir; bir saatte üçüncüsü uzun kilittir', () => {
  const T0 = 1e12; let g = createGuard(undefined, T0), now = T0
  g.limited(now, 30_000); assert.equal(g.readyAt('search', now), now + 35_000); assert.equal(g.readyAt('fetch', now), now + 35_000); assert.equal(g.lock(now), null, 'kısa bekleme kilit değildir')
  g.limited(now + 1000, 30_000); assert.equal(g.readyAt('search', now), now + 36_000, 'aynı anda yoldaki iki arama tek reddir')
  now += 60_000; g = createGuard(JSON.parse(JSON.stringify(g.state(now))), now); g.limited(now, 600_000); assert.equal(g.lock(now)?.why, 'site'); assert.equal(g.lock(now)!.until, now + 605_000, 'site 10 dakika istediyse 10 dakikadır')
  now += 605_001; g = createGuard(JSON.parse(JSON.stringify(g.state(now))), now); g.limited(now, 30_000); assert.equal(g.lock(now)!.until, now + 300_000, 'bir saatte üçüncü'); now += 300_001; g.limited(now, 30_000); assert.equal(g.lock(now)!.until, now + 600_000, 'dördüncü')
  // Yolda iki arama: önce kesin ret, sonra kısa süreli sınır. Süre de kilit de ilk retteki gibi kalır; tersi de tek reddir
  g = createGuard(undefined, T0); g.fault(T0, true); g.limited(T0 + 2000, 10_000); assert.deepEqual(g.lock(T0 + 2000), { until: T0 + 300_000, why: 'site' }); assert.equal(g.readyAt('search', T0 + 2000), T0 + 300_000)
  g = createGuard({ sent: { search: [], fetch: [] }, faults: [T0 - 7_200_000], firm: [T0 - 7_200_000], silent: 0, until: 0 }, T0); g.limited(T0, 30_000); g.fault(T0 + 2000, true); assert.equal(g.lock(T0 + 2000)!.until, T0 + 602_000, 'günün ikinci reddi')
  g = createGuard(undefined, T0); for (let i = 0; i < 5; i++) { const t = T0 + i * 2_000_000; g.limited(t, 60_000); assert.equal(g.readyAt('search', t), t + 65_000, 'seyrek olan uzamaz') }
})
test('hak: site hayır derse ilk kilit 5 dakikadır; dolan sınır ve bağlantı kopması kilit sayılmaz', async () => {
  let code = 200; const q = desk(() => code); await q.look(); q.clock.now += 4000; code = 429; await q.look(); assert.equal(q.trade.state().lock, null); assert.equal(q.trade.state().until, q.clock.now + 65_000, 'süre yazmıyorsa bir dakika')
  code = 200; const d = desk(() => code); await d.look(); d.clock.now += 4000; code = 403
  assert.equal((await d.look()).ok, false); assert.equal(d.trade.state().lock?.why, 'site'); assert.equal(d.trade.state().lock!.until - d.clock.now, 300_000)
  code = 200; const f = desk(() => 400); await f.look(); assert.equal(f.trade.state().lock, null, 'filtre hatası kilitlemez'); assert.equal(f.trade.state().until, f.clock.now + 10_000)
  const e = desk(() => code); code = 503; await e.look(); assert.equal(e.trade.state().lock, null); assert.ok(e.trade.state().until > e.clock.now)
})
test('hak: yalnızca günün ilk kilidi 5 dakikadır, sonrakiler uzar; sitenin istediği süre hiç kısalmaz', () => {
  const T0 = 1e12, wait = (g: ReturnType<typeof createGuard>, now: number) => (g.lock(now)!.until - now) / 60_000
  let g = createGuard(undefined, T0), now = T0; const got: number[] = []
  for (let i = 0; i < 6; i++) { g.fault(now, true); got.push(wait(g, now)); const until = g.lock(now)!.until; g = createGuard(JSON.parse(JSON.stringify(g.state(now))), now); assert.equal(g.lock(now)!.until, until, 'kapatıp açmak süreyi değiştirmez'); now = until + 1 }
  assert.deepEqual(got, [5, 10, 15, 60, 360, 360])
  g = createGuard(undefined, T0); g.fault(T0, true, 1_800_000); assert.equal(wait(g, T0), 30, 'site 30 dakika istediyse 30 dakikadır'); g.fault(T0 + 1000, true, 5000); assert.equal(wait(g, T0), 30)
  g = createGuard(undefined, T0); g.fault(T0, true); g.fault(T0 + 2000, true); assert.ok(wait(g, T0 + 2000) === 5, 'aynı anda yoldaki iki arama tek kilittir'); g.fault(T0 + 400_000, true); assert.equal(wait(g, T0 + 400_000), 10, 'ikinci gerçek ret')
  g = createGuard(undefined, T0); g.fault(T0); assert.equal(g.lock(T0), null); g.fault(T0 + 60_000, true); assert.equal(wait(g, T0 + 60_000), 5, 'öncesindeki filtre hatası ilk kilidi uzatmaz')
  g = createGuard({ sent: { search: [], fetch: [] }, faults: [T0 - 5000], silent: 0, until: T0 + 595_000 }, T0); assert.equal(g.readyAt('search', T0), T0 + 595_000, 'eski sürümün başlattığı susma sürer')
  const kept = (more: object) => createGuard({ sent: { search: [], fetch: [] }, faults: [T0 - 9000, T0 - 5000], silent: 0, until: T0 + 21_000_000, ...more }, T0).readyAt('search', T0) - T0
  assert.equal(kept({ firm: [] }), 240_000, '0.28.0 filtre hatası yüzünden saatlerce kapattıysa güncellemeyle açılır'); assert.equal(kept({ firm: [T0 - 5000] }), 21_000_000, 'gerçek ret sürer'); assert.equal(kept({ firm: [T0 - 7000] }), 21_000_000, 'gerçek retle aynı anda yolda olan filtre hatası onu kısaltmaz'); assert.equal(kept({ firm: [T0 - 7_200_000] }), 240_000, 'süresi çoktan dolmuş ret sayılmaz'); assert.equal(kept({ firm: [], full: [T0 - 4000] }), 21_000_000, 'dolan site sınırı sürer')
  g = createGuard(undefined, T0); g.fault(T0, true); const day = T0 + 86_400_001; g.fault(day, true); assert.equal(wait(g, day), 5, 'ertesi gün baştan başlar')
})
test('hak: en hızlı kullanımda bile sitenin sınırının onda dokuzu aşılmaz', async () => {
  const d = desk(), at: number[] = []
  for (let s = 0; s < 40_000; s++) { const n = d.sent.filter((x) => x !== 'fetch').length; if (!d.trade.state().until) await d.look(); if (d.sent.filter((x) => x !== 'fetch').length > n) at.push(d.clock.now); d.clock.now += 1000 }
  for (const [sec, site] of [[10, 5], [60, 15], [300, 30], [21_600, 600]] as const) for (const t of at) { const n = at.filter((x) => x <= t && x > t - sec * 1000).length; assert.ok(n <= Math.floor(site * 0.9), `${sec} sn: ${n}/${site}`) }
})
test('hak: ilan bulamayan arama haktan düşmez, kapatıp açınca da; ilan bulan düşer', async () => {
  let many = 0; const d = desk(undefined, () => many), left = () => d.trade.state().rights.left
  await d.look(); assert.equal(left(), 12); d.clock.now += 4000; d.reopen(); assert.equal(left(), 12); many = 23; await d.look(); assert.equal(left(), 11); d.clock.now += 4000
  many = 0; await d.look(); assert.equal(left(), 11); d.clock.now += 4000; await d.trade.bulk('Standard', 'orb'); assert.equal(left(), 11, 'satıcısı olmayan eşya da düşmez'); d.reopen(); assert.equal(left(), 11); assert.deepEqual(d.sent, ['search', 'search', 'fetch', 'search', 'exchange'])
  const old = createGuard({ sent: { search: [1e12 - 1000, 1e12 - 500], fetch: [] }, faults: [], silent: 0, until: 0 }, 1e12); assert.equal(old.rights(1e12).left, 10, 'eski sürümün kaydında hepsi sayılır')
})
test('hak: hep boş dönse de hiçbir sınır aşılmaz; ekranda sayılan geri geliş yine gerçekle aynıdır', async () => {
  for (const find of [() => 0, (() => { let i = 0; return () => (i++ % 6 < 4 ? 0 : 23) })()]) {
    const d = desk(undefined, find), at: number[] = []
    for (let i = 0; i < 700; i++) { d.clock.now = Math.max(d.clock.now + 1, d.trade.state().until); at.push(d.clock.now); assert.ok((await d.look()).ok) } // açıldığı anda aranır
    for (const [max, sec] of CEILING.search) for (let i = max; i < at.length; i++) assert.ok(at[i]! - at[i - max]! >= sec * 1000, `${max}/${sec} sn aşıldı`)
    const r = d.trade.state().rights, t0 = d.clock.now
    for (let s = 0; s < 400; s++) { d.clock.now = t0 + s * 1000; assert.equal(d.trade.state().rights.left, r.left + r.back.filter((t) => t <= d.clock.now).length, `${s}. saniye`) }
  }
})
test('hak: hiç durmadan arayan da kilitlenmez; haklar yavaşlar, sitenin 6 saatlik sınırı aşılmaz, ara verince hız geri gelir', async () => {
  const d = desk(), at: number[] = [], t0 = d.clock.now; let longest = 0
  while (d.clock.now < t0 + 12 * 3_600_000) { const s = d.trade.state(); assert.equal(s.lock, null); longest = Math.max(longest, s.until - d.clock.now); d.clock.now = Math.max(d.clock.now + 1, s.until); assert.ok((await d.look()).ok); at.push(d.clock.now) }
  assert.ok(longest <= 270_000, `en uzun ${longest} ms`); let old = 0; at.forEach((t, i) => { while (at[old]! <= t - 21_600_000) old++; assert.ok(i - old + 1 <= 540, String(i - old + 1)) })
  const hour = (h: number) => at.filter((t) => t >= t0 + h * 3_600_000 && t < t0 + (h + 1) * 3_600_000).length; assert.ok(hour(0) >= 150, `ilk saatte ${hour(0)}`); assert.ok(hour(5) >= 28)
  assert.equal(d.trade.state().rights.every, 120_000); d.clock.now += 6 * 3_600_000; await d.look(); assert.equal(d.trade.state().rights.every, RIGHTS.every)
})
test('hak: sitenin beğenmediği aramalar gün boyu birikip uygulamayı kapatmaz', () => {
  const T0 = 1e12, g = createGuard(undefined, T0); let now = T0
  for (let i = 0; i < 40; i++) { g.fault(now); assert.equal(g.lock(now), null); assert.equal(g.readyAt('search', now), now + 10_000, 'seyrek gelen hep kısa sürer'); now += 900_000 }
  g.fault(now); assert.equal(g.readyAt('search', now), now + 600_000, 'günde 40 taneden sonra on dakika, daha uzun değil'); now += 86_400_001
  let sent = 0; const start = now; while (now < start + 3_600_000) { g.fault(now); sent++; assert.equal(g.lock(now), null); now = g.readyAt('search', now) } assert.ok(sent <= 25, `bir saatte ${sent}`)
  while (now < start + 86_000_000) { g.fault(now); sent++; now = g.readyAt('search', now) } assert.ok(sent <= 180, `bir günde ${sent}`)
})
test('hak: kayıttaki bozuk değerler hesabı bozmaz, eski kayıttan da doğru sayılır', () => {
  assert.equal(markOf([]).n, 12); assert.equal(markOf([1000]).n, 11); assert.equal(markOf(Array<number>(50).fill(1000)).n, 0); assert.equal(markOf([1000, 2000], [1000]).n, 11)
  const T0 = 1e12, sent = Array.from({ length: 6 }, (_, i) => T0 - 6000 + i * 1000), left = (mark: unknown) => createGuard({ sent: { search: sent, fetch: [] }, faults: [], silent: 0, until: 0, mark }, T0).rights(T0).left
  for (const bad of [undefined, null, 5, {}, { n: 99, at: T0, every: 15_000 }, { n: -1, at: T0, every: 15_000 }, { n: 12, at: T0, every: 1 }, { n: 12, at: 'x', every: 15_000 }]) assert.equal(left(bad), 6, JSON.stringify(bad)); assert.equal(left({ n: 3, at: T0 + 9e9, every: 15_000 }), 3, 'saat geri alındı')
})
