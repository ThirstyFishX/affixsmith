import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { adoptNames } from '../src/core/coverage.ts'
import { addEvent, cardOf, placeOf, readLine, type Event } from '../src/core/guide.ts'
import { EMPTY, record, trailOf } from '../src/core/heroes.ts'
import type { Dataset, Guide } from '../src/core/types.ts'
import { changesOf, rejectReason, summaryOf } from '../src/data/compare.ts'
import { buildGuide, readBonuses, readMarks, readSights } from '../src/data/guide.ts'
import { SIGHTS } from '../src/data/guide-sights.ts'
import { ASIDE, BONUSES, ORDER, POINTS, ROUTE, SAME } from '../src/data/guide-text.ts'
import { createGameLog, findGameLog, isGameLog } from '../src/main/game-log.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset, g = ds.guide!, none = new Set<string>()
/** "G1_2" -> bölge, "+2" -> puan; her olay bir dakika sonra. */
const events = (...what: string[]): Event[] => what.reduce<Event[]>((l, w, i) => addEvent(l, [`2026/12/12 ${String(10 + Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}:00`, w]), [])
/** Son oynanan karakterin durumu; hepsi rehber açıkken olmuş gibi. */
const follow = (guide: Guide, l: Event[]) => trailOf(guide, record(guide, EMPTY, l, '').heroes.at(-1))
const card = (...what: string[]) => cardOf(g, follow(g, events(...what)), none, none)
const HEAD = '2026/12/12 10:00:00 1234567 0a1b2c3d [DEBUG Client 4321] '

test('rehber metni: her adımın gittiği yer, ödülü ve iki dili var; bölge sırası tek', () => {
  const ids = new Set(g.areas.map((a) => a.id))
  assert.equal(ids.size, g.areas.length); assert.ok(g.areas.length >= 100); assert.deepEqual(g.gaps, []); assert.deepEqual(Object.keys(g.points).length, 12); assert.equal(Object.values(g.points).reduce((n, p) => n + p.n, 0), 24)
  for (const r of ROUTE) { assert.ok(ids.has(r.id), r.id); const keys = r.s.map((s) => s.t?.[0] ?? s.to); assert.equal(new Set(keys).size, keys.length, `${r.id}: aynı adım iki kez`) }
  for (const a of g.areas) for (const s of a.s) {
    for (const to of [s.to, s.need, s.till]) if (to) assert.ok(ids.has(to), `${a.id} -> ${to}`)
    assert.ok(s.t ? s.t.length === 2 && s.t.every((t) => t.trim().length > 2) : s.to, a.id); if (s.p) assert.ok(g.points[s.p], s.p); if (s.b) assert.ok(g.bonuses[s.b]?.length, s.b)
  }
  for (const p of Object.keys(POINTS)) assert.ok(g.areas.some((a) => a.s.some((s) => s.p === p)), p); for (const b of Object.keys(BONUSES)) assert.ok(g.areas.some((a) => a.s.some((s) => s.b === b)), b)
  for (const id of [...Object.values(SAME), ...Object.values(POINTS).flatMap((p) => p.at)]) assert.ok(ids.has(id), id); assert.ok(Object.keys(SIGHTS).length > 80)
})
test('rota: bütün campaign tek sırada; her bölge ve her adımın gittiği yer rotada, o bölgeden sonra', () => {
  const ids = new Set(ROUTE.map((r) => r.id)), first = (id: string) => ORDER.indexOf(id), trial = (id: string) => ROUTE.find((r) => r.id === id)!.s.every((s) => s.a)
  assert.equal(ORDER[0], 'G1_1'); assert.equal(ORDER.at(-1), 'G_Endgame_Town'); assert.deepEqual(g.order, ORDER)
  for (const [i, id] of ORDER.entries()) { assert.ok(ids.has(id) && !ASIDE.test(id), id); assert.notEqual(id, ORDER[i - 1], `${id} üst üste`) }
  for (const r of ROUTE) if (!r.skip && !trial(r.id)) assert.ok(ORDER.includes(r.id), `${r.id} rotada yok`)
  for (const r of ROUTE) if (ORDER.includes(r.id)) for (const s of r.s) if (s.to && !s.o && !s.a) assert.ok(ORDER.indexOf(s.to, first(r.id)) > first(r.id) || ORDER.lastIndexOf(s.to) > first(r.id), `${r.id} -> ${s.to}`)
  // Act'ler sırayla, geri dönülmez
  const act = (id: string) => g.areas.find((a) => a.id === id)!.act; for (let i = 1; i < ORDER.length; i++) assert.ok(act(ORDER[i]!) >= act(ORDER[i - 1]!), `${ORDER[i - 1]} -> ${ORDER[i]}`)
})
test('rota: oyuncunun yeri; satmak için Town, sıra dışı bölge ve atlanan durak onu şaşırtmaz', () => {
  const at = (...path: string[]) => placeOf(g, path), idx = (id: string, n = 1) => ORDER.reduce((f, x, i) => (f.n < n && x === id ? { i, n: f.n + 1 } : f), { i: -1, n: 0 }).i
  assert.equal(at(), -1); assert.equal(at('G1_1', 'G1_town', 'G1_2'), 2); assert.equal(at('HideoutFelled'), -1)
  const cem = ['G1_1', 'G1_town', 'G1_2', 'G1_4', 'G1_5', 'G1_town', 'G1_4', 'G1_6', 'G1_7', 'G1_9']
  assert.equal(at(...cem, 'G1_town'), idx('G1_9'), 'yarıda satmaya gitmek ileri atlatmaz'); assert.equal(at(...cem, 'G1_town', 'G1_9'), idx('G1_9'))
  assert.equal(at(...cem.slice(0, 5), 'G1_4'), idx('G1_4', 2), "Town'a uğramadan dönmek"); assert.equal(at(...cem.slice(0, 9), 'G1_8', 'G1_7', 'G1_9'), idx('G1_7', 3), 'sırayı değiştirip G1_9 sona kalınca')
  assert.equal(at(...cem.slice(0, 3), 'G1_3'), 2, 'rotada olmayan bölge yeri değiştirmez'); assert.equal(at('G1_7', 'G1_8'), idx('G1_8'), 'günlüğün ortasından başlayan karakter')
  const five = ORDER.slice(0, idx('G5_8_1') + 1); assert.equal(at(...five, 'G5_8_2'), idx('G5_8_2'), 'waypoint için kısa uğrama sonrakine atlatmaz'); assert.equal(at(...five, 'G5_8_2', 'G5_8_1', 'G5_9', 'G5_6'), idx('G5_6', 2))
  assert.equal(at(...ORDER), ORDER.length - 1)
})
test('rota: bölge bitmeden Town\'a düşen, geri girince yine o durakta; bitirip geçen ilerler', () => {
  const o = g.order!, town = new Set(g.areas.filter((a) => a.town).map((a) => a.id)), slips: string[] = []
  o.forEach((id, i) => { const next = o[i + 1]; if (town.has(id) || !next || !town.has(next)) return; const way = o.slice(0, i + 1); assert.equal(placeOf(g, [...way, next]), i + 1, id); if (placeOf(g, [...way, next, id]) !== i) slips.push(id); if (o[i + 2] && o[i + 2] !== id) assert.ok(placeOf(g, [...way, next, id, next, o[i + 2]!]) >= i + 2, id) })
  // Yalnızca rotanın Town'dan hemen sonra aynı bölgeye döndüğü yerler ayırt edilemez
  assert.ok(slips.every((id) => o.some((x, i) => x === id && town.has(o[i + 1]!) && o[i + 2] === id)), slips.join(' '))
})
test('rota: kartta sıradaki üç durak, önemli olanı ve act içindeki yer; rotası olmayan eski veride eskisi gibi', () => {
  const c = card('G1_1', 'G1_town', 'G1_2')!; assert.deepEqual([c.route!.at, c.route!.of, c.route!.on], [3, ORDER.indexOf('G2_1'), true]); assert.deepEqual(c.route!.stops.map((s) => s.id), ['G1_4', 'G1_5', 'G1_town'])
  assert.deepEqual(c.route!.stops.map((s) => s.tag), [null, null, 'town']); assert.equal(c.next, c.route!.stops[0]!.n)
  const start = card('G1_1')!; assert.deepEqual(start.route!.stops.map((s) => [s.id, s.tag]), [['G1_town', 'town'], ['G1_2', 'must'], ['G1_4', null]]); assert.match(start.route!.stops[1]!.why, /Cold Resistance/)
  const off = card('G1_1', 'G1_town', 'G1_2', 'G1_3')!; assert.equal(off.route!.on, false); assert.equal(off.route!.stops[0]!.id, 'G1_4', 'rota dışındayken sıradaki rotadaki yer')
  const sell = card(...['G1_1', 'G1_town', 'G1_2', 'G1_4', 'G1_5', 'G1_town', 'G1_4', 'G1_6', 'G1_7', 'G1_9'], 'G1_town')!; assert.equal(sell.route!.on, false); assert.equal(sell.next, 'Cemetery of the Eternals')
  const old: Guide = { ...g, order: undefined }, o = cardOf(old, follow(old, events('G1_1', 'G1_town', 'G1_2')), none, none)!; assert.equal(o.route, null); assert.equal(o.next, 'The Grelwood')
  assert.deepEqual(card(...ORDER)!.route!.stops, [], 'son durakta sıradaki yok')
  // Sırayı bozan oyuncu: gidilmeden geçilen durak, sıradakilerin başında kalır
  const upto = (id: string, n = 1) => { let k = 0; return ORDER.slice(0, ORDER.findIndex((x) => x === id && ++k === n)) }, next = (...path: string[]) => card(...path)!.route!.stops
  assert.deepEqual(next(...upto('G1_9'), 'G1_8', 'G1_7').map((s) => [s.id, !!s.back]), [['G1_9', true], ['G1_11', false], ['G1_13_1', false]])
  const venom = next(...upto('G3_3'), 'G3_3', 'G3_2_1'); assert.deepEqual([venom[0]!.id, venom[0]!.tag, venom[1]!.id], ['G3_4', 'must', 'G3_5'])
  assert.deepEqual(next(...upto('G4_town'), 'G4_town', 'G4_5_1').map((s) => s.id), ['G4_1_1', 'G4_1_2', 'G4_2_1']); assert.deepEqual(next(...upto('G6_1'), 'G6_1', 'G6_3', 'G6_1')[0]!.id, 'G6_2')
  assert.deepEqual(next('G1_6', 'G1_7').map((s) => [s.id, !!s.back]), [['G1_9', false], ['G1_7', false], ['G1_8', false]], 'günlüğün ortasından başlayan karakterde öncesi gidilmedi sayılmaz'); assert.ok(!next(...upto('G3_5'), 'G3_5', 'G3_6_1').some((s) => s.back), 'trial ve town gidilmedi sayılmaz')
  for (let i = 1; i < ORDER.length; i++) assert.ok(!card(...ORDER.slice(0, i))?.route?.stops.some((s) => s.back), `sırayla gidince geride kalan yok: ${ORDER[i - 1]}`)
})
test('günlük: yalnızca bölge, passive puanı ve giriş satırı okunur; sohbete yazılan aynısı sayılmaz, ad okunmaz', () => {
  assert.deepEqual(readLine(`${HEAD}Generating level 2 area "G1_2" with seed 123\r`), ['2026/12/12 10:00:00', 'G1_2'])
  assert.deepEqual(readLine(`${HEAD}Generating level 65 area "HideoutDreadnought" with seed 1`), ['2026/12/12 10:00:00', ''])
  assert.deepEqual(readLine(`${HEAD.replace('DEBUG', 'INFO')}: You have received 2 Passive Skill Points.`), ['2026/12/12 10:00:00', '+2'])
  assert.deepEqual(readLine(`${HEAD}Async connecting to fra01.login.pathofexile2.com:20481`), ['2026/12/12 10:00:00', '!'])
  for (const x of [`${HEAD}Async: connecting to a.login.b`, `${HEAD}#Async connecting to a.login.b`, `${HEAD}: Biri (Witch) is now level 12`, `${HEAD}: You have received 2 Weapon Set Passive Skill Points.`, `${HEAD}#Biri: Generating level 2 area "G1_2" with seed 1`, `${HEAD}@From Biri: : You have received 2 Passive Skill Points.`, `${HEAD}Biri: You have received 2 Passive Skill Points.`, 'Generating level 2 area "G1_2"', '']) assert.equal(readLine(x), null, x)
})
test('verilen 12 ödülün hepsi doğru göreve yazılır (gerçek bir karakterin sırası)', () => {
  const way = ['G1_1', 'G1_town', 'G1_2', 'G1_4', 'G1_5', 'G1_6', 'G1_7', 'G1_11', 'G1_13_1', 'G1_12', 'G1_town', '+2', 'G1_13_1', 'G1_town', '+2', 'G1_15', 'G2_1', 'G2_town', 'G2_4_1', '+2', 'G2_8', 'G2_town', '+2', 'G3_1', 'G3_3', '+2', 'G3_14', 'G3_16', '+2', 'G4_town', 'G4_2_1', 'G4_2_2', 'G4_2_1', 'G4_town', '+2', 'G4_4_2', 'G4_4_3', '+2', 'G5_1', 'G5_6', 'G5_town', '+2', 'G5_4', '+2', 'G6_5', '+2', 'G6_6_2', 'G_Endgame_Town', '+2']
  const t = follow(g, events(...way)); assert.deepEqual([...t.got].sort(), Object.keys(POINTS).sort()); assert.deepEqual(t.count, [24, 24]); assert.equal(cardOf(g, t, none, none), null)
})
test('karar: kalıcı ödül varsa önemli, yol üstü ve atlanabilir ayrı, alınınca biter', () => {
  const at = card('G1_1', 'G1_town', 'G1_2')!; assert.equal(at.verdict, 'must'); assert.deepEqual(at.why, ['+10% to Cold Resistance']); assert.equal(at.steps.find((s) => s.now)?.perm.length, 1); assert.equal(at.next, 'The Grelwood')
  assert.equal(card('G1_1', 'G1_3')!.verdict, 'skip'); assert.equal(card('G1_1', 'G1_7')!.verdict, 'way'); assert.equal(card('G3_1', 'G3_9')!.verdict, 'once'); assert.equal(card('G1_1', 'G1_town')!.verdict, 'town')
  assert.equal(card('G1_1', 'G1_11')!.verdict, 'must'); assert.equal(card('G1_1', 'G1_11', '+2')!.verdict, 'done'); assert.equal(card('G1_1', 'HideoutX'), null)
  const key = at.steps.find((s) => s.perm.length)!.key, done = cardOf(g, follow(g, events('G1_1', 'G1_2')), new Set([key]), none)!; assert.equal(done.verdict, 'done'); assert.ok(!done.steps.find((s) => s.key === key)!.sure)
})
test('birkaç bölgede süren bonus: veren adım işaretlenince öbürleri de biter, tersi olmaz', () => {
  const step = (id: string) => { const a = g.areas.find((x) => x.id === id)!, s = a.s.find((x) => x.b === 'venom')!; return `${id}|${s.t![0]}` }, seen = follow(g, events('G1_1', 'G3_4', 'G3_town', 'G3_4')), town = follow(g, events('G1_1', 'G3_4', 'G3_town'))
  assert.equal(cardOf(g, seen, none, none)!.verdict, 'must'); assert.equal(cardOf(g, seen, new Set([step('G3_town')]), none)!.verdict, 'done'); assert.equal(cardOf(g, town, new Set([step('G3_4')]), none)!.verdict, 'must')
})
test('eksik günlük puan sayısı uydurmaz; uzun listeden en eskiler düşer', () => {
  assert.equal(follow(g, events('G1_1', 'G1_town')).count, null); assert.deepEqual(follow(g, events('G1_1', 'G1_2', 'G1_11', '+2')).count, [2, 24]); assert.equal(follow(g, events('G4_town', 'G4_1_1', '+2')).count, null)
  let many: Event[] = [['a', 'G1_1']]; for (let i = 0; i < 4500; i++) many = addEvent(many, [`b${i}`, i % 2 ? 'G1_2' : 'G1_4']); assert.equal(many.length, 4000); assert.equal(many.at(-1)![0], 'b4499')
  assert.deepEqual(events('', '', '!', '!', 'G1_1').map((e) => e[1]), ['', '!', 'G1_1'])
})
test('hikâye adımı: ilerisine geçilince kendiliğinden işaretlenir, oradayken işaretlenmez; bonus ve ganimet asla kendiliğinden işaretlenmez', () => {
  const open = (...what: string[]) => card(...what)!.steps.filter((s) => !s.done).map((s) => s.kind), first = card('G1_1')!; assert.equal(first.steps[0]!.done, false)
  assert.ok(open('G1_1', 'G2_10_2').includes('need')); assert.ok(!open('G1_1', 'G2_10_2', 'G2_town', 'G2_2', 'G2_10_2').includes('need')); assert.ok(card('G1_1', 'G2_10_2', 'G2_town', 'G2_2', 'G2_10_2')!.steps.filter((s) => s.kind === 'need').every((s) => s.sure))
  for (const a of g.areas) { if (a.id === 'G1_1') continue; const c = card('G1_1', ...g.areas.map((x) => x.id), a.id); for (const s of c?.steps ?? []) { const of = a.s.find((x) => `${a.id}|${x.t?.[0] ?? x.to}` === s.key)!; if (of.b || of.o || of.f || of.a && !of.to) { if (!of.till && !of.to) assert.equal(s.done, false, s.key) } } }
})
test('her bölgenin kartı var; kopya bölgeler asıl bölgeyi gösterir', () => {
  for (const a of g.areas) if (a.id !== 'G_Endgame_Town') assert.equal(card('G1_1', a.id)?.area.id, a.id); for (const [copy, id] of Object.entries(SAME)) assert.equal(card('G1_1', copy)?.area.id, id)
})
test('oyunun günlüğü: yeni satırlar okunur, yarım satır bekler, boşaltılınca baştan okunur, kapatınca unutulur; dosyaya yazılmaz', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-')), f = path.join(dir, 'Client.txt'), said: string[] = []; let seen: Event[] = []
  const area = (id: string) => `${HEAD}Generating level 2 area "${id}" with seed 1\r\n`; fs.writeFileSync(f, `${area('G1_1')}${HEAD}#Biri: gizli söz ğüşıöç\r\n${area('G1_2').slice(0, 90)}`)
  const log = createGameLog({ onEvents: (e) => { seen = e }, log: (s) => { said.push(s) } }); log.follow(f); for (let i = 0; i < 50 && !seen.length; i++) await new Promise((r) => setTimeout(r, 10))
  assert.deepEqual(seen.map((e) => e[1]), ['G1_1']); fs.appendFileSync(f, area('G1_2').slice(90)); for (let i = 0; i < 50 && seen.length < 2; i++) { await log.read(); await new Promise((r) => setTimeout(r, 10)) } assert.deepEqual(seen.map((e) => e[1]), ['G1_1', 'G1_2'])
  const size = fs.statSync(f).size, time = fs.statSync(f).mtimeMs; await log.read(); assert.deepEqual([fs.statSync(f).size, fs.statSync(f).mtimeMs], [size, time])
  fs.writeFileSync(f, area('G1_4')); await log.read(); assert.equal(seen.at(-1)![1], 'G1_4'); fs.rmSync(f); await log.read(); await log.read(); assert.equal(said.length, 1); assert.ok(!said[0]!.includes(dir)); log.follow(null); assert.deepEqual(log.events(), []); fs.rmSync(dir, { recursive: true })
})
test('büyük günlük: parçaların sınırına denk gelen satırlar kaybolmaz, satır satır eklenince de aynı sonuç çıkar', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-')), f = path.join(dir, 'Client.txt'), ids = ['G1_2', 'G1_4', 'G1_5'], want = ['G1_1'], lines = [`${HEAD}Generating level 1 area "G1_1" with seed 1\r\n`]
  for (let i = 0; i < 4000; i++) { lines.push(`${HEAD}#Biri: ğüşıöç ${'ç'.repeat(i % 97)}\r\n`); if (i % 9 === 0) { const id = ids[i / 9 % 3]!; want.push(id); lines.push(`${HEAD}Generating level 2 area "${id}" with seed ${i}\r\n`) } }
  const whole = async (): Promise<string[]> => { let seen: Event[] = []; const log = createGameLog({ onEvents: (e) => { seen = e }, log: () => {} }); log.follow(f); for (let i = 0; i < 200 && !seen.length; i++) await new Promise((r) => setTimeout(r, 10)); return seen.map((e) => e[1]) }
  fs.writeFileSync(f, lines.join('')); assert.ok(fs.statSync(f).size > 5 * 65536); assert.deepEqual(await whole(), want)
  fs.writeFileSync(f, `${'x'.repeat(200_000)}\r\n${lines.join('')}`); assert.deepEqual(await whole(), want) // satır olmayan bir yığın da takılmaz
  // Parça parça yazılan satır: her parçadan sonra bakılsa da bir kez sayılır
  fs.writeFileSync(f, lines[0]!); const seen: Event[][] = [], log = createGameLog({ onEvents: (e) => { seen.push(e) }, log: () => {} }); log.follow(f); for (let i = 0; i < 50 && !seen.length; i++) await new Promise((r) => setTimeout(r, 10))
  for (const piece of `${HEAD}Generating level 2 area "G1_2" with seed 1\r\n`.match(/.{1,7}|[\r\n]+/g)!) { fs.appendFileSync(f, piece); await log.read() }
  for (let i = 0; i < 50 && seen.length < 2; i++) { await log.read(); await new Promise((r) => setTimeout(r, 10)) } // a read of its own may still have been running
  assert.deepEqual(seen.map((e) => e.map((x) => x[1])), [['G1_1'], ['G1_1', 'G1_2']]); log.follow(null); fs.rmSync(dir, { recursive: true })
})
test('oyun kapanıp açılınca günlük okunmaya devam eder: aynı karakter, aynı durak, sonra ilerler', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-')), f = path.join(dir, 'Client.txt'); let n = 0, seen: Event[] = []
  const at = () => `2026/12/20 10:${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n++ % 60).padStart(2, '0')} 1234567 0a1b2c3d [DEBUG Client 4321] `, area = (id: string) => `${at()}Generating level 2 area "${id}" with seed 1\r\n`, off = () => `${at()}Abnormal disconnect: An unexpected disconnection occurred.\r\n`, on = () => `2026/12/20 10:09:00 ***** LOG FILE OPENING *****\r\n${at()}Async connecting to fra01.login.pathofexile2.com:20481\r\n`
  const line = (e: Event[]) => record(g, EMPTY, e, ''), where = () => { const b = line(seen), h = b.heroes.at(-1)!; return [b.heroes.length, h.at, placeOf(g, h.trail!)] }
  fs.writeFileSync(f, `${on()}${area('G1_1')}${area('G1_town')}${area('G1_2')}`); const log = createGameLog({ onEvents: (e) => { seen = e }, log: () => {} })
  /** Okuma sürerken gelen istek atlanır (uygulama saniyede iki kez bakar), o yüzden son satır görülene kadar bakılır. */
  const until = async (n: number) => { for (let i = 0; i < 200 && seen.length < n; i++) { await log.read(); await new Promise((r) => setTimeout(r, 5)) } assert.equal(seen.length, n) }
  log.follow(f); await until(4)
  const was = where(); assert.deepEqual(was.slice(0, 2), [1, 'G1_2'])
  for (const back of [['G1_2'], ['G1_town', 'G1_2']]) { let n = seen.length + 1; fs.appendFileSync(f, `${off()}${on()}`); await until(n); for (const id of back) { fs.appendFileSync(f, area(id)); await until(++n) } assert.deepEqual(where(), was) }
  const last = seen.length + 1; fs.appendFileSync(f, area('G1_4')); await until(last); assert.deepEqual([where()[0], where()[1], (where()[2] as number) > (was[2] as number)], [1, 'G1_4', true]); log.follow(null); fs.rmSync(dir, { recursive: true })
})
test('günlük yeri: Steam kütüphanesi listesinden bulunur; başka adlı dosya kabul edilmez', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-')), lib = path.join(dir, 'oyunlar'), logs = path.join(lib, 'steamapps', 'common', 'Path of Exile 2', 'logs')
  fs.mkdirSync(path.join(dir, 'Steam', 'steamapps'), { recursive: true }); fs.writeFileSync(path.join(dir, 'Steam', 'steamapps', 'libraryfolders.vdf'), `"libraryfolders" { "1" { "path"  "${lib.replaceAll('\\', '\\\\')}" } }`)
  assert.equal(await findGameLog([`${dir}${path.sep}`]), null); fs.mkdirSync(logs, { recursive: true }); fs.writeFileSync(path.join(logs, 'Client.txt'), ''); assert.equal(await findGameLog([`${dir}${path.sep}`]), path.join(logs, 'Client.txt'))
  assert.deepEqual([isGameLog(path.join(logs, 'Client.txt')), isGameLog(path.join(logs, 'parolalar.txt')), isGameLog('Client.txt')], [true, false, false]); fs.rmSync(dir, { recursive: true })
})
test('günlük okuyucu tuş, pano, resim ve internetle ilgili hiçbir şeye bağlı değil', () => {
  const seen = new Set<string>(), walk = (f: string): void => { if (seen.has(f)) return; seen.add(f); for (const m of fs.readFileSync(f, 'utf8').matchAll(/from '(\.[^']+)'/g)) walk(path.join(path.dirname(f), m[1]!)) }
  walk(path.join('src', 'main', 'game-log.ts')); assert.deepEqual([...seen].map((f) => path.basename(f)).sort(), ['game-log.ts', 'guide.ts', 'lang.ts', 'types.ts', ...[...seen].map((f) => path.basename(f)).filter((f) => !['game-log.ts', 'guide.ts', 'lang.ts', 'types.ts'].includes(f) && ['rewards.ts'].includes(f))].sort())
  const own = ['src/main/guide.ts', 'src/main/game-log.ts', 'src/core/guide.ts', 'src/ui/guide.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n'); assert.ok(!/pressCopy|goHome|game-keys|clipboard|ticket|desktopCapturer|getUserMedia|fetch\(|https?:/.test(own))
  assert.match(fs.readFileSync('src/main/main.ts', 'utf8'), /let config: Config = \{ guide: false,/); assert.match(fs.readFileSync('src/main/main.ts', 'utf8'), /guide: c\.guide === true/)
  assert.doesNotMatch(fs.readFileSync('src/main/main.ts', 'utf8'), /setOption\('guide'/) // açıklaması okunmadan, simge menüsünden açılamaz
})

// --- veri tarafı: sayılar kendiliğinden yenilenir, uymayan bölge haber verilir
const world = Object.fromEntries(g.areas.map((a) => [a.id, { name: a.n, act: a.act, area_level: a.l, is_town: !!a.town }])), row = (area: string, ...sights: string[]) => `<tr><td><a class="WorldAreas" href="x">${area}</a></td><td>${sights.map((s) => `<div class=""><span><img src="https://cdn/UIImages/InGame/WorldMap/WorldMapContentBoss${s.startsWith('*') ? 'Upgrade' : ''}.webp" height="24"/> <span>${s.replace('*', '')}</span></span> </div>`).join('')}</td></tr>`
const acts = (change: (a: string, l: string[]) => string[] = (_a, l) => l) => Object.entries(SIGHTS).map(([a, l]) => row(a, ...change(a, l))).join('')
const build = (page: Record<string, string>, w = world): Promise<Guide> => buildGuide(w, async (_u, f) => page[f.slice(5, -5)] ?? null, () => {})
test('yama: bonusun sayısı değişirse rehberde kendiliğinden değişir; cümlesi değişirse haber verilir', async () => {
  const page = (...l: string[]) => `<h5>Objectives / ${l.length}</h5>${l.map((x) => `<span>{${x}}</span>`).join('')}<h5>X Attr /2</h5>`
  assert.deepEqual(readBonuses(page('+30 to Spirit', 'Grants Two Weapon Set Passive Skill Points')), ['+30 to Spirit'])
  const same = await build({ Act_1: acts(), Freythorn: page('+30 to Spirit') }); assert.deepEqual([same.gaps, same.bonuses.mists], [[], ['+30 to Spirit']])
  const now = await build({ Act_1: acts(), Freythorn: page('+45 to Spirit') }); assert.deepEqual([now.gaps, now.bonuses.mists], [[], ['+45 to Spirit']])
  const other = await build({ Act_1: acts(), Freythorn: page('+30 to Strength') }); assert.equal(other.gaps.length, 1); assert.match(other.gaps[0]!, /^G1_12: .*\+30 to Strength/); assert.deepEqual(other.bonuses.mists, ['+30 to Spirit'])
})
test('yama: yeni bölge kartıyla eklenir; kalkan bölge, yeni boss ve yeni kalıcı ödül haber verilir', async () => {
  const extra = await build({ Act_1: acts() }, { ...world, G2_99: { name: 'Yeni Yer', act: 2, area_level: 20, is_town: false }, G2_98: { name: '[DNT-UNUSED] X', act: 2, area_level: 20, is_town: false } })
  assert.equal(extra.gaps.length, 1); const at = extra.areas.find((a) => a.id === 'G2_99')!; assert.equal(at.x, 1); assert.equal(extra.areas[extra.areas.indexOf(at) - 1]!.act, 2); assert.equal(cardOf(extra, follow(extra, events('G1_1', 'G2_99')), none, none)!.verdict, 'new')
  const { G1_3: _gone, ...less } = world; assert.match((await build({ Act_1: acts() }, less)).gaps[0]!, /^G1_3: /)
  const boss = await build({ Act_1: acts((a, l) => (a === 'Mud Burrow' ? [...l, 'The Newcomer'] : l)) }); assert.deepEqual(boss.gaps, ['G1_3: Mud Burrow has changed (+ The Newcomer)']); assert.ok(cardOf(boss, follow(boss, events('G1_1', 'G1_3')), none, none)!.old)
  assert.deepEqual(readMarks(row('Mud Burrow', '*The Devourer')), ['Mud Burrow']); assert.deepEqual(readSights(row('Mud Burrow', 'The Devourer')), { 'Mud Burrow': ['The Devourer'] }); assert.match((await build({ Act_1: acts((a, l) => (a === 'Mud Burrow' ? l.map((x) => `*${x}`) : l)) })).gaps[0]!, /lasting reward/)
  // Kaynak ödülü adın arkasına yazar; yazılışı değişince ("(1 Broken Boss Faces" → "(+10% to Cold Resistance", 26 Aralık 2026) bölge değişmiş sayılmaz
  const paid = await build({ Act_1: acts((a, l) => (a === 'Clearfell' ? l.map((x) => `${x} (<b class="explicitMod">+10% to Cold Resistance`) : l)) }); assert.deepEqual(paid.gaps, []); assert.deepEqual(readSights(row('Clearfell', 'Beira of the Rotten Pack (1 Broken Boss Faces')), { Clearfell: ['Beira of the Rotten Pack'] }); assert.ok(!Object.values(SIGHTS).flat().some((x) => x.includes('(')))
  // The Beast'in puanını rehber bir sonraki bölgede, Doryani'de sayar
  assert.deepEqual((await build({ Act_6: row('Nexus of Nightmare', '*The Beast') })).gaps.filter((x) => /lasting reward/.test(x)), [])
  assert.deepEqual((await build({})).gaps, []) // sayfalar açılmazsa yanlış haber verilmez
})
test('yeni veri notu: rehberde neyin yenilendiği ve hangi bölgenin yazılmayı beklediği söylenir', () => {
  const guide: Guide = { ...g, bonuses: { ...g.bonuses, mists: ['+45 to Spirit'] }, gaps: ['G1_3: Mud Burrow has changed (+ X)'] }, c = changesOf(ds, { ...ds, guide })
  assert.deepEqual(c.lines, [{ what: 'guide', names: ['Act 1: Freythorn'], total: 1 }, { what: 'guideOld', names: ['Act 1: Mud Burrow'], total: 1 }])
  assert.equal(summaryOf(c), '1 yenilenen rehber bölgesi, 1 yamayla değişen, adımları henüz yazılmamış rehber bölgesi'); assert.equal(summaryOf(changesOf(ds, { ...ds, gameVersion: '2', guide })), `oyun sürümü 2, ${summaryOf(c)}`)
  const { guide: _g, ...old } = ds; assert.deepEqual(changesOf(old as Dataset, ds).lines, [])
})
test('eski veride rehber yoksa uygulamadaki kullanılır; yarım rehber kabul edilmez', () => {
  const { guide: _g, ...old } = ds; assert.equal(JSON.parse(adoptNames(ds, JSON.stringify(old))).guide.areas.length, g.areas.length); assert.equal(rejectReason(ds, old as Dataset), null)
  assert.match(rejectReason(ds, { ...ds, guide: { ...g, areas: g.areas.slice(0, 50) } })!, /campaign guide/); assert.equal(rejectReason(ds, ds), null)
})
