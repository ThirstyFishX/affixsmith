import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { SEARCH_SEED, learn, othersToo, readyAt, spend } from '../src/core/limits.ts'
import { onClock, readListing, unmark } from '../src/core/listings.ts'
import { bulkBody, goodCode } from '../src/core/bulk.ts'
import { createTrade } from '../src/main/trade.ts'

/** Sitenin gerçek yanıtının biçimi; satıcı ve item uydurma. */
const raw = (id: string, over: object = {}) => ({
  id, listing: { indexed: '2026-12-18T09:17:48Z', price: { type: '~b/o', amount: 3, currency: 'exalted' }, fee: 100, account: { name: 'Deneme#0000', online: null }, whisper: '@Deneme Hi' },
  item: { name: 'Test Shell', typeLine: 'Vile Robe', baseType: 'Vile Robe', rarity: 'Rare', ilvl: 75, identified: true, corrupted: true, icon: 'https://web.poecdn.com/x.png', sockets: [{ group: 0, type: 'rune' }], properties: [{ name: 'Body Armour', values: [] }, { name: '[EnergyShield|Energy Shield]', values: [['342', 1]] }],
    runeMods: [{ description: '[ShamanOnlyMods|Bonded]: +40 to maximum Life' }], explicitMods: [{ description: '100% increased [EnergyShield|Energy Shield]', hash: 'stat.explicit.stat_4015621042', mods: [{ name: 'Unassailable', tier: 'P2' }] }, '+5 to [Strength]'], veiledMods: ['Suffix01'] }, ...over,
})
const IDS = Array.from({ length: 23 }, (_, i) => String(i).padStart(64, 'a'))
const offer = (id: string, pay: number, get: number, currency = 'divine') => ({ id, listing: { indexed: '2026-12-18T09:17:48Z', account: { name: 'Deneme#0000', online: {} }, offers: [{ exchange: { currency, amount: pay }, item: { amount: get, stock: 7 } }] } })
type Reply = { status?: number; headers?: Record<string, string>; body?: unknown; text?: string }
function site(reply: (url: string) => Reply | undefined = () => undefined, file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'trade-')), 'limit.json')) {
  const calls: { url: string; method: string; body: string | undefined }[] = [], lines: string[] = [], clock = { now: 1_000_000_000, idle: false }
  const trade = createTrade({
    file, now: () => clock.now, gesture: () => !clock.idle, log: (l) => lines.push(l), onState: () => {}, allowed: () => true,
    fetch: async (url, init) => {
      calls.push({ url, method: init.method, body: init.body })
      const r = reply(url) ?? {}, search = url.includes('/search/'), bulk = url.includes('/exchange/')
      const h: Record<string, string> = { 'content-type': 'application/json', ...r.headers }
      return { status: r.status ?? 200, headers: { get: (n) => h[n.toLowerCase()] ?? null }, text: async () => r.text ?? JSON.stringify(r.body ?? (bulk ? { id: 'Blk_9', total: 2, result: { a: offer('a', 20, 1), b: offer('b', 190, 10, 'mirror'), c: null, d: { id: 'd' } } } : search ? { id: 'Abc_123', total: 23, result: IDS } : { result: url.split('fetch/')[1]!.split('?')[0]!.split(',').map((id) => raw(id)) })) }
    },
  })
  return { trade, calls, lines, clock, file }
}
const Q = JSON.stringify({ query: { status: { option: 'securable' } }, sort: { price: 'asc' }, evil: 1 })
/** Her seferinde başka bir arama. */
let nth = 0
const other = () => JSON.stringify({ query: { status: { option: 'any' }, n: nth++ } })

test('pazar: bir tıklama bir arama ve ilk on ilan; devamı yalnızca istenince gelir', async () => {
  const { trade, calls } = site(), a = await trade.search(' Standard ', Q)
  assert.ok(a.ok); assert.equal(a.list.length, 10); assert.equal(a.total, 23); assert.equal(a.left, 13)
  assert.deepEqual(calls.map((c) => c.method), ['POST', 'GET'])
  assert.equal(calls[0]!.url, 'https://www.pathofexile.com/api/trade2/search/poe2/Standard'); assert.deepEqual(JSON.parse(calls[0]!.body!), { query: { status: { option: 'securable' } }, sort: { price: 'asc' } })
  assert.ok(calls.every((c) => new URL(c.url).hostname === 'www.pathofexile.com'))
  const b = await trade.more(a.no); assert.ok(b.ok && b.list.length === 10 && b.left === 3); assert.equal(calls.length, 3)
  const c = await trade.more(a.no); assert.ok(c.ok && c.list.length === 3 && c.left === 0)
  const d = await trade.more(a.no); assert.ok(d.ok && !d.list.length); assert.equal(calls.length, 4) // bitince boş istek atılmaz
  assert.equal((await trade.more(99)).ok, false); assert.equal(trade.page(a.no), 'https://pathofexile2.com/trade/search/poe2/Standard/Abc_123'); assert.equal(trade.page(99), null)
})
test('pazar: geçersiz lig veya arama siteye hiç gitmez; aynı arama yoldayken yeniden gönderilmez', async () => {
  const { trade, calls } = site()
  for (const [l, q] of [['../account', Q], ['', Q], [5, Q], ['Standard', 'bozuk'], ['Standard', '{}']]) assert.equal((await trade.search(l, q)).ok, false)
  assert.equal(calls.length, 0)
  const both = await Promise.all([trade.search('Standard', Q), trade.search('Standard', Q)])
  assert.deepEqual(both.map((x) => x.ok && x.list.length), [10, 10]); assert.equal(calls.length, 2)
})
test('arama sürerken başka iteme basınca yenisi hemen başlar; bırakılanın ilanları istenmez, dönülürse yalnızca onlar istenir', async () => {
  const s = site(), gates: (() => void)[] = [], slow = createTrade({ file: path.join(path.dirname(s.file), 'iki.json'), now: () => s.clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, onTotal: (n) => totals.push(n),
    fetch: async (url, init) => { sent.push(url.includes('/search/') ? `ara ${JSON.parse(init.body!).query.n}` : 'ilan'); await new Promise<void>((r) => gates.push(r)); const h: Record<string, string> = { 'content-type': 'application/json' }; return { status: 200, headers: { get: (n) => h[n] ?? null }, text: async () => JSON.stringify(url.includes('/search/') ? { id: 'Abc_1', total: 23, result: IDS } : { result: [raw('x')] }) } } })
  const totals: number[] = [], sent: string[] = [], q = (n: number) => JSON.stringify({ query: { n } }), tick = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }
  const a = slow.search('Standard', q(1)); await tick(); const b = slow.search('Standard', q(2)); await tick(); assert.deepEqual(sent, ['ara 1', 'ara 2'])
  const c = await slow.search('Standard', q(3)); assert.ok(!c.ok && /sürüyor/.test(c.text)); assert.equal(sent.length, 2, 'yolda en çok iki arama olur')
  gates[0]!(); assert.equal((await a).ok, false); await tick(); assert.deepEqual([sent.length, totals.length], [2, 0], 'bırakılan aramanın ilanları istenmez, sayısı yazılmaz')
  gates[1]!(); await tick(); assert.deepEqual([sent.at(-1), sent.length, totals], ['ilan', 3, [23]]); gates[2]!(); const got = await b; assert.ok(got.ok && got.list.length === 1)
  const back = slow.search('Standard', q(1)); await tick(); assert.deepEqual(sent, ['ara 1', 'ara 2', 'ilan', 'ilan'], 'geri dönünce arama yinelenmez'); gates[3]!(); assert.ok((await back).ok)
})
test('pazar: geri sayım bilgisayarın saatine göredir, saat uygulama açıkken düzeltilse de', async () => {
  const { trade, clock } = site(); for (let i = 0; i < 4; i++) assert.ok((await trade.search('Standard', other())).ok)
  const s = trade.state(), H = 3_600_000, seen = onClock({ ...s, bulk: 0, lock: { until: clock.now + 600_000, why: 'site' } }, -3 * H)
  assert.deepEqual([seen.until, seen.lock!.until, seen.hurry], [s.until - 3 * H, clock.now + 600_000 - 3 * H, 0]); assert.equal(onClock({ ...s, hurry: 5000 }, 5).hurry, 5005); assert.equal(seen.bulk, 0, 'beklenmiyorsa beklenmez'); assert.equal(onClock(s, 5).lock, null)
  const main = fs.readFileSync(new URL('../src/main/main.ts', import.meta.url), 'utf8'); assert.equal(main.match(/'trade-state'/g)!.length, 3); assert.equal(main.match(/'trade-state', (tradeNow|onClock\()/g)!.length, 3, 'ekrana giden her durum çevrilir')
})
test('pazar: on saniyede en çok dört arama; süre dolunca yeniden açılır', async () => {
  const { trade, calls, clock } = site()
  for (let i = 0; i < 4; i++) assert.ok((await trade.search('Standard', other())).ok)
  const no = await trade.search('Standard', other())
  assert.ok(!no.ok && no.why === 'wait' && no.until === clock.now + 10_000); assert.equal(calls.length, 8); assert.deepEqual([trade.state().until, trade.state().resting], [clock.now + 10_000, null])
  clock.now += 10_001
  assert.ok((await trade.search('Standard', other())).ok)
})
test('pazar: tıklama olmadan arama ve devam isteği siteye gitmez', async () => {
  const { trade, calls, clock } = site(); clock.idle = true
  for (let i = 0; i < 50; i++) assert.equal((await trade.search('Standard', other())).ok, false)
  assert.equal(calls.length, 0); clock.idle = false
  const a = await trade.search('Standard', Q); assert.ok(a.ok); clock.idle = true
  assert.equal((await trade.more(a.no)).ok, false); assert.equal(calls.length, 2)
})
test('pazar: aynı arama bir dakika içinde siteye yeniden sorulmaz, eldeki bütün ilanlar gelir', async () => {
  const { trade, calls, clock } = site(), a = await trade.search('Standard', Q); assert.ok(a.ok); await trade.more(a.no); await trade.search('Standard', other()); assert.equal(calls.length, 5)
  clock.now += 59_000; const b = await trade.search('Standard', Q); assert.ok(b.ok); assert.deepEqual([b.no, b.list.length, b.left, b.at, calls.length], [a.no, 20, 3, a.at, 5])
  clock.now += 2000; const c = await trade.search('Standard', Q); assert.ok(c.ok); assert.deepEqual([c.no === a.no, calls.length, c.at], [false, 7, clock.now])
})
test('pazar: filtre reddi bekletmez, ancak üst üste çok gelirse kısa bir ara olur, kilitlemez; reddedilen arama bir daha gönderilmez', async () => {
  const { trade, calls, clock } = site(() => ({ status: 400, body: { error: { code: 2, message: 'Query is too complex' } } })), gaps: number[] = []
  const first = await trade.search('Standard', Q); assert.deepEqual([first.ok, !first.ok && first.complex], [false, true])
  for (let i = 0; i < 12; i++) { const s = trade.state(), wait = s.resting ? (s.until - clock.now) / 1000 : 0; assert.equal(s.resting, wait ? 'odd' : null); assert.equal(s.lock, null); gaps.push(wait); clock.now = Math.max(clock.now + 3000, s.until + 1); const same = await trade.search('Standard', Q); assert.ok(!same.ok && /çok filtreyi/.test(same.text)); assert.equal(calls.length, i + 1); await trade.search('Standard', other()) }
  assert.deepEqual(gaps, [0, 0, 0, 0, 15, 15, 15, 15, 15, 15, 60, 60]); assert.equal(calls.length, 13)
})
test('pazar: internet yokken üst üste basmak istek yağdırmaz, dönünce hemen düzelir', async () => {
  let down = true; const { trade, calls, clock } = site(() => { if (down) throw new TypeError('ağ yok'); return undefined })
  for (let i = 0; i < 600; i++) { await trade.search('Standard', other()); clock.now += 1000 }
  assert.ok(calls.length <= 13, String(calls.length)); assert.equal(trade.state().resting, 'down'); down = false; clock.now += 60_000
  assert.ok((await trade.search('Standard', other())).ok); assert.equal(trade.state().resting, null)
})
test('pazar: sayaç dosyası bozuksa önce beklenir; saat geri alınınca ne açılır ne sonsuza dek kilitlenir', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'trade-')), 'limit.json'); fs.writeFileSync(file, '{"search":')
  const { trade, calls, clock } = site(undefined, file); assert.equal((await trade.search('Standard', Q)).ok, false); assert.equal(calls.length, 0); clock.now += 60_001
  for (let i = 0; i < 4; i++) await trade.search('Standard', other()); assert.equal(calls.length, 8)
  const back = createTrade({ file, now: () => clock.now - 5 * 86_400_000, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: async () => { throw new Error('atılmamalıydı') } })
  const u = back.state().until - (clock.now - 5 * 86_400_000); assert.ok(u > 0 && u <= 10_000, String(u))
  // Saat bir saat geri alınıp uygulama yeniden açılırsa sayaç yine boşalır: aramalar "şimdi"de takılı kalmaz
  let now = clock.now - 3_600_000; const late = createTrade({ file, now: () => now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: async () => { throw new Error('atılmamalıydı') } })
  assert.ok(late.state().until > now); now += 10_001; assert.ok(late.state().until <= now, `${late.state().until - now} ms daha kapalı`)
})
test('pazar: başka programın aramaları da sayılır, sitenin sayacı esas alınır', () => {
  const now = 5_000_000, head = (state: string) => (n: string) => ({ 'x-rate-limit-rules': 'Ip', 'x-rate-limit-Ip': '5:10:60,30:300:1800', 'x-rate-limit-Ip-state': state })[n] ?? null
  let l = learn(spend(SEARCH_SEED(), now), head('1:10:0,29:300:0'), now)
  assert.equal(readyAt(l, now), now + 300_000); assert.equal(readyAt(l, now + 300_001), 0)
  l = learn(l, head('1:10:0,2:300:0'), now + 1000); assert.equal(readyAt(l, now + 1000), 0) // site daha az sayıyorsa açılır
  assert.equal(readyAt(learn(l, head('6:10:60,7:300:0'), now), now), now + 60_000) // süren ceza
})
test('pazar: yoldaki aramamız sitenin sayısında henüz yoksa unutulmaz, sonra başkasının sanılmaz', () => {
  const says = (used: number) => (n: string) => ({ 'x-rate-limit-rules': 'Ip', 'x-rate-limit-ip': '30:300:1800', 'x-rate-limit-ip-state': `${used}:300:0` })[n.toLowerCase()] ?? null, t0 = 1e12
  const two = spend(spend(SEARCH_SEED(), t0), t0 + 3000), first = learn(two, says(1), t0 + 5000, 1), second = learn(first, says(2), t0 + 8000)
  assert.deepEqual([first, second].map((l) => [l.tiers[0]!.hits.length, l.tiers[0]!.theirs?.length ?? 0]), [[2, 0], [2, 0]]); assert.equal(learn(two, says(1), t0 + 5000).tiers[0]!.hits.length, 1, 'yolda bir şey yoksa sitenin sayısı geçerlidir')
})
test('pazar: aynı internetten başkası da ararken yer bırakılır; kendi isteklerimiz başkası sanılmaz', () => {
  const t0 = 5_000_000_000, rules = [[5, 10], [15, 60], [30, 300], [600, 21_600]] as const
  /** Verilen anlarda biz, öbür anlarda başkası arar; site ikisini birlikte sayar. */
  const run = (mine: number[], theirs: number[], late = 0) => {
    let l = SEARCH_SEED()
    for (const m of mine) { const now = t0 + m * 1000; l = spend(l, now); const all = [...mine, ...theirs].filter((x) => x <= m)
      l = learn(l, (n) => ({ 'x-rate-limit-rules': 'Ip', 'x-rate-limit-Ip': rules.map((r) => `${r[0]}:${r[1]}:60`).join(), 'x-rate-limit-Ip-state': rules.map((r) => `${all.filter((x) => x > m - r[1] - late).length}:${r[1]}:0`).join() })[n] ?? null, now) }
    return l
  }
  const every = (gap: number, from: number, to: number) => Array.from({ length: Math.floor((to - from) / gap) + 1 }, (_, i) => from + i * gap)
  // Yalnızız: sitenin saati birkaç saniye şaşsa da kimse var sanılmaz ve beş dakikada 22'ye kadar aranır
  const alone = run(every(15, 0, 600), [], 5); assert.equal(othersToo(alone, t0 + 600_000), false); assert.equal(readyAt(alone, t0 + 600_000), 0)
  // Öbürü bir dakikadır 12 saniyede bir arıyor: sitede yer varken beklenmez, birlikte sınırın dörtte üçü dolunca beklenir
  const some = run([10, 30, 50, 61, 62], every(12, 2, 62)), both = run([10, 30, 50, 58, 60, 62], every(12, 2, 62)), now = t0 + 62_000; assert.ok(othersToo(both, now)); assert.equal(readyAt(some, now), 0); assert.ok(readyAt(both, now) > now && readyAt(both, now) <= now + 60_000)
  assert.equal(readyAt(both, now + 400_000), 0, 'o susunca yer açılır')
  // Saatlerdir birlikte aranıyor: altı saatlik sınırda da dörtte üçte durulur
  const long = run(every(60, 0, 13_000), every(60, 30, 13_000)), end = t0 + 13_030_000; assert.ok(readyAt(long, end) === 0); const more = run(every(50, 0, 15_000), every(50, 25, 15_000)); assert.ok(readyAt(more, t0 + 15_000_000) > t0 + 15_000_000)
})
test('pazar: 429 gelince yeniden denemez, yazılan süreyi bekler; yeniden açmak sayacı sıfırlamaz', async () => {
  const { trade, calls, clock, file } = site(() => ({ status: 429, headers: { 'retry-after': '1800', 'content-type': 'text/html' }, text: 'x' }))
  const a = await trade.search('Standard', Q); assert.ok(!a.ok && a.why === 'wait' && a.until === clock.now + 1_805_000)
  assert.equal((await trade.search('Standard', other())).ok, false); assert.equal(calls.length, 1)
  const again = createTrade({ file, now: () => clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: async () => { throw new Error('istek atılmamalıydı') } })
  assert.equal(again.state().until, clock.now + 1_805_000); assert.equal((await again.search('Standard', Q)).ok, false)
})
test('iki arama yoldayken site birini geri çevirirse öbürünün ilanları bile istenmez; süre ve neden, geç gelen yanıtla değişmez', async () => {
  const good = { status: 200, headers: {}, text: JSON.stringify({ id: 'Abc_1', total: 23, result: IDS }) }, limit = { status: 429, headers: { 'retry-after': '1800', 'x-rate-limit-rules': 'Ip' }, text: '{}' }, brief = { status: 429, headers: { 'retry-after': '10', 'x-rate-limit-rules': 'Ip' }, text: '{}' }, human = { status: 403, headers: { 'content-type': 'text/html' }, text: '<html>' }, down = null
  const filter = { status: 400, headers: {}, text: '{"error":{"message":"x"}}' }, broken = { status: 500, headers: {}, text: '{}' }
  type R = { status: number; headers: Record<string, string>; text: string } | null
  // İlk gelen yanıt, ikinci gelen, susma (sn), kilidin nedeni, kilitteki yazı, günlük ret sayısı
  const cases: [string, R, R, number, string | undefined, RegExp | null, number][] = [
    ['sınır, sonra iyi', limit, good, 1805, 'site', null, 0], ['doğrulama, sonra iyi', human, good, 15, undefined, null, 1], ['doğrulama, sonra kopma', human, down, 15, undefined, null, 1], ['doğrulama, sonra 500', human, broken, 15, undefined, null, 1], ['doğrulama, sonra filtre hatası', human, filter, 15, undefined, null, 2],
    ['iki kez sınır', limit, limit, 1805, 'site', null, 0], ['iki kez doğrulama', human, human, 15, undefined, null, 2], ['kopma, sonra iyi', down, good, 5, undefined, null, 0], ['iki kez kopma', down, down, 5, undefined, null, 0], ['kopma, sonra sınır', down, limit, 1805, 'site', null, 0], ['sınır, sonra doğrulama', limit, human, 1805, 'site', /insan/, 1], ['doğrulama, sonra kısa sınır', human, brief, 17, undefined, null, 1], ['durum başlığı daha uzun', { ...brief, headers: { ...brief.headers, 'x-rate-limit-ip': '5:10:60,15:60:300', 'x-rate-limit-ip-state': '6:10:60,16:60:900' } }, good, 905, 'site', null, 0],
  ]
  for (const swap of [false, true]) for (const [what, one, two, secs, why, text, faults] of cases) { // swap: geri çevrilen, bırakılan arama ya da ekrandaki arama
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'trade-')), 'limit.json'), gates: ((r: R) => void)[] = [], clock = { now: 1e12 }; let sent = 0
    const t = createTrade({ file, now: () => clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: async () => { sent++; const r = await new Promise<R>((go) => gates.push(go)); if (!r) throw new TypeError('ağ yok'); const h: Record<string, string> = { 'content-type': 'application/json', ...r.headers }; return { status: r.status, headers: { get: (n) => h[n.toLowerCase()] ?? null }, text: async () => r.text } } })
    const a = t.search('Standard', other()), b = t.search('Standard', other()), tick = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }; await tick(); assert.equal(sent, 2, what)
    const order = swap ? [1, 0] as const : [0, 1] as const; gates[order[0]]!(one); await tick(); clock.now += 2000; gates[order[1]]!(two); await Promise.all([a, b])
    assert.equal(sent, 2, `${what}: ardından hiçbir istek çıkmaz`); const s = t.state(), first = 1e12 + secs * 1000; assert.ok(s.until >= first && s.until <= first + 2000, `${what}: ${(s.until - 1e12) / 1000}`)
    assert.equal(s.lock?.why, why, what); if (text) assert.match(s.lock?.text ?? '', text, what); assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).guard.faults.length, faults, what)
    await t.search('Standard', other()); await t.bulk('Standard', 'orb'); await t.more(1); assert.equal(sent, 2, `${what}: susma sürerken basış da gitmez`)
  }
})
test('pazar: tarayıcı doğrulaması geçilmeye çalışılmaz', async () => {
  for (const r of [{ status: 403, headers: { 'content-type': 'text/html' }, text: '<html>' }, { status: 429, headers: { 'cf-mitigated': 'challenge' } }, { status: 429, text: 'x' }, { status: 200, headers: { 'content-type': 'text/html' }, text: '<html>' }] as Reply[]) {
    const { trade, calls } = site(() => r), a = await trade.search('Standard', Q)
    assert.ok(!a.ok && a.why === 'check'); await trade.search('Standard', other()); assert.equal(calls.length, 1, 'doğrulamadan sonra da susulur'); assert.ok(trade.state().resting)
  }
})
test('pazar: hata iletisi gösterilir, ilan sayfası gelmezse arama yine de durur', async () => {
  const bad = site(() => ({ status: 400, body: { error: { code: 2, message: 'Unknown league' } } })), a = await bad.trade.search('Standard', Q)
  assert.ok(!a.ok && /Unknown league/.test(a.text))
  const half = site((u) => (u.includes('/fetch/') ? { status: 500, text: '{}' } : undefined)), b = await half.trade.search('Standard', Q)
  assert.ok(b.ok && b.problem?.why === 'error' && b.left === 23); half.clock.now += 6000; await half.trade.search('Standard', Q); assert.deepEqual(half.calls.map((c) => c.method), ['POST', 'GET', 'GET'], 'arama yinelenmez, yalnızca ilanlar yeniden istenir')
})
test('pazar: diske yalnızca sayaç yazılır; günlükte arama, satıcı ve ilan bilgisi yok', async () => {
  const { trade, lines, file } = site(); await trade.search('Standard', Q)
  const saved = fs.readFileSync(file, 'utf8'); assert.deepEqual(Object.keys(JSON.parse(saved)), ['search', 'fetch', 'exchange', 'guard'])
  for (const t of [saved, ...lines]) assert.doesNotMatch(t, /Deneme|Standard|Vile|Abc_123|cookie|POESESSID/i)
  assert.deepEqual(Object.keys(trade.state()), ['until', 'bulk', 'resting', 'allowed', 'lock', 'hurry'])
})
test('ilan: köşeli parantezler temizlenir, mod türü ve kademesi okunur, eksik alan çökertmez', () => {
  assert.equal(unmark('+39% to [Resistances|Lightning Resistance] [Efficiency]'), '+39% to Lightning Resistance Efficiency')
  const l = readListing(raw(IDS[0]!))!
  assert.deepEqual([l.name, l.base, l.amount, l.currency, l.instant, l.state, l.sockets, l.props, l.flags], ['Test Shell', 'Vile Robe', 3, 'exalted', true, 'offline', 1, ['Energy Shield: 342'], ['Corrupted']])
  assert.deepEqual(l.mods, [{ text: '100% increased Energy Shield', kind: 'explicit', tier: 'P2', stat: 'explicit.stat_4015621042', from: [{ name: 'Unassailable', tier: 'P2' }] }, { text: '+5 to Strength', kind: 'explicit', tier: null, stat: null }, { text: 'Unrevealed Suffix', kind: 'unrevealed', tier: null, stat: null }])
  for (const x of [null, {}, { id: 'x' }, { id: 'x', item: {}, listing: {} }, { id: 'x', item: { explicitMods: [null, 5, {}], properties: [null], sockets: 'a' }, listing: { price: null, account: null } }]) assert.doesNotThrow(() => readListing(x as never))
})
test('toplu ilan: bir basış bir istek; gövdeyi uygulama kurar, bir dakika içinde yeniden sorulmaz, devamı yoktur', async () => {
  const { trade, calls, clock } = site(), a = await trade.bulk(' Standard ', 'omen-of-light')
  assert.ok(a.ok); assert.equal(calls.length, 1); assert.equal(calls[0]!.url, 'https://www.pathofexile.com/api/trade2/exchange/poe2/Standard'); assert.equal(calls[0]!.method, 'POST')
  assert.deepEqual(JSON.parse(calls[0]!.body!), { engine: 'new', query: { status: { option: 'online' }, have: ['exalted', 'divine', 'chaos'], want: ['omen-of-light'] }, sort: { have: 'asc' } })
  assert.deepEqual(a.list, [{ id: 'a', seller: 'Deneme#0000', state: 'online', at: '2026-12-18T09:17:48Z', stock: 7, get: 1, pay: 20, currency: 'divine' }], 'bilinmeyen para birimi ve bozuk satır atlanır')
  assert.deepEqual(bulkBody('divine').query.have, ['exalted', 'chaos'], 'eşya kendisiyle ödenmez')
  assert.equal(trade.page(a.no), 'https://pathofexile2.com/trade/exchange/poe2/Standard/Blk_9')
  clock.now += 30_000; assert.ok((await trade.bulk('Standard', 'omen-of-light')).ok); assert.equal(calls.length, 1)
  assert.equal((await trade.more(a.no)).ok, false); assert.equal(calls.length, 1)
  clock.now += 31_000; await trade.bulk('Standard', 'omen-of-light'); assert.equal(calls.length, 2)
  for (const [l, c] of [['Standard', '../x'], ['Standard', 'A b'], ['Standard', 5], ['../x', 'divine'], ['Standard', { want: 'x' }]]) assert.equal((await trade.bulk(l, c)).ok, false)
  clock.idle = true; assert.equal((await trade.bulk('Standard', 'chaos')).ok, false); assert.equal(calls.length, 2, 'basılmadan istek gitmez')
})
test('toplu ilan: site vermiyorsa bu oturumda bir daha sorulmaz; reddettiği eşya yinelenmez; arama sayılır', async () => {
  const no = site((u) => (u.includes('exchange') ? { status: 403, body: { error: { message: 'Forbidden' } } } : undefined))
  assert.equal((await no.trade.bulk('Standard', 'chaos')).ok, false); no.clock.now = no.trade.state().bulk + 1
  const again = await no.trade.bulk('Standard', 'exalted'); assert.ok(!again.ok && /Sitede aç/.test(again.text)); assert.equal(no.calls.length, 1)
  const bad = site((u) => (u.includes('exchange') ? { status: 400, body: { error: { message: 'Unknown item' } } } : undefined))
  await bad.trade.bulk('Standard', 'yok-boyle'); bad.clock.now = bad.trade.state().bulk + 1
  const same = await bad.trade.bulk('Standard', 'yok-boyle'); assert.ok(!same.ok && /Unknown item/.test(same.text)); assert.equal(bad.calls.length, 1)
  const full = site(); await full.trade.bulk('Standard', 'chaos'); assert.equal((await full.trade.bulk('Standard', 'exalted')).ok, false, 'sınırı bilinene kadar on saniyede bir'); for (let i = 0; i < 3; i++) assert.ok((await full.trade.search('Standard', other())).ok)
  const fourth = await full.trade.search('Standard', other()); assert.ok(!fourth.ok && fourth.why === 'wait', 'on saniyede dört: toplu ilan da sayılır')
})
test('toplu ilan: 0.10.0 sayacı okununca arama hakkı sıfırlanmaz', async () => {
  const { trade, file, calls } = site(); for (let i = 0; i < 4; i++) await trade.search('Standard', other())
  const { exchange: _, ...old } = JSON.parse(fs.readFileSync(file, 'utf8')); fs.writeFileSync(file, JSON.stringify(old))
  const next = site(undefined, file), a = await next.trade.search('Standard', other()); assert.ok(!a.ok && a.why === 'wait'); assert.equal(calls.length, 8); assert.equal(next.calls.length, 0)
})
test('toplu ilan: para birimi kodu dışında bir şey adrese geçmez', () => {
  assert.deepEqual(['divine', 'a', '', 'a/b', '-x', 'x'.repeat(90)].map(goodCode), [true, false, false, false, false, false])
})

test('pazar: adres kapanmışsa (405) bu doğrulama sanılmaz, nedeni söylenir, uygulama kısa bir ara verir ama kapanmaz', async () => {
  const { trade, calls, clock, lines } = site(() => ({ status: 405, headers: { 'content-type': 'text/html', server: 'cloudflare' }, text: '<html><title>405 Not Allowed</title>' }))
  const a = await trade.search('Standard', other()); assert.ok(!a.ok); assert.match(a.text, /Seninle ilgili değil/); assert.doesNotMatch(a.text, /insan/)
  const s = trade.state(); assert.deepEqual([s.lock, s.resting, s.until - clock.now], [null, 'no', 15_000])
  assert.ok(lines.some((l) => /405.*text\/html, cloudflare, wait not given, “405 Not Allowed”/.test(l)), 'günlükte ne dediği yazar')
  clock.now += 14_000; await trade.search('Standard', other()); assert.equal(calls.length, 1); clock.now += 1001; await trade.search('Standard', other()); assert.equal(calls.length, 2, 'süre dolunca basan yine arar')
})
test('pazar: kullanıcı onaylamadıysa hiçbir istek çıkmaz', async () => {
  const calls: string[] = []; let yes = false
  const trade = createTrade({ file: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'trade-')), 'l.json'), now: () => 1e9, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => yes, fetch: async (u) => { calls.push(u); throw new Error('x') } })
  assert.equal(trade.state().allowed, false)
  for (const a of [await trade.search('Standard', other()), await trade.bulk('Standard', 'divine'), await trade.more(1)]) assert.ok(!a.ok && /kapalı/.test(a.text))
  assert.equal(calls.length, 0); yes = true; await trade.search('Standard', other()); assert.equal(calls.length, 1)
})

test('ilk yanıt gelince ilan sayısı hemen bildirilir, bunun için fazladan istek gitmez', async () => {
  const order: string[] = [], lines: string[] = [], clock = { now: 1e9 }
  const make = (total: number) => createTrade({ file: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'trade-')), 'l.json'), now: () => clock.now, gesture: () => true, log: (l) => lines.push(l), onState: () => {}, onTotal: (n) => order.push(`sayı ${n}`), allowed: () => true,
    fetch: async (u) => { const search = u.includes('/search/'); order.push(search ? 'arama' : 'ilanlar'); clock.now += search ? 3400 : 3600; return { status: 200, headers: { get: (n) => (n.toLowerCase() === 'content-type' ? 'application/json' : null) }, text: async () => JSON.stringify(search ? { id: 'Abc_123', total, result: total ? IDS : [] } : { result: [raw('a')] }) } } })
  const t = make(214), q = JSON.stringify({ query: { status: { option: 'any' } } })
  assert.ok((await t.search('Standard', q)).ok); assert.deepEqual(order, ['arama', 'sayı 214', 'ilanlar'])
  assert.match(lines[0]!, /^market: search 200 in 3400 ms, limit .*, asked for (all \d+ mods|\d+ of \d+ mods|no mods)$/); assert.match(lines[1]!, /^market: fetch 200 in 3600 ms, limit /) // ne kadar beklendiği günlükte, ne arandığı değil
  assert.ok((await t.search('Standard', q)).ok); assert.equal(order.length, 3) // eldekiler gösterilir
  order.length = 0; clock.now += 60_000; assert.ok((await make(0).search('Standard', q)).ok); assert.deepEqual(order, ['arama'])
})
