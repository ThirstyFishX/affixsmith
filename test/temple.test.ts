import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { ALL, FRESH, IN, OUT, at, fits, gap, linked, moreOf, placeName, read, type Board, type More } from '../src/core/temple/board.ts'
import { aims, effect, places, plan, type Goal } from '../src/core/temple/plan.ts'
import { bonuses, shifts } from '../src/core/temple/bonus.ts'
import { ASIDE, KINDS, nameOf, roomsOf, saysOf, type RoomId } from '../src/core/temple/rooms.ts'
import { setLanguage } from '../src/core/lang.ts'
import { newKinds, noNumbers, readTemple } from '../src/data/temple.ts'
import { handsNeeded } from '../src/data/hands.ts'
import { changesOf } from '../src/data/compare.ts'
import type { Dataset, TempleKind } from '../src/core/types.ts'

const R = roomsOf(undefined), none = () => null
const board = (o: Partial<Record<RoomId, string>>, on: Board = ALL.map(() => null)): Board => { const b = [...on]; for (const [k, l] of Object.entries(o)) for (const c of l.split(' ')) b[at(c)] = k as RoomId; return b }
const more = (o: Record<string, number>): More => Object.fromEntries(Object.entries(o).map(([k, v]) => [at(k), v]))
const hand = (l: string) => l.split(' ').map((k, n) => ({ k: k as RoomId, n })), names = (l: readonly { i: number }[]) => l.map((e) => placeName(e.i)).sort().join(' ')
/** A temple as it stood in the game; the numbers in brackets there: D8 III, E1 II, B7, B8 and C8 II, D9 I. */
const GAME = board({ path: 'E9 E8 E7 E6 E5 E4 E3 E2 F7 G7', spymaster: 'E1', generator: 'D9', golem: 'D8', smithy: 'C8', armoury: 'B8', garrison: 'B7', architect: 'H3', augment: 'A2 A4' }), SEEN = read(R, GAME, more({ D8: 1, E1: 1 }))

/** Three more, all of one player, one after the other: running, just closed, and with the new cards laid. */
const ROAD = 'E9 E8 E7 E6 E5 E4 E3 E2 E1', VAULTS = { currency: 'A2 B4 I2 H9', extract: 'C9' }
const RUNNING = board({ path: `${ROAD} D7 D2 C2 F2`, thaumaturge: 'F1', sacrificial: 'G1', smithy: 'F3', armoury: 'G3', synthflesh: 'F4', transcendent: 'G4', architect: 'H4', commander: 'C3', key: 'C7', gem: 'H7', ...VAULTS })
const CLOSED = board({ path: ROAD, synthflesh: 'F4', architect: 'G2', gem: 'H7 A8', ...VAULTS }), ONE = board({ path: 'F2' }, CLOSED), FULL = board({ path: 'F7', spymaster: 'F1', generator: 'F3 F9', vault: 'F5', corruption: 'F6 G7', alchemy: 'D9' }, ONE)
const tiers = (o: Record<string, number>) => ALL.map((i) => o[placeName(i)] ?? 0), list = (b: ReturnType<typeof bonuses>) => Object.fromEntries([...b].sort(([a], [c]) => a.localeCompare(c)))

test('tahta: giriş E9, Atziri E1\'in üstünde, yer adları geri çevrilir', () => {
  assert.equal(placeName(IN), 'E9'); assert.equal(placeName(OUT), 'E1'); for (const i of ALL) assert.equal(at(placeName(i)), i)
  assert.deepEqual(ALL.filter((i) => FRESH[i]).map(placeName), ['E9'])
})
test('oyundaki tapınak: kademeler ve Guardhouse\'un konabildiği yerler oyundakiyle aynı', () => {
  const t = (p: string) => SEEN.tier[at(p)]
  assert.deepEqual(['D8', 'E1', 'B7', 'B8', 'C8', 'D9'].map(t), [3, 2, 2, 2, 2, 1])
  assert.equal(names(places(SEEN, 'garrison', [], 'rush', none)), 'A8 B9 D1 D2 D3 D4 D5 D6 D7 F1 F2 F3 F4 F5 F6 F8 F9 G6 G8 H7')
  assert.ok(!SEEN.inside.has(at('H3')) && !SEEN.inside.has(at('A2'))); assert.ok(SEEN.inside.has(at('B7')))
})
test('Architect\'in odasına yaslanarak kart konmaz: oyunun yeşil gösterdiği yerlerle aynı', () => {
  assert.equal(names(places(read(R, ONE), 'alchemy', [], 'rush', none)), 'D1 D2 D3 D4 D5 D6 D7 D8 D9 F1 F3 F5 F6 F7 F8 F9')
  for (const p of ['G1', 'G3', 'H2']) assert.equal(fits(read(R, ONE), at(p), 'path'), false, p)
})
test('konsoldan gelen oda oyunun yeşil yaktığı yerlere önerilir, başka boş yere koymak engellenmez', () => {
  // two hands from pictures of the game: six cards, three places
  const lit = ['A1', 'B2', 'C1'].map(at), b = board({ path: `${ROAD} F4`, garrison: 'F1', alchemy: 'F2', smithy: 'F3', architect: 'G4', tablet: 'I1', augment: 'I3 A4 I9', gem: 'I5', currency: 'I7' }), v = read(R, b, {}, {}, lit)
  for (const k of ['key', 'gem'] as RoomId[]) assert.equal(names(places(v, k, [], 'rush', none)), 'A1 B2 C1', k)
  const go = plan(v, hand('tablet extract currency augment gem key'), 'rush', none); assert.equal(go.length, 3); assert.deepEqual([go[0]!.k, placeName(go[0]!.i)], ['key', 'C1'], 'önce Royal Access Chamber, yola en yakın yere'); assert.deepEqual(go.slice(1).map((s) => s.k).sort(), ['currency', 'gem'])
  assert.deepEqual(effect(v, at('C1'), 'key', [], 'rush', none).costs, [{ t: 'keyfar', left: 1 }]); assert.equal(fits(v, at('H7'), 'gem'), true, 'okunmamış bir yer olabilir'); assert.ok(places(v, 'garrison', [], 'rush', none).length > 3, 'kartların yeri bundan etkilenmez')
  assert.ok(!plan(v, hand('water swamp key currency'), 'rush', none).map((s) => s.k).join().includes('water,swamp'), 'Terraforming odası en sona kalır')
  const far = places(v, 'water', [], 'rush', none)[0]!; assert.deepEqual([far.gains, far.costs], [[], []], 'Terraforming odası için kasa sözü verilmez')
  const three = { ...v, open: ['A1', 'B2', 'C1'].map(at) }; assert.deepEqual((['rush', 'money'] as const).map((g) => plan(three, hand('water tablet key gem currency'), g, none).map((s) => s.k)), [['key', 'gem', 'currency'], ['gem', 'currency', 'tablet']], 'üç yere en önemli üç kart')
  const wet = read(R, board({ water: 'A8', mountain: 'B4' }, b)); assert.ok(!aims(wet, 'vaults').some((a) => R[a.k!].biome), 'açılacak bir kasa değildir'); assert.match(nameOf(R.water), /^Terraforming Research: Water$/)
  const blind = read(R, b); assert.equal(blind.open, null); assert.ok(places(blind, 'gem', [], 'rush', none).length > 40); assert.equal(fits(blind, at('I9'), 'gem'), false, 'dolu')
})
test('tapınağın bonusları oyundaki listeyle aynı', () => {
  assert.deepEqual(list(bonuses(read(R, CLOSED))), { experience: 10 })
  const full = read(R, FULL); assert.equal(full.tier[at('F4')], 2) // power from the Generator on F3
  assert.deepEqual(list(bonuses(full)), { construct: 20, experience: 21, rareMods: 20, rarity: 35 })
  const seen = tiers({ F1: 3, G1: 3, F3: 2, G3: 2, F4: 1, G4: 2, C3: 1 }), run = read(R, RUNNING, moreOf(R, RUNNING, seen)); for (const i of ALL) if (seen[i]) assert.equal(run.tier[i], seen[i], placeName(i))
  assert.deepEqual(list(bonuses(run)), { chestRarity: 30, experience: 10, humanoid: 25, magic: 25, rareChests: 54, rarePower: 10 })
})
test('kart bonusu artırır, dönüşen oda eskisini götürür', () => {
  const v = read(R, ONE); assert.deepEqual(shifts(v, effect(v, at('F1'), 'alchemy', [], 'money', none).after), [{ b: 'rarity', from: 0, to: 10 }])
  const g = read(R, board({ path: 'E8', garrison: 'E7' }, FRESH)), to = shifts(g, effect(g, at('E6'), 'spymaster', [], 'money', none).after); assert.deepEqual(to.map((s) => [s.b, s.from > s.to]), [['rares', false], ['packs', true]])
})
test('Path yalnız bir Path\'in yanına, açık tarafıyla konur; bilinmeyen yön engel sayılmaz', () => {
  // the road of that temple: E5 and E6 are closed towards F5 and F6
  const [UR, DR, DL, UL] = [1, 2, 4, 8], road = { [at('E5')]: UR! | DL! | UL!, [at('E6')]: UR! | DL! | UL!, ...Object.fromEntries(['E2', 'E3', 'E4', 'E7', 'E8', 'E9'].map((p) => [at(p), 15])), [at('E1')]: UR! | DR! | DL! }, v = read(R, CLOSED, {}, road)
  const may = (p: string, e?: number) => fits(v, at(p), 'path', e)
  assert.deepEqual([may('F2', DR | UL), may('F7', DL | UL), may('F5', DR | UL), may('F2', UR | DR), may('F5')], [true, true, true, false, true])
  const best = places(v, 'path', [], 'rush', none, DR | UL)[0]!; assert.equal(best.i, at('F2')); assert.deepEqual(best.gains[0], { t: 'reached', to: { cell: at('G2'), what: 'architect', was: 1, now: 0 } })
  // The places the game lit up for a Path that is open up right and down right: not beside a room, and a wall of the road doesn't matter
  const b4 = board({ path: 'C4 D4 E4 C5 C6 C7 C8 D8 E8 E9', garrison: 'B8 D7 E6', armoury: 'E7', thaumaturge: 'F7', generator: 'F8', golem: 'D9', architect: 'G3' }), seen = read(R, b4, {}, { [at('C4')]: DR | DL | UL, [at('C5')]: DL | UR, [at('C6')]: DL | UR })
  assert.equal(names(places(seen, 'path', [], 'rush', none, UR | DR)), 'B4 B5 B6 B7 C9 D5 E5')
  const wall = read(R, board({ path: 'E8 D8 D7 E7' }, FRESH), {}, { [at('D8')]: DR, [at('D7')]: DR, [at('E8')]: 15, [at('E7')]: 15 }); assert.ok(!wall.adj[at('D8')]!.includes(at('D7'))); assert.ok(wall.inside.has(at('D7')))
})
test('kasalar: yola değmeyen yere konur ki kalsın, hedef en yakınını açar', () => {
  const v = read(R, CLOSED); assert.deepEqual(aims(v, 'vaults').map((a) => a.k).sort(), ['currency', 'currency', 'currency', 'currency', 'extract', 'gem', 'gem']); assert.equal(gap(v, aims(v, 'vaults')[0]!.cell), 1)
  const lay = places(v, 'unique', [], 'vaults', none); assert.deepEqual(lay[0]!.gains, [{ t: 'stays' }]); assert.ok(!lay[0]!.after.inside.has(lay[0]!.i)); assert.equal(gap(v, lay[0]!.i), 2); assert.deepEqual(effect(v, at('F5'), 'gem', [], 'rush', none).costs, [{ t: 'used' }])
  let w = v; for (const s of plan(v, hand('path path path garrison'), 'vaults', none)) w = effect(w, s.i, s.k, [], 'vaults', none).after
  assert.ok(aims(w, 'vaults').filter((a) => gap(w, a.cell) === 0).length >= 2)
  const cards = [{ k: 'path' as RoomId, n: 0, exits: 12 }, ...hand('vault generator alchemy').map((c) => ({ ...c, n: c.n + 1 })), { k: 'path' as RoomId, n: 4, exits: 10 }, { k: 'spymaster' as RoomId, n: 5 }], go = plan(read(R, CLOSED), cards, 'rush', none); assert.deepEqual([go.length, go[0]!.n, placeName(go[0]!.i)], [6, 4, 'F2'], 'önce Architect\'e giden Path')
  const four = plan(read(R, RUNNING), hand('gem tablet tablet unique'), 'rush', none); assert.equal(four.length, 4)
})
test('dolu yere ve yolu olmayan yere kart konmaz', () => {
  for (const p of ['E8', 'H3', 'A2']) assert.equal(fits(SEEN, at(p), 'path'), false, p); assert.equal(fits(SEEN, at('I9'), 'path'), false)
  assert.ok(linked(R, 'path', 'vault') && linked(R, 'garrison', 'commander') && !linked(R, 'vault', 'garrison'))
})
test('yan yana gelince dönüşen ve yükselen odalar', () => {
  const one = (o: Partial<Record<RoomId, string>>, p: string, m: More = {}) => { const v = read(R, board(o, FRESH), m); return `${v.kind[at(p)]} ${v.tier[at(p)]}` }
  assert.equal(one({ garrison: 'E8' }, 'E8'), 'garrison 1'); assert.equal(one({ garrison: 'E8', spymaster: 'E7' }, 'E8').split(' ')[0], 'legion'); assert.equal(one({ garrison: 'E8', synthflesh: 'E7' }, 'E8').split(' ')[0], 'transcendent')
  assert.equal(one({ path: 'E8', commander: 'E7', garrison: 'D7' }, 'E7'), 'commander 1'); assert.equal(one({ path: 'E8', commander: 'E7', garrison: 'D7 F7' }, 'E7'), 'commander 2'); assert.equal(one({ path: 'E8', commander: 'E7', garrison: 'D7 F7 E6' }, 'E7'), 'commander 3')
  assert.equal(one({ garrison: 'E8' }, 'E8', more({ E8: 3 })), 'garrison 4'); assert.equal(one({ garrison: 'E8' }, 'E8', more({ E8: 9 })), 'garrison 4')
})
test('kalan yer sayısı: açık yol 0, ulaşılamayan yer sonsuz', () => {
  assert.equal(gap(SEEN, OUT), 0); assert.equal(gap(SEEN, at('H3')), 2); assert.equal(gap(read(R, FRESH), OUT), 8)
  assert.equal(gap(read(R, board({ garrison: 'D1 F1 E2', vault: 'E1' }, FRESH)), OUT), Infinity) // nothing in its way connects to it
})
test('hedefler: Architect yoksa Atziri, Royal Access Chamber varsa önce o', () => {
  assert.deepEqual(aims(read(R, FRESH)).map((a) => a.what), ['atziri']); assert.deepEqual(aims(SEEN).map((a) => a.what), ['architect', 'atziri'])
  assert.deepEqual(aims(read(R, board({ key: 'D2' }, GAME))).map((a) => a.what), ['key', 'atziri'])
})
test('plan: her hedefte eldeki her kartı bir kez koyar, kurala uyar, puanları sayıdır', () => {
  const hands = ['golem vault garrison garrison synthflesh path', 'path path path path path path', 'spymaster commander armoury smithy generator thaumaturge', 'alchemy corruption sacrificial surgeon path vault', 'path'], boards: Board[] = [GAME, FRESH, board({ architect: 'C4' }, FRESH), board({ architect: 'E4', reward: 'A2' }, FRESH)]
  for (const b of boards) for (const h of hands) for (const g of ['rush', 'money', 'smithy'] as Goal[]) {
    let v = read(R, b); const cards = hand(h), p = plan(v, cards, g, none), id = `${h} ${g} ${boards.indexOf(b)}`
    assert.equal(new Set(p.map((s) => s.n)).size, p.length, id); if (h.includes('path path')) assert.equal(p.length, cards.length, id)
    for (const s of p) { assert.equal(cards[s.n]!.k, s.k, id); assert.ok(fits(v, s.i, s.k), `${id}: ${s.k} ${placeName(s.i)}`); const e = effect(v, s.i, s.k, [], g, none); assert.ok(Number.isFinite(e.score), id); v = e.after }
  }
})
test('boss rush: yol Architect\'e gider, sonra Royal Access Chamber yolun yanına, sonra Atziri', () => {
  const p = plan(SEEN, hand('golem vault garrison garrison synthflesh path'), 'rush', none); assert.equal(p.length, 6); assert.deepEqual([p[0]!.k, p[1]!.i], ['path', at('G3')])
  let v = SEEN; for (const s of p) v = effect(v, s.i, s.k, [], 'rush', none).after
  assert.equal(gap(v, at('H3')), 0)
  const key = places(v, 'key', [], 'rush', none)[0]!; assert.deepEqual(key.gains.map((g) => g.t), ['keyroad', 'keynear']); assert.deepEqual(key.costs, []); assert.equal(gap(key.after, key.i), 0)
  const six = plan(read(R, board({ architect: 'E3' }, FRESH)), hand('path path path path path garrison'), 'rush', none); let w = read(R, board({ architect: 'E3' }, FRESH)); for (const s of six) w = effect(w, s.i, s.k, [], 'rush', none).after; assert.equal(gap(w, at('E3')), 0)
})
test('yola bağlı olmayan yere hiçbir kart konmaz, Path da', () => { // seen in the game on 26 December
  for (const p of ['I9', 'A1', 'B3', 'A3', 'I1']) for (const k of ['path', 'garrison', 'vault', 'generator'] as RoomId[]) assert.equal(fits(SEEN, at(p), k), false, `${k} ${p}`)
  for (const k of ['path', 'garrison', 'golem'] as RoomId[]) for (const e of places(SEEN, k, [], 'rush', none)) assert.ok(e.after.inside.has(e.i), `${k} ${placeName(e.i)}`)
})
test('para ve smithy hedefi: aynı elde ayrı sıra, kart oyunun almadığı yere önerilmez', () => {
  const go = (h: string, g: Goal) => plan(SEEN, hand(h), g, none).map((s) => `${s.k}@${placeName(s.i)}`), all = 'corruption sacrificial thaumaturge smithy golem path'
  assert.match(go(all, 'money')[1]!, /corruption|sacrificial/); assert.match(go(all, 'smithy').slice(0, 3).join(), /smithy.*golem|golem.*smithy/)
  for (const g of ['money', 'smithy'] as const) { const p = go('golem vault garrison garrison synthflesh path', g); assert.equal(p.length, 6); assert.ok(!p.includes('path@C9'), 'C9 yalnız odalara komşu: Path oraya konmaz') }
})
test('smithy hedefi Smithy\'yi yükseltir, para hedefi fiyatı bilinen odayı öne alır', () => {
  const e = effect(SEEN, at('C9'), 'path', [], 'smithy', none); assert.deepEqual(e.ups.map((u) => [u.k, u.from, u.to]), [['smithy', 2, 3]])
  const v = read(R, board({ path: 'E8 E7', corruption: 'D7', thaumaturge: 'D6' }, FRESH)), like = R.corruption.like!; assert.ok(like)
  const dear = effect(v, at('C7'), 'sacrificial', [], 'money', (n) => (n === like ? 5000 : 1)), cheap = effect(v, at('C7'), 'sacrificial', [], 'money', () => 1); assert.ok(dear.score > cheap.score * 5)
})
test('her odanın adı ve etkisi iki dilde de yazılır', () => {
  for (const l of ['en', 'tr'] as const) { setLanguage(l); for (const r of Object.values(R)) { assert.ok(nameOf(r)); for (const t of [1, 2, 3, 4]) assert.doesNotMatch(`${nameOf(r)} ${saysOf(r, t)}`, /undefined|null|NaN/, `${r.id} ${t}`) } }
  setLanguage('en')
})
test('resimler: her odanın küçük bir webp\'si var', () => {
  const icons = JSON.parse(fs.readFileSync('data/temple-icons.json', 'utf8')) as Record<string, string>
  for (const id of [...Object.keys(R).filter((k) => k !== 'path' && k !== 'reward'), 'atziri']) { const b = Buffer.from(icons[id] ?? '', 'base64'); assert.equal(b.toString('latin1', 8, 12), 'WEBP', id); assert.ok(b.length < 6000, id) }
  assert.ok(fs.statSync('data/temple-icons.json').size < 80_000)
})

const card = (name: string, kind: string, tier: number, body: string) => `<div class="col"><div><img src="x/RoomIcons/IconX.webp" alt="IconX" class="size64" /></div><div class="flex-grow-1 ms-2">${name}<div class="text-white-50">${kind} Tier ${tier}</div>${body}</div></div>`
const mod = (s: string) => `<div class="explicitMod">${s}</div>`, n = (v: number) => `<span class='mod-value'>${v}</span>`, img = (x: string) => `<img alt="Icon${x}" src="x/Icon${x}.webp"/>`
const PAGE = card('Bronzeworks', 'Smithy', 1, `Requires 1 ${img('Generator')}Generator${mod(`Chests have ${n(15)}% more rarity`)}<div>Upgraded by: ${img('GolemWorks')}Golem Works</div>`) + card('Chamber of Iron', 'Smithy', 2, mod(`Chests have ${n(30)}% more rarity`))
  + card('Guardhouse', 'Garrison', 1, `${mod(`${n(8)}% more packs`)}<div>Upgraded by: ${img('Commander')}Commander, ${img('Armoury')}Armoury x2, <span class="text-info">+</span>${img('Synthflesh')}Synthflesh Lab<span class="text-info">=</span>${img('T')}Transcendent Barracks</div>`)
  + card('Chamber of Souls', 'Alchemy Lab', 1, mod(`${n(10)}% more rarity`)) + card('Grand Phylactory', 'Alchemy Lab', 3, mod(`${n(99)}% more gold`) + mod(`${n(35)}% more rarity`)) + card('Hall of Echoes', 'Echo Chamber', 1, mod('nothing'))
test('poe2db sayfası: ad, sayı, yükselten ve dönüştüren odalar okunur; bilinmeyen oda söylenir', () => {
  const l = readTemple(PAGE), of = (k: string) => l.find((x) => x.n === k)!
  assert.deepEqual(of('Smithy'), { n: 'Smithy', names: ['Bronzeworks', 'Chamber of Iron', null, null], fx: [15, 30, null, null], gen: 1, by: [['Golem Works', 1]] })
  assert.deepEqual(of('Garrison').by, [['Commander', 1], ['Armoury', 2]]); assert.deepEqual(of('Garrison').turns, [['Synthflesh Lab', 'Transcendent Barracks']])
  assert.deepEqual(of('Alchemy Lab').fx, [10, null, 35, null]) // the same effect at every tier, whatever is listed first
  assert.deepEqual(newKinds(l), ['Echo Chamber']); assert.deepEqual(noNumbers(l), []); assert.deepEqual(noNumbers(readTemple(PAGE.replace(/explicitMod/g, 'mod2'))), ['Alchemy Lab', 'Garrison', 'Smithy']); assert.deepEqual(readTemple('<html>Just a moment...</html>'), [])
  const r = roomsOf(l); assert.equal(r.smithy.names[0], 'Bronzeworks'); assert.equal(r.armoury.names[0], R.armoury.names[0]) // what the page lacks stays as it was
})
test('yeni veri: odalar değişince yazılır, bilinmeyen oda elle bakılacaklara girer', () => {
  const base = { ...JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) } as Dataset, kinds: TempleKind[] = readTemple(PAGE).filter((k) => k.n !== 'Echo Chamber')
  const a = { ...base, temple: kinds }, b = { ...base, temple: [...kinds.map((k) => (k.n === 'Smithy' ? { ...k, fx: [20, 30, null, null] } : k)), { n: 'Echo Chamber', names: ['Hall of Echoes', null, null, null], fx: [null, null, null, null] }] }
  assert.deepEqual(handsNeeded(a, a).filter((x) => /temple/.test(x)), []); assert.ok(handsNeeded(a, b).some((x) => /temple/.test(x) && /Echo Chamber/.test(x)))
  assert.match(JSON.stringify(changesOf(a, b)), /Echo Chamber/); assert.match(JSON.stringify(changesOf(a, b)), /Smithy/); assert.ok(handsNeeded(a, base).some((x) => /no temple rooms/.test(x))); assert.doesNotMatch(JSON.stringify(changesOf(base, a)), /Smithy/) // data from before 0.33 has none: that isn't news
  for (const k of ASIDE) assert.ok(!KINDS.has(k))
})
