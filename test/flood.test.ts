import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { BOTH, CEILING, LADDER, createGuard, createTicket } from '../src/core/guard.ts'
import { createTrade, type TradeDeps } from '../src/main/trade.ts'
import { createWire } from '../src/main/wire.ts'

/**
 * Programı bilerek bozup istek yağdırmayı dener. Karşıda GGG'nin kurallarını uygulayan sahte bir site vardır: sınır aşılırsa
 * 429 ve ceza verir, sayacı IP'ye göre tutar (tarayıcı ve öbür programlar da oradan yer). Gerçek siteye istek atılmaz.
 * front: sınırların önündeki kapı. Aramayı ve ilan listesini birlikte sayar, dolunca başlık yazmadan 10 dakika kapatır (24 Aralık 2026'da görüldü).
 */
const RULES = { search: [[5, 10, 60], [15, 60, 300], [30, 300, 1800], [600, 21_600, 7200]], fetch: [[12, 4, 10], [16, 12, 60], [50, 300, 120], [1000, 21_600, 3600]], exchange: [[5, 15, 60], [10, 90, 300], [30, 300, 1800], [400, 21_600, 7200]] } as const
type Kind = keyof typeof RULES
function random(seed: number) { let x = seed; return () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296 } }
function ggg(clock: { now: number }, o: { headers?: boolean; flaky?: () => number; /** Kaç istekte kapanır, kaç saniyede sayar. */ front?: readonly [max: number, seconds: number] } = {}) {
  const [most, span] = o.front ?? [30, 300], door: number[] = []; let shut = 0
  const hits: Record<Kind, number[]> = { search: [], fetch: [], exchange: [] }, locked: Record<Kind, number> = { search: 0, fetch: 0, exchange: 0 }, ours: { t: number; kind: Kind; status: number; cookie: boolean; /** Sınır doldu, sitenin istediği süre (sn). */ wait?: number; /** Kapıda kaldı. */ front?: boolean }[] = []
  /** Aynı IP'den bir istek: bizden ya da başkasından. */
  const take = (kind: Kind): { status: number; wait: number } => {
    if (clock.now < locked[kind]) return { status: 429, wait: Math.ceil((locked[kind] - clock.now) / 1000) }
    hits[kind] = hits[kind].filter((t) => t > clock.now - 21_600_000); hits[kind].push(clock.now)
    for (const [max, sec, ban] of RULES[kind]) if (hits[kind].filter((t) => t > clock.now - sec * 1000).length > max) { locked[kind] = clock.now + ban * 1000; return { status: 429, wait: ban } }
    return { status: 200, wait: 0 }
  }
  const fetch: TradeDeps['fetch'] = async (url, init) => {
    const kind: Kind = url.includes('/search/') ? 'search' : url.includes('/exchange/') ? 'exchange' : 'fetch', bad = o.flaky?.() ?? 200
    door.push(clock.now); while (door[0]! <= clock.now - span * 1000) door.shift()
    if (clock.now >= shut && door.length > most) shut = clock.now + 600_000
    if (clock.now < shut) { const wait = Math.ceil((shut - clock.now) / 1000); ours.push({ t: clock.now, kind, status: 429, cookie: 'headers' in init, wait, front: true }); return { status: 429, headers: { get: (n) => (n.toLowerCase() === 'retry-after' ? String(wait) : n.toLowerCase() === 'content-type' ? 'text/html' : null) }, text: async () => '<html>' } }
    let { status, wait } = take(kind)
    if (status === 200 && bad !== 200) status = bad
    ours.push({ t: clock.now, kind, status, cookie: 'headers' in init, ...(status === 429 ? { wait } : {}) })
    if (status === 0) throw new TypeError('bağlantı koptu')
    const h: Record<string, string> = { 'content-type': 'application/json', ...(wait ? { 'retry-after': String(wait) } : {}) }
    if (o.headers !== false) { h['x-rate-limit-rules'] = 'Ip'; h['x-rate-limit-ip'] = RULES[kind].map((r) => r.join(':')).join(','); h['x-rate-limit-ip-state'] = RULES[kind].map(([, sec]) => `${hits[kind].filter((t) => t > clock.now - sec * 1000).length}:${sec}:${wait}`).join(',') }
    return { status, headers: { get: (n) => h[n.toLowerCase()] ?? null }, text: async () => JSON.stringify(status !== 200 ? { error: { message: 'x' } } : kind === 'exchange' ? { id: 'Blk_1', total: 0, result: {} } : kind === 'search' ? { id: 'Abc_123', total: 100, result: Array.from({ length: 100 }, (_, i) => String(i).padStart(64, 'a')) } : { result: [] }) }
  }
  return { fetch, ours, other: take }
}
const dir = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'flood-')), 'limit.json')
let n = 0
const query = () => JSON.stringify({ query: { n: n++ } })
/** Sonuç ne olursa olsun tutması gereken kurallar. */
function check(ours: ReturnType<typeof ggg>['ours'], what: string): void {
  for (const kind of ['search', 'fetch'] as const) for (const [max, sec] of CEILING[kind]) { const t = ours.filter((x) => x.kind === kind || (kind === 'search' && x.kind === 'exchange')) /* toplu ilan da aramadır */.map((x) => x.t); for (let i = max; i < t.length; i++) assert.ok(t[i]! - t[i - max]! >= sec * 1000, `${what}: ${kind} ${max}/${sec}s aşıldı`) }
  const all = ours.map((x) => x.t), room = BOTH.fetch + 1; for (let i = room; i < all.length; i++) assert.ok(all[i]! - all[i - room]! >= 300_000, `${what}: beş dakikada ${room} istekten fazlası gitti`)
  for (const x of ours) if (x.wait) { const next = ours.find((y) => y.t > x.t); if (next) assert.ok(next.t - x.t > x.wait * 1000, `${what}: site ${x.wait} saniye istemişken istek gitti`) }
  const bad = ours.filter((x) => x.status > 400 && x.status < 500 && !x.wait).map((x) => x.t), odd = ours.filter((x) => x.status === 400).map((x) => x.t)
  for (const t of odd) { const next = ours.find((x) => x.t > t); if (next) assert.ok(next.t - t >= 10_000, `${what}: filtre hatasından sonra erken istek`); assert.ok(odd.filter((x) => x <= t && x > t - 3_600_000).length <= 25, `${what}: bir saatte çok fazla filtre hatası`) }
  for (let i = 0; i < bad.length; i++) { const day = bad.filter((t) => t > bad[i]! - 86_400_000 && t <= bad[i]!).length, next = ours.find((x) => x.t > bad[i]!); if (next) assert.ok(next.t - bad[i]! >= LADDER[Math.min(day, LADDER.length) - 1]! * 1000, `${what}: redden sonra erken istek`) }
}

test('sel: döngüye giren bir pencere tıklama olmadan hiç, tek tıklamayla yalnızca bir arama yapabilir', async () => {
  const clock = { now: 1e12 }, g = ggg(clock), ticket = createTicket(() => clock.now), t = createTrade({ file: dir(), now: () => clock.now, gesture: ticket.take, log: () => {}, onState: () => {}, allowed: () => true, fetch: g.fetch })
  for (let i = 0; i < 20_000; i++) { await t.search('Standard', query()); await t.bulk('Standard', `orb-${i}`); clock.now += 50 }
  assert.equal(g.ours.length, 0); ticket.give()
  for (let i = 0; i < 20_000; i++) { await t.search('Standard', query()); await t.more(1); clock.now += 50 }
  assert.deepEqual(g.ours.map((x) => x.kind), ['search', 'fetch'])
  ticket.give(); clock.now += 5001; await t.search('Standard', query()); assert.equal(g.ours.length, 2, 'eski tıklama sayılmaz')
})
test('sel: tıklama kilidi de bozulsa, aynı anda binlerce istek istense de tavan aşılmaz ve 429 alınmaz', async () => {
  const clock = { now: 1e12 }, g = ggg(clock), file = dir(), make = () => createTrade({ file, now: () => clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: g.fetch })
  let t = make()
  for (let i = 0; i < 30_000; i++) {
    if (i % 7 === 0) t = make() // çöküp çöküp yeniden açılan uygulama: sayaç diskte durur
    await Promise.all([t.search('Standard', query()), t.search('Standard', query()), t.bulk('Standard', `orb-${i % 500}`), t.more(i % 40)]); if (i % 3 === 0) await t.bulk('Standard', `rune-${i % 500}`); clock.now += 900
  }
  check(g.ours, 'bozuk program'); assert.equal(g.ours.filter((x) => x.status !== 200).length, 0)
  assert.ok(g.ours.some((x) => x.kind === 'exchange')); const six = g.ours.filter((x) => x.kind !== 'fetch' && x.t < 1e12 + 21_600_000).length; assert.ok(six <= 540 && six > 350, String(six))
})
test('sel: site yavaşken itemden iteme geçilirse de tavan aşılmaz, 429 alınmaz, yolda en çok iki istek olur', async () => {
  for (const late of [false, true]) { // late: istek siteye de geç varır, site onu varınca sayar
    const clock = { now: 1e12 }, g = ggg(clock), due: { t: number; go: () => void }[] = [], r = random(9), seen: (string | undefined)[] = []
    const t = createTrade({ file: dir(), now: () => clock.now, gesture: () => true, log: () => {}, onState: (s) => seen.push(s.lock?.why), allowed: () => true, fetch: async (url, init) => { const t = clock.now + 1500 + r() * 6000; if (late) await new Promise<void>((go) => due.push({ t: clock.now + (t - clock.now) * r(), go })); const a = await g.fetch(url, init); await new Promise<void>((go) => due.push({ t, go })); return a } })
    let most = 0
    for (let i = 0; i < 6000; i++) {
      for (const x of due.filter((x) => x.t <= clock.now)) { due.splice(due.indexOf(x), 1); x.go() } for (let k = 0; k < 14; k++) await Promise.resolve()
      if (r() < 0.25) void (r() < 0.8 ? t.search('Standard', query()) : t.bulk('Standard', `orb-${i}`)); if (r() < 0.05) void t.more(1 + Math.floor(r() * 40)); most = Math.max(most, due.length); clock.now += 700
    }
    if (!late) check(g.ours, 'yavaş site'); assert.equal(g.ours.filter((x) => x.status !== 200).length, 0); assert.ok(g.ours.length > 200, String(g.ours.length)); assert.equal(most, 2, 'yolda en çok iki istek'); assert.ok(!seen.includes('others'), 'kendi aramamız başkasının sanılmadı')
  }
})
test('sel: aynı IP\'de tarayıcı ve başka bir program da ararken, site bozukken ve başlık yazmazken de kurallar tutar', async () => {
  for (let seed = 1; seed <= 12; seed++) {
    const r = random(seed), clock = { now: 1e12 }, g = ggg(clock, { headers: seed % 3 !== 0, ...(seed % 2 ? { flaky: () => { const x = r(); return x < 0.02 ? 500 : x < 0.04 ? 0 : x < 0.05 ? 400 : x < 0.055 ? 403 : 200 } } : {}) })
    const file = dir(); let t = createTrade({ file, now: () => clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: g.fetch })
    for (let i = 0; i < 6000; i++) {
      if (r() < 0.05) g.other(r() < 0.5 ? 'search' : 'fetch')
      if (r() < 0.01) t = createTrade({ file, now: () => clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: g.fetch })
      await (r() < 0.7 ? t.search('Standard', query()) : t.more(Math.floor(r() * 50))); clock.now += r() * 4000
    }
    check(g.ours, `tohum ${seed}`); const refused = g.ours.filter((x) => x.status > 400 && x.status < 500).length; assert.ok(refused <= 12, `tohum ${seed}: ${refused} ret`)
  }
})
/** Durmadan arayan bir oyuncu: hak olduğu anda arar. */
async function nonstop(front: readonly [number, number] | undefined, hours: number) {
  const clock = { now: 1e12 }, g = ggg(clock, front ? { front } : {}), file = dir(), make = () => createTrade({ file, now: () => clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: g.fetch })
  let t = make(), locked = ''; const end = clock.now + hours * 3_600_000
  while (clock.now < end) { await t.search('Standard', query()); const s = t.state(); if (s.lock) locked = s.lock.text ?? ''; if (g.ours.length % 50 === 0) t = make(); clock.now = Math.max(clock.now + 1000, s.until) }
  return { g, locked, refused: g.ours.filter((x) => x.status !== 200) }
}
test('kapıdaki sınır: durmadan arayan da beş dakikada 30 isteği geçmez, on dakikalık kapanmayı hiç görmez', async () => {
  const { g, refused, locked } = await nonstop(undefined, 6), search = g.ours.filter((x) => x.kind === 'search').length
  assert.deepEqual([refused.length, locked], [0, '']); assert.ok(search > 480, `${search} arama`); check(g.ours, 'durmadan arayan')
  const quarter = g.ours.filter((x) => x.kind === 'search' && x.t < 1e12 + 900_000).length; assert.ok(quarter >= 42, `ilk 15 dakikada ${quarter} arama`)
})
test('kapıdaki sınır başka türlü sayıyorsa bir kapanmadan öğrenilir, yinelenmez', async () => {
  for (const front of [[30, 600], [24, 300], [20, 300]] as const) {
    const { g, refused, locked } = await nonstop(front, 5), what = `${front[0]} istek / ${front[1]} sn`; check(g.ours, what)
    assert.ok(refused.length >= 1 && refused.length <= 2 && refused.every((x) => x.front), `${what}: ${refused.length} ret`); assert.match(locked, /pazar sitesi verdi/)
    const first = refused[0]!, next = g.ours.find((x) => x.t > first.t)!; assert.ok(next.t - first.t >= 605_000 && next.t - first.t < 610_000, `${what}: sitenin istediği süre beklenir, daha uzunu değil`)
  }
  // Az istekle kapanma: bağlantıyı başkası doldurmuş, bizim tavanımız düşmez
  const T0 = 1e12, few = createGuard({ sent: { search: [T0 - 20_000, T0], fetch: [T0 - 19_000] }, faults: [], silent: 0, until: 0 }, T0); few.limited(T0, 600_000, true); assert.equal(few.state(T0).front, undefined); assert.equal(few.lock(T0)!.until, T0 + 605_000)
  // Okunamayan kayıt sınırı bozmaz
  for (const front of [5, {}, { five: 1, ten: 1, at: T0 }, { five: 20, ten: 'x', at: T0 }, { five: 20, ten: 20, at: NaN }]) assert.equal(createGuard({ sent: { search: [], fetch: [] }, faults: [], silent: 0, until: 0, front }, T0).state(T0).front, undefined, JSON.stringify(front))
})
test('kapıdaki sınır: tek ret arama hakkını bir gün değil bir saat azaltır, aynı gün ikincisi bir gün', () => {
  const HOUR = 3_600_000, T0 = 1e12
  /** Beş dakikada art arda n fiyat kontrolü, sonra kapı reddeder. */
  const refuse = (g: ReturnType<typeof createGuard>, t: number, n = 9) => { for (let i = 0; i < n; i++) { g.spend('search', t - 200_000 + i * 20_000); g.spend('fetch', t - 199_500 + i * 20_000) } g.limited(t, 600_000, true) }
  /** O anda art arda kaç arama yapılabilir: beş dakikadaki sınır. */
  const room = (g: ReturnType<typeof createGuard>, t: number) => { const c = createGuard(JSON.parse(JSON.stringify(g.state(t))), t); let n = 0; for (let at = t; at < t + 280_000; at += 1000) if (c.readyAt('search', at) <= at) { c.spend('search', at); c.spend('fetch', at); n++ } return n }
  const fresh = room(createGuard(undefined, T0), T0); assert.equal(fresh, 14)
  const g = createGuard(undefined, T0 - HOUR); refuse(g, T0); g.limited(T0 + 200, 600_000, true); assert.equal(g.state(T0 + 300).front!.again, undefined, 'yoldaki ikinci istek ikinci ret sayılmaz')
  assert.equal(g.rights(T0 + 700_000).left, 7, 'ilk bir saatte on dakikaya bakılır'); assert.equal(room(g, T0 + HOUR + 1000), fresh, 'bir saat sonra eskisi gibi')
  refuse(g, T0 + 3 * HOUR); assert.equal(g.state(T0 + 3 * HOUR).front!.again, true); const day = room(g, T0 + 20 * HOUR); assert.ok(day >= 6 && day < 9, `ikinci retten sonra ${day}`); assert.equal(room(g, T0 + 28 * HOUR), fresh)
  assert.equal(createGuard(JSON.parse(JSON.stringify(g.state(T0 + 4 * HOUR))), T0 + 4 * HOUR).state(T0 + 4 * HOUR).front!.again, true, 'kapatıp açmak unutturmaz')
})
test('sel: site sınırı yanlış veya çok büyük yazsa bile kendi tavanımız geçerli', async () => {
  const clock = { now: 1e12 }, sent: { t: number; kind: Kind; status: number; cookie: boolean }[] = []
  const t = createTrade({ file: dir(), now: () => clock.now, gesture: () => true, log: () => {}, onState: () => {}, allowed: () => true, fetch: async (u) => { const kind = u.includes('/search/') ? 'search' as const : 'fetch' as const; sent.push({ t: clock.now, kind, status: 200, cookie: false }); const h: Record<string, string> = { 'content-type': 'application/json', 'x-rate-limit-rules': 'Ip', 'x-rate-limit-ip': '999999:1:1', 'x-rate-limit-ip-state': '0:1:0' }; return { status: 200, headers: { get: (k) => h[k.toLowerCase()] ?? null }, text: async () => JSON.stringify(kind === 'search' ? { id: 'Abc_123', total: 1, result: ['a'.repeat(64)] } : { result: [] }) } } })
  for (let i = 0; i < 5000; i++) { await t.search('Standard', query()); clock.now += 500 }
  check(sent, 'yanlış sınır')
})
test('kapı: yalnızca bilinen adresler; tavan dolunca istek ağa hiç çıkmaz, çerez ve yönlendirme yok', async () => {
  let now = 1e12; const out: { url: string; init: RequestInit }[] = [], log: string[] = []
  const wire = createWire({ now: () => now, log: (l) => { log.push(l) }, fetch: async (url, init) => { out.push({ url, init: init! }); return new Response('') } })
  for (const u of ['http://www.pathofexile.com/', 'https://evil.example/', 'https://www.pathofexile.com.evil.example/', 'https://www.pathofexile.com:8443/', 'https://poe.ninja/']) await assert.rejects(wire(u))
  assert.equal(out.length, 0); let ok = 0
  for (let i = 0; i < 100_000; i++) { await wire('https://www.pathofexile.com/api', { credentials: 'include', redirect: 'follow' } as RequestInit).then(() => ok++, () => {}); now += 864 }
  assert.equal(ok, out.length); assert.ok(ok <= 4 * 1450, String(ok)); assert.ok(out.every((x) => x.init.credentials === 'omit' && x.init.redirect === 'error')); assert.ok(log.length > 0 && log.length < 1000)
  const t = out.map((_, i) => i); assert.ok(t.length)
})
test('emniyet: okunamayan kayıt "az önce reddedildi" sayılır, ilk çalıştırma beklemez', () => {
  assert.equal(createGuard(undefined, 1000).readyAt('search', 1000), 0)
  for (const x of [null, 5, {}, { sent: {} }, { sent: { search: 1, fetch: [] } }]) assert.equal(createGuard(x, 1000).readyAt('search', 1000), 61_000, JSON.stringify(x))
  const g = createGuard({ sent: { search: [], fetch: [] }, faults: [], silent: 0, until: 9e15 }, 1000); assert.equal(g.readyAt('search', 1000), 1000 + 86_400_000)
})
