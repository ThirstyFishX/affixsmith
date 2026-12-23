import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { buildActions } from '../src/core/actions.ts'
import { answerFor, bareOf, extras, higher, isDone, isEdited, isSame, jobOf, keyOf, kindOfLine, lookAt, makesRoom, putBack, putOn, removers, renew, startEdit, takeOff, unpriced, type Ask, type Edit } from '../src/core/change.ts'
import { affixes, families, maxSlots, poolOf } from '../src/core/engine.ts'
import { checkTargets } from '../src/core/goal.ts'
import { parseItem } from '../src/core/parse.ts'
import { SNAPSHOT } from '../src/core/price-snapshot.ts'
import { fits, followRoute, planRoute, type Plan, type Use } from '../src/core/route.ts'
import { reachAll } from '../src/core/reach.ts'
import { reveal, revealOptions, tryAction } from '../src/core/simulate.ts'
import type { Dataset, Item, ItemMod, ModDef } from '../src/core/types.ts'
import { relink, unpack, work } from '../src/ui/wire.ts'
import * as S from './samples.ts'

const ds: Dataset = JSON.parse(fs.readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8'))
const actions = buildActions(ds), price = (n: string): number | null => SNAPSHOT[n] ?? null
const read = (t: string): Item => { const r = parseItem(ds, t); assert.ok(r.ok, JSON.stringify(r)); return r.item }
const seeded = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const ASKS: Ask[] = ['remove', 'swap', 'value']
const plan = (it: Item, e: Edit): Plan => { const j = jobOf(it, e); return planRoute(ds, it, j.targets, actions, price, { base: 2, gone: j.gone, exact: j.exact }) }
const mod = (it: Item, re: RegExp): ItemMod => { const m = affixes(it).find((x) => re.test(x.lines.join(' '))); assert.ok(m, String(re)); return m }

/** Plays it the way the tab does: plan, use the first step, plan again for what came out of it. */
function play(it: Item, e: Edit, seed: number, known = new Map<string, Plan>(), most = 400): { item: Item; steps: number } {
  const rand = seeded(seed)
  for (let steps = 0; steps < most; steps++) {
    const hidden = it.mods.find((m) => m.pending)
    if (hidden) { const list = revealOptions(ds, it, hidden, rand), t = reveal(it, hidden, list.find((m) => jobOf(it, e).targets.some((x) => fits(m, x))) ?? list[0]!, rand); assert.ok(typeof t !== 'string', String(t)); it = t.item; continue }
    if (isDone(lookAt(it, e), e)) return { item: it, steps }
    const at = affixes(it).map((m) => `${m.def?.id}${m.fractured}${m.desecrated}${m.crafted}`).join() + it.rarity, p = known.get(at) ?? plan(it, e), route = p.keep
    known.set(at, p)
    assert.ok(route, `yol kalmadı: ${affixes(it).map((m) => m.lines[0]).join(' | ')}`)
    const use = route.stages[0]!.use!, t = tryAction(ds, it, use.action, new Set(use.omens), rand)
    assert.ok(typeof t !== 'string', `${use.action.name}: ${String(t)}`)
    it = t.item
  }
  assert.fail(`${most} adımda bitmedi`)
}

test('Kaldır: o mod gider, öbürleri kalır, yerine başka bir şey kalmaz', () => {
  const ring = read(S.RING_OPEN)
  for (const [re, seeds] of [[/maximum Life/, 3], [/Cold Resistance/, 3]] as const) for (let s = 1, known = new Map<string, Plan>(); s <= seeds; s++) {
    const m = mod(ring, re), e = takeOff(startEdit(ring), m), { item } = play(ring, e, s, known)
    assert.ok(!affixes(item).some((x) => x.def === m.def), 'silinmesi istenen mod duruyor')
    assert.equal(affixes(item).length, affixes(ring).length - 1)
    for (const k of affixes(ring)) if (k !== m) assert.ok(affixes(item).some((x) => fits(x.def, k.def!)), `${k.lines[0]} kayboldu`)
  }
})

test('Değiştir: eski mod gider, yenisi gelir, korunanlar kalır', () => {
  const ring = read(S.RING_OPEN), life = mod(ring, /maximum Life/), fam = families(ds, ring).find((f) => f.tiers.some((t) => t.mod === life.def))!
  const up = higher(fam.tiers, life.def)
  assert.ok(up.length && up.every((m) => m.l > life.def!.l))
  const want = up.at(-1)!, e = putOn(takeOff(startEdit(ring), life), want, keyOf(life)), look = lookAt(ring, e)
  assert.deepEqual([look.rows.filter((r) => r.state === 'gone').length, look.missing.length, look.free.p], [1, 1, 2])
  assert.ok(plan(ring, e).keep)
  // Until it is there the old one counts as gone, afterwards nothing is left to do
  const got: Item = { ...ring, mods: ring.mods.map((m) => (m === life ? { ...m, def: want, lines: want.x.split('\n') } : m)) }
  assert.ok(isDone(lookAt(got, e), e)); assert.ok(!isDone(look, e))
})

test('Geri al ve vazgeç hiçbir iz bırakmaz', () => {
  const ring = read(S.RING_OPEN), life = mod(ring, /maximum Life/), e = startEdit(ring), any = families(ds, ring).find((f) => f.affix === 'p' && !f.tiers.some((t) => t.mod === life.def))!.tiers[0]!.mod
  assert.equal(isEdited(e), false); assert.equal(isEdited(null), false)
  const off = takeOff(e, life), both = putOn(off, any, keyOf(life)), back = putBack(both, life)
  assert.ok(isEdited(off) && both.add.length === 1)
  assert.equal(back.keep.length, e.keep.length); assert.equal(isEdited(back), false)
  // A second pick for the same place takes the place of the first
  const two = families(ds, ring).filter((f) => f.affix === 'p').at(-1)!.tiers[0]!.mod
  assert.deepEqual(putOn(both, two, keyOf(life)).add.map((a) => a.mod), [two])
})

test('Yalnızca kaldırınca item göründüğü gibi biter, ekleyince boş yerlere bir şey gelebilir', () => {
  const ring = read(S.RING_OPEN), life = mod(ring, /maximum Life/), off = takeOff(startEdit(ring), life)
  assert.equal(jobOf(ring, off).exact, true); assert.deepEqual(jobOf(ring, off).gone.map((i) => ring.mods[i]), [life])
  assert.equal(jobOf(ring, putOn(off, families(ds, ring)[0]!.tiers[0]!.mod, null)).exact, false)
  assert.ok(!bareOf(ring, off).mods.includes(life) && bareOf(ring, off).mods.length === ring.mods.length - 1)
})

test('Düzenleme aynı item yeniden kopyalanınca durur, başka itemde durmaz', () => {
  const ring = read(S.RING_OPEN), e = takeOff(startEdit(ring), mod(ring, /maximum Life/)), bow = read(S.BOW_MAGIC)
  assert.ok(isSame(e, read(S.RING_OPEN)) && isSame(e, { ...ring, mods: ring.mods.slice(0, 1) }))
  assert.ok(!isSame(e, bow) && !isSame(e, { ...ring, ilvl: 70 }) && !isSame(e, { ...ring, name: 'Other Name' }))
  const white = read(S.RING_NORMAL), w = putOn(startEdit(white), families(ds, white)[0]!.tiers.at(-1)!.mod, null)
  assert.ok(isSame(w, { ...white, rarity: 'Rare', name: 'New Name' }), 'beyazdan nadire dönen item aynı itemdir')
  const same = renew(e, ds); assert.deepEqual(same.keep, e.keep)
})

test('Değişmeyecek her satır nedenini söyler: Corrupted, Fractured, Unique, rün, implicit, yetenek', () => {
  const ring = read(S.RING_RARE), hard = mod(ring, /Fire Resistance/), soft = mod(ring, /maximum Life/)
  for (const a of ASKS) { const r = answerFor(ring, actions, 'mod', hard, hard.lines, a); assert.ok(r && !r.ok && /Fractured/.test(r.text), a) }
  assert.equal(answerFor(ring, actions, 'mod', soft, soft.lines, 'remove'), null); assert.equal(answerFor(ring, actions, 'mod', soft, soft.lines, 'swap'), null)
  const value = answerFor(ring, actions, 'mod', soft, soft.lines, 'value')
  assert.ok(value?.ok && value.tools.some((t) => t.action.name === 'Divine Orb') && value.tools.some((t) => t.out.changes.some((c) => c.mod === soft)), 'Divine Orb ve uygun katalizör')
  const shut = read(S.RING_OPEN + '\r\n--------\r\nCorrupted'), m = affixes(shut)[0]!
  for (const a of ASKS) { const r = answerFor(shut, actions, 'mod', m, m.lines, a); assert.ok(r && !r.ok && /Corrupted/.test(r.text) && r.tools.every((t) => !t.out.blocked)) }
  const unique = read(S.UNIQUE), u = unique.mods.find((x) => x.kind !== 'implicit')!
  assert.ok(/sabittir/.test(answerFor(unique, actions, 'unique', u, u.lines, 'remove')!.text))
  const imp = ring.mods.find((x) => x.kind === 'implicit')!
  assert.ok(!answerFor(ring, actions, 'implicit', imp, imp.lines, 'remove')!.ok)
  assert.deepEqual(answerFor(ring, actions, 'implicit', imp, imp.lines, 'value')!.tools[0]!.omens, ['Omen of the Blessed'])
  assert.ok(answerFor(ring, actions, 'rune', null, ['x'], 'swap')!.ok && !answerFor(ring, actions, 'rune', null, ['x'], 'remove')!.ok)
  assert.deepEqual(['Grants Skill: Level 18 Chaos Bolt', 'Allocates Harness the Elements', '+1 to Level of all Spell Skills'].map(kindOfLine), ['skill', 'anoint', 'enchant'])
})

test('Kaldırabilenler: gerçekten o modu silebilenler, en kesini üstte', () => {
  const ring = read(S.RING_RARE), life = mod(ring, /maximum Life/), list = removers(ring, life, actions), first = list[0]!
  assert.ok(first.action.name === 'Orb of Annulment' && first.p === 1 && !first.fills, 'tek prefix: Sinistral Annulment kesin siler')
  assert.deepEqual(first.omens, ['Omen of Sinistral Annulment'])
  assert.ok(list.some((r) => r.action.name === 'Chaos Orb' && r.fills))
  for (const r of list) { const o = r.action.run(ring, new Set(r.omens)); assert.ok(!o.blocked); if (!r.chosen) assert.ok(o.removes.some((x) => x.mod === life)) }
  assert.equal(removers(ring, mod(ring, /Fire Resistance/), actions).filter((r) => !r.chosen).length, 0, 'Fractured mod silinmez')
  assert.ok(makesRoom(ring, actions))
})

test('Her item türünde her satıra bir cevap çıkar ve hesap çökmez', () => {
  const mods = new Map(ds.mods.map((m) => [m.id, m])), byId = new Map(actions.map((a) => [a.id, a]))
  for (const [name, text] of Object.entries({ RING_RARE: S.RING_RARE, RING_MAGIC: S.RING_MAGIC, BOW_MAGIC: S.BOW_MAGIC, JEWEL: S.JEWEL, WAND_REAL: S.WAND_REAL, TIME_LOST: S.TIME_LOST })) {
    const it = read(text), max = maxSlots(it, 'Rare'), look = lookAt(it, startEdit(it))
    assert.ok(look.rows.every((r) => r.state === 'keep'), name); assert.ok(look.free.p <= max.p && look.free.s <= max.s, name)
    assert.ok(extras(it, actions).every((x) => x.tools.length > 0 && x.open === x.tools.some((t) => !t.out.blocked)), name)
    const free = affixes(it).find((m) => m.def && !m.fractured)
    if (!free) continue
    const e = takeOff(startEdit(it), free), j = jobOf(it, e)
    if (checkTargets(it, j.targets, ds).problems.length) continue
    // The same through the worker's own format
    const out = unpack(work(ds, actions, { kind: 'plan', groups: null, item: relink(ds, JSON.parse(JSON.stringify(it)) as Item, mods), base: 2, gone: j.gone, exact: j.exact }, j.targets, price), mods, byId)
    assert.ok(out.keep ?? out.luck ?? out.fresh, `${name}: ${free.lines[0]} için hiç yol yok`)
    assert.equal(out.keep?.cost, plan(it, e).keep?.cost, name)
  }
})

test('Beyaz itemde eklenen mod: yol var, bittiğinde mod üstünde', () => {
  const white = read(S.RING_NORMAL), fam = families(ds, white).find((f) => /maximum Life/.test(f.label) && f.affix === 'p')!, want: ModDef = fam.tiers.at(-1)!.mod
  const e = putOn(startEdit(white), want, null)
  assert.deepEqual(lookAt(white, e).free, { p: 2, s: 3 })
  for (const s of [1, 2, 3]) assert.ok(affixes(play(white, e, s).item).some((m) => fits(m.def, want)))
})

const given = (it: Item, name: string, side: 'p' | 's'): ModDef => { const g = poolOf(ds, it).guaranteed.find(([n, i]) => n === name && ds.mods[i]!.t === side); assert.ok(g, name); return ds.mods[g[1]]! }
/** Average cost of playing the plan, next to what the plan says. */
function average(it: Item, targets: ModDef[], runs: number): { real: number; said: number } {
  const f = followRoute(ds, it, targets, actions, price, { base: 2 }, false), rand = seeded(11)
  assert.ok(f)
  let spent = 0
  for (let n = 0; n < runs; n++) for (let cur: Item = it, k = 0; ; k++) {
    assert.ok(k < 20000)
    const use: Use | null | 'done' | undefined = f.next(cur)
    if (use === 'done') break
    assert.ok(use, 'plan bu durumu bilmiyor')
    const t = tryAction(ds, cur, use.action, new Set(use.omens), rand)
    assert.ok(typeof t !== 'string', String(t))
    spent += [use.action.name, ...use.omens].reduce((s, x) => s + price(x)!, 0); cur = t.item
  }
  return { real: spent / runs, said: f.cost }
}

test('Prefix de suffix de olabilen modların yolu çıkar, masrafı denemelerle uyuşur', () => {
  const bow = read(S.BOW_MAGIC), jewel = read(S.JEWEL), keep = (it: Item) => affixes(it).map((m) => m.def!)
  for (const [it, name] of [[bow, 'Essence of the Abyss'], [jewel, 'Potent Liquid Ferocity']] as const) for (const side of ['p', 's'] as const) {
    const want = [...keep(it), given(it, name, side)]
    assert.ok(planRoute(ds, it, want, actions, price, { base: 2 }).keep, `${name} ${side}`)
    const { real, said } = average(it, want, 1500) // 500 denemede şans tek başına dörtte bir oynatabiliyor
    assert.ok(Math.abs(real / said - 1) < 0.25, `${name} ${side}: deneme ${real.toFixed(0)}, hesap ${said.toFixed(0)}`)
  }
})

test('Kilitli gelen mod yanlış tarafa düşebiliyorsa şansa kalmış der, açtığı yer de sayılır', () => {
  const jewel = read(S.JEWEL), more = given(jewel, 'Potent Liquid Contempt', 'p'), p = planRoute(ds, jewel, [...affixes(jewel).map((m) => m.def!), more], actions, price, { base: 2 })
  assert.equal(p.keep, null)
  assert.ok(p.luck && p.luck.p > 0.2 && p.luck.p < 0.8, String(p.luck?.p))
  assert.ok(p.fresh)
  const before = lookAt(jewel, startEdit(jewel)), after = lookAt(jewel, putOn(startEdit(jewel), more, 'p0', null))
  assert.equal(after.max.s, before.max.s + 1)
  const three = families(ds, jewel).filter((f) => f.tiers[0]!.mod.t === 's').slice(0, 3).map((f) => f.tiers[0]!.mod)
  assert.ok(checkTargets(jewel, three, ds).problems.length)
  assert.deepEqual(checkTargets(jewel, [...three, more], ds).problems, [])
})

test('Yol fiyat yüzünden çıkmıyorsa eksik fiyatın adını söyler', () => {
  const ring = read(S.RING_OPEN), bone = poolOf(ds, ring).desecrated.map((i) => ds.mods[i]!).find((m) => m.l <= ring.ilvl && m.t === 's')!, reach = reachAll(ds, ring, actions)
  assert.deepEqual(unpriced(reach, [bone], price), [])
  const names = unpriced(reach, [bone], (n) => (/Collarbone|Rib|Jawbone|Vertebrae/.test(n) ? null : price(n)))
  assert.ok(names.length && names.every((n) => /Collarbone/.test(n)), names.join())
  assert.deepEqual(unpriced(reach, [], () => null), [])
})
