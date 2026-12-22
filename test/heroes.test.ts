import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { cardOf, mates, type Event } from '../src/core/guide.ts'
import { EMPTY, change, players, record, restart, swap, trailOf, type Book } from '../src/core/heroes.ts'
import type { Dataset } from '../src/core/types.ts'

const g = (JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset).guide!, none = new Set<string>()
/** Her olay bir dakika sonra; "!" giriş, "" campaign dışı. */
const at = (i: number) => `2026/12/19 ${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}:00`
const log = (what: string[], from = 0): Event[] => what.map((w, i) => [at(from + i), w]), LATE = '2026/12/20 00:00:00', NOW = '2026/12/01 00:00:00'
const card = (b: Book) => { const h = b.heroes.at(-1)!; return cardOf(g, trailOf(g, h), new Set(h.ticks), none, new Set(h.past)) }
/** Bütün campaign: her bölgeden sonra o act'in kasabasına dönülür. */
const town = (act: number) => g.areas.find((a) => a.town && a.act === act)?.id, all = g.areas.flatMap((a) => (a.town || !town(a.act) ? [a.id] : [a.id, town(a.act)!])), open = (b: Book) => card(b)!.steps.filter((s) => !s.done)

test('karakterin izi: girdiği her bölge sırayla, art arda aynısı bir kez; eski kayıtta görülenler yerine geçer', () => {
  const b = record(g, EMPTY, log(['G1_1', 'G1_town', 'G1_2', '', 'G1_2', 'G1_town', '!', 'G1_town', 'G1_2']), LATE), h = b.heroes.at(-1)!
  assert.deepEqual(h.trail, ['G1_1', 'G1_town', 'G1_2', 'G1_town', 'G1_2']); assert.deepEqual(trailOf(g, h).path, h.trail)
  const old = { ...h, trail: undefined }; assert.deepEqual(trailOf(g, old).path, old.seen); assert.deepEqual(record(g, { ...b, heroes: [old] }, log(['G1_4'], 30), LATE).heroes.at(-1)!.trail, ['G1_1', 'G1_town', 'G1_2', 'G1_4'])
  assert.deepEqual(restart(b).heroes.at(-1)!.trail, ['G1_2']); const two = record(g, b, log(['!', 'G1_1'], 40), LATE); assert.deepEqual(swap(g, two, h.id, NOW).heroes.at(-1)!.trail, [...h.trail!, 'G1_1'])
})
test('bitmiş karakter varken rotanın her durağında bağlantı kopsa da öbürü sanılmaz: aynı yere, Town\'a ya da yüklenen bölgeye dönünce', () => {
  let b = record(g, record(g, EMPTY, log(['!', 'G1_1', ...all.slice(1), '']), LATE), log(['!', 'G1_1'], 600), LATE); const me = b.heroes.at(-1)!.id, bad: string[] = []
  assert.equal(b.heroes.length, 2)
  g.order!.forEach((id, i) => { if (i) b = record(g, b, log([id], 602 + i), LATE); for (const back of [id, town(g.areas.find((a) => a.id === id)!.act), g.order![i + 1]]) if (back && b.heroes.at(-1)!.seen.some((x) => x === back || back !== town(g.areas.find((a) => a.id === id)!.act)) && record(g, b, log(['!', back], 1000), LATE).heroes.at(-1)!.id !== me) bad.push(`${id} > ${back}`) })
  assert.deepEqual(bad, [])
})
test('programdan önce: geçilen her bölgede her şey yapılmış görünür, elle kaldırılabilir', () => {
  for (const a of g.areas) { if (a.id === 'G_Endgame_Town' || a.id === 'G1_1') continue; const b = record(g, EMPTY, log(['G1_1', ...all.slice(1), a.id]), LATE), c = card(b)!; assert.deepEqual(c.steps.filter((s) => !s.done).map((s) => s.key), [], a.id); assert.notEqual(c.verdict, 'must') }
  const b = record(g, EMPTY, log(['G1_1', 'G1_town', 'G1_2', 'G1_4', 'G1_town', 'G1_2']), LATE), c = card(b)!, s = c.steps.find((x) => x.perm.length)!; assert.equal(c.verdict, 'done'); assert.ok(s.guess && !s.sure)
  const same = mates(g, s.key), off = change(b, (h) => ({ ...h, past: h.past.filter((k) => !same.includes(k)) })); assert.equal(card(off)!.verdict, 'must'); assert.equal(card(record(g, off, log(['G1_4', 'G1_2'], 50), at(20)))!.verdict, 'must', 'kaldırılan işaret geri gelmez')
})
test('programdan önce: içinde bulunulan ya da yeni girilen bölge yapılmış sayılmaz, eksik passive puanı açık kalır', () => {
  assert.equal(card(record(g, EMPTY, log(['G1_1', 'G1_town', 'G1_2']), LATE))!.verdict, 'must'); const half = record(g, EMPTY, log(['G1_1', 'G1_2', 'G1_town', 'G1_2']), LATE); assert.equal(card(half)!.verdict, 'must', 'Town\'a uğramak geçmek değildir')
  assert.equal(card(record(g, half, log(['G1_4', 'G1_2'], 30), at(20)))!.verdict, 'done', 'sonradan ötesine geçince sayılır')
  const points = record(g, EMPTY, log(['G1_1', 'G1_2', 'G1_11', 'G1_13_1', 'G1_town', '+2', 'G1_15', 'G1_11']), LATE); assert.equal(card(points)!.verdict, 'must'); assert.deepEqual(card(points)!.why, ['2 Passive Skill Point'])
})
test('rehber açıkken yapılan: alınmayan bonus, ileri gidilse de açık kalır', () => {
  const b = record(g, EMPTY, log(['G1_1', 'G1_town', 'G1_2', 'G1_4', 'G1_5', 'G1_2']), NOW); assert.equal(card(b)!.verdict, 'must'); assert.deepEqual(b.heroes.at(-1)!.past, [])
  // Program bir süre kapalıyken geçilenler sayılır, açıkken geçilenler sayılmaz
  let c = record(g, EMPTY, log(['G1_1', 'G1_2', 'G1_4']), NOW); c = record(g, c, log(['G1_12', 'G1_13_2', 'G1_14'], 100), at(200)); assert.equal(card(record(g, c, log(['G1_2'], 210), at(200)))!.verdict, 'must'); assert.equal(card(record(g, c, log(['G1_12'], 210), at(200)))!.verdict, 'done')
})
test('günlük karakterin ortasından başlıyorsa öncesi yapılmış sayılır', () => {
  const b = record(g, EMPTY, log(['G3_3', 'G1_2']), NOW); assert.deepEqual(open(b), []); assert.equal(trailOf(g, b.heroes[0]).count, null); assert.equal(card(record(g, b, log(['G3_7'], 10), NOW))!.verdict, 'must')
})
test('iki karakter: ikincide her şey açık, birinciye dönünce yapılmış; sonra yine ikinci', () => {
  let b = record(g, EMPTY, log(['!', 'G1_1', ...all.slice(1), '']), LATE); assert.equal(players(b).length, 1)
  b = record(g, b, log(['!', 'G1_1', 'G1_town', 'G1_2'], 300), at(250)); assert.equal(players(b).length, 2); assert.equal(card(b)!.verdict, 'must'); assert.deepEqual(b.heroes.at(-1)!.past, []); const second = b.heroes.at(-1)!.id
  const tick = card(b)!.steps[0]!.key; b = change(b, (h) => ({ ...h, ticks: [tick] }))
  b = record(g, b, log(['!', '', 'G1_2'], 400), at(250)); assert.notEqual(b.heroes.at(-1)!.id, second); assert.deepEqual(open(b), []); assert.deepEqual(b.heroes.at(-1)!.ticks, [], 'işaretler karışmaz')
  b = record(g, b, log(['', '!', 'G1_2'], 500), at(250)); assert.equal(b.heroes.at(-1)!.id, second); assert.deepEqual(b.heroes.at(-1)!.ticks, [tick]); assert.equal(players(b).length, 2)
  b = record(g, b, log(['!', 'G1_town', '!', 'G1_town'], 600), at(250)); assert.equal(b.heroes.at(-1)!.id, second, 'yeniden bağlanmak karakter değiştirmez')
})
test('karakter: ilk bölgede çıkıp girmek yeni karakter sayılmaz; giriş satırı yoksa iki act ötesi öbür karakterdir; tanınmayan yeni eklenir', () => {
  assert.equal(record(g, EMPTY, log(['!', 'G1_1', '!', 'G1_1', 'G1_town']), NOW).heroes.length, 1); const b = record(g, EMPTY, log(['G1_1', ...all.slice(1), '', 'G1_1', 'G1_2']), NOW); assert.equal(b.heroes.length, 2)
  const jump = record(g, b, log(['G4_town'], 400), NOW); assert.equal(jump.heroes.at(-1)!.id, b.heroes[0]!.id); assert.equal(record(g, record(g, EMPTY, log(['!', 'G1_1', 'G1_2']), NOW), log(['!', 'G3_5'], 50), NOW).heroes.length, 2)
})
test('karakter elle değiştirilir; baştan başla yalnızca oynananı sıfırlar; yazılan bir daha yazılmaz', () => {
  let b = record(g, EMPTY, log(['G1_1', 'G1_2', 'G1_4', 'G1_1', 'G1_2']), LATE); const [one, two] = players(b).map((h) => h.id) as [string, string]; assert.equal(b.heroes.at(-1)!.id, two)
  b = swap(g, b, one, NOW); assert.equal(b.heroes.at(-1)!.id, one); assert.equal(card(b)!.area.id, 'G1_2'); assert.equal(card(b)!.verdict, 'done'); assert.equal(swap(g, b, 'yok', NOW), b)
  const r = restart(b); assert.deepEqual([r.heroes.at(-1)!.seen, r.heroes.at(-1)!.past, r.heroes[0]!.seen], [['G1_2'], [], ['G1_1', 'G1_2']])
  assert.equal(record(g, b, log(['G1_1', 'G1_2', 'G1_4', 'G1_1', 'G1_2']), LATE), b); const p = record(g, EMPTY, log(['G1_1', 'G1_11']), NOW), q = record(g, p, [...log(['G1_1', 'G1_11']), [at(1), '+2']], NOW); assert.equal(q.heroes[0]!.sum, 2, 'aynı saniyede gelen satır atlanmaz')
  assert.equal(record(g, q, [...log(['G1_1', 'G1_11']), [at(1), '+2']], NOW), q); let many = EMPTY; for (let i = 0; i < 40; i++) many = record(g, many, log(['G1_1', 'G1_2'], i * 2), NOW); assert.equal(many.heroes.length, 24)
})
test('oyundan düşmek karakter değiştirmez: son hideout ya da Town, yüklenirken kalan bölge, aynı Town\'da bekleyen öbür karakter', () => {
  const END = ['G1_1', ...all.slice(1), ''], MINE = ['!', 'G1_1', 'G1_town', 'G1_2', 'G1_4', 'G1_5'], unseen = g.order!.slice(g.order!.indexOf('G1_5')).find((x) => !MINE.includes(x))!
  const play = (old: string[], mine: string[], after: string[]) => { let b = record(g, record(g, EMPTY, log(old), NOW), log(mine, 500), NOW); const id = b.heroes.at(-1)!.id; b = record(g, change(b, (h) => ({ ...h, ticks: ['x'] })), log(after, 700), NOW); return { b, same: b.heroes.at(-1)!.id === id, h: b.heroes.at(-1)! } }
  for (const [name, old, mine, after] of [
    ['hideout', END, [...MINE, '', 'G1_5'], ['!', '', 'G1_5', unseen]], ['Town', END, MINE, ['!', 'G1_town', 'G1_5']], ['yüklenirken', END, MINE, ['!', unseen]], ['yüklenirken, tek karakter', [], MINE, ['!', unseen]],
    ['öbürü aynı Town\'da', ['G1_1', 'G1_town', 'G1_2', 'G1_town'], MINE, ['!', 'G1_town', 'G1_5']],
  ] as const) { const r = play([...old], [...mine], [...after]); assert.ok(r.same, name); assert.deepEqual(r.h.ticks, ['x'], name); assert.equal(r.h.at, after.at(-1), name); assert.equal(r.b.heroes.length, old.length ? 2 : 1, name) }
  // Bitmiş karaktere gerçekten geçilince o seçilir
  assert.equal(play(END, MINE, ['!', '']).same, false)
  // 0.26.1'den eski kayıt: son hideout günlükten bulunur
  const events = [...log(END), ...log([...MINE, '', 'G1_5'], 500)], old = record(g, EMPTY, events, NOW), bare = { ...old, turn: undefined, heroes: old.heroes.map(({ home: _, ...h }) => h) } as Book
  assert.equal(record(g, bare, [...events, ...log(['!', ''], 700)], NOW).heroes.at(-1)!.id, old.heroes.at(-1)!.id)
})
test('karakter elle düzeltilince girişten beri olanlar ona taşınır, karışan karakter eski haline döner; geri alınabilir', () => {
  const END = ['G1_1', ...all.slice(1), ''], MINE = ['!', 'G1_1', 'G1_town', 'G1_2', 'G1_4', 'G1_5']
  const b = record(g, record(g, EMPTY, log(END), NOW), log(MINE, 500), NOW), [end, mine] = players(b) as [Book['heroes'][0], Book['heroes'][0]]
  // Uygulama bitmiş karakter sandı, oyuncu ise öbürüyle ilerledi
  let c = record(g, b, log(['!', '', 'G1_6', 'G1_town'], 700), NOW); assert.equal(c.heroes.at(-1)!.id, end.id); c = change(c, (h) => ({ ...h, ticks: ['x'] })); c = record(g, c, [...log(['G1_7'], 720), [at(721), '+2']], NOW)
  const d = swap(g, c, mine.id, NOW), now = d.heroes.at(-1)!, back = d.heroes.find((h) => h.id === end.id)!
  assert.equal(now.id, mine.id); assert.deepEqual(now.trail, [...mine.trail!, 'G1_6', 'G1_town', 'G1_7']); assert.equal(now.sum, mine.sum + 2); assert.deepEqual(now.ticks, ['x']); assert.equal(now.at, 'G1_7')
  assert.deepEqual([back.trail, back.ticks, back.sum, back.seen], [end.trail, end.ticks, end.sum, end.seen]); assert.deepEqual([d.last, d.visit, d.same], [c.last, c.visit, c.same])
  // Sonrası doğru karaktere yazılır; düğmeye yeniden basmak eskisini geri getirir
  assert.equal(record(g, d, log(['G1_8'], 730), NOW).heroes.at(-1)!.id, mine.id); const e = swap(g, d, end.id, NOW), was = e.heroes.at(-1)!; assert.deepEqual([was.id, was.trail, was.ticks, was.sum], [end.id, c.heroes.at(-1)!.trail, ['x'], c.heroes.at(-1)!.sum]); assert.deepEqual(e.heroes.find((h) => h.id === mine.id)!.trail, mine.trail)
  // Yeni karakter sanılan: oradan çıkıp geri dönünce hiçbir şey iki kez yazılmaz
  const f = record(g, record(g, EMPTY, log(MINE), NOW), log(['!', 'G3_5', 'G3_town'], 100), NOW); assert.equal(f.heroes.length, 2); const ghost = f.heroes.at(-1)!, h = swap(g, f, f.heroes[0]!.id, NOW); assert.deepEqual(h.heroes.at(-1)!.trail!.slice(-2), ['G3_5', 'G3_town']); assert.deepEqual(swap(g, h, ghost.id, NOW).heroes.at(-1)!.trail, ghost.trail)
  assert.equal(restart(d).turn, undefined); assert.equal(swap(g, d, mine.id, NOW), d)
})
