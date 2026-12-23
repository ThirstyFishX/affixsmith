import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { buildActions } from '../src/core/actions.ts'
import { rateItem } from '../src/core/advice.ts'
import { affixes } from '../src/core/engine.ts'
import { METHODS, allowed, clues, fullAbyss, putrefaction, targetsOf } from '../src/core/howto.ts'
import { parseItem } from '../src/core/parse.ts'
import { SNAPSHOT } from '../src/core/price-snapshot.ts'
import { recipeStates, recipes } from '../src/core/recipes.ts'
import { planRoute } from '../src/core/route.ts'
import { revealOptions, tryAction } from '../src/core/simulate.ts'
import type { Dataset, Item } from '../src/core/types.ts'
import * as S from './samples.ts'

const ds: Dataset = JSON.parse(fs.readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8'))
const actions = buildActions(ds), price = (n: string): number | null => SNAPSHOT[n] ?? null
const read = (t: string): Item => { const r = parseItem(ds, t); assert.ok(r.ok, JSON.stringify(r)); return r.item }
const seeded = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const i20 = (x: Item) => (x.cls === 'Rings' ? 'Life Modifiers' : null)
const robe = read(S.ROBE)

test('nasıl yapılır: her sınıfın quality itemi doğru', () => {
  for (const [base, icon] of [['Greater Life Flask', "Glassblower's Bauble"], ['Thawing Charm', "Glassblower's Bauble"], ['Attuned Wand', "Arcanist's Etcher"], ['Heavy Bow', "Blacksmith's Whetstone"], [robe.base, "Armourer's Scrap"]] as const) {
    const b = ds.bases[base]!, list = clues({ ...robe, base, baseDef: b, cls: b.c, quality: { value: 20, type: null }, mods: [] } as Item)
    assert.ok(list.some((c) => c.icon === icon), `${base}: ${list.map((c) => c.icon).join(', ')}`)
  }
})
test('nasıl yapılır: değerli modlar ile birebir kopya ayrı hedeflerdir', () => {
  const rating = rateItem(ds, robe)!, t = targetsOf(robe, rating)
  assert.equal(t.exact.length, 6); assert.equal(t.ilvl, Math.max(...t.exact.map((m) => m.l)))
  assert.ok(t.valued.length > 0 && t.valued.length < 6)
  for (const m of t.valued) assert.equal(rating.mods.find((j) => j.mod.def === m)!.verdict, 'good')
  // Hepsi değerliyse iki sütun aynı şeyi söylemesin
  assert.deepEqual(targetsOf({ ...robe, mods: robe.mods.filter((m) => t.valued.includes(m.def!)) }, rating).valued, [])
})
test('nasıl yapılmış: izler yalnızca itemde yazandan çıkar', () => {
  assert.ok(fullAbyss(robe)); assert.deepEqual(clues(robe).map((x) => x.icon), ["Armourer's Scrap", "Artificer's Orb", 'Omen of Putrefaction'])
  for (const r of [robe, read(S.WAND_REAL), read(S.RING_RARE)]) for (const c of clues({ ...r, corrupted: true, sanctified: true, mods: r.mods.map((m, i) => ({ ...m, fractured: i === 0, crafted: i === 1, desecrated: i === 2 })), quality: { value: 20, type: i20(r) } })) assert.ok(ds.currencies[c.icon], c.icon) // her izin resmi var
  assert.ok(!fullAbyss({ ...robe, corrupted: false })) // tek tek kemikle 6 Desecrated olmaz ama Corrupted değilse iddia edilmez
  const one = { ...robe, mods: robe.mods.map((m, i) => ({ ...m, desecrated: i === 0 })) }
  assert.ok(!fullAbyss(one)); assert.ok(clues(one).some((x) => x.title === 'Abyss kemiği kullanılmış' && /^Bir mod/.test(x.text))); assert.equal(clues(one).at(-1)!.icon, 'Vaal Orb')
  assert.deepEqual(clues(read(S.RING_NORMAL)), [])
})
test('yöntem karşılaştırması: plan yalnızca kendi eşyalarını kullanır, hepsi birlikte en pahalısı olamaz', () => {
  const { valued } = targetsOf(robe, rateItem(ds, robe)), cost: Record<string, number> = {}
  for (const m of METHODS) {
    const own = allowed(actions, m.groups), { fresh } = planRoute(ds, robe, valued, own, price, { base: 2 })
    assert.ok(fresh, m.name); cost[m.id] = fresh.cost
    for (const s of fresh.stages) if (s.use) assert.ok(own.includes(s.use.action), `${m.name}: ${s.use.action.name}`)
  }
  for (const id of ['orb', 'essence', 'abyss']) assert.ok(cost.all! <= cost[id]! * 1.02, `${id} ${cost[id]} < hepsi ${cost.all}`)
})
test('tam Abyss tahmini: kolay hedef zordan sık tutar, masraf deneme fiyatıyla tutarlı', () => {
  const t = targetsOf(robe, rateItem(ds, robe)), run = (mods: typeof t.exact) => putrefaction(ds, robe, mods, actions, price, 2, seeded(7), 400)
  const easy = run([t.exact[3]!]), hard = run(t.valued)
  assert.ok(easy[0]!.p > hard[0]!.p, `${easy[0]!.p} ${hard[0]!.p}`)
  for (const g of [...easy, ...hard]) { assert.ok(g.p >= 0 && g.p <= 1); if (g.p) assert.ok(Math.abs(g.cost! - g.perTry! / g.p) < 1e-6); else assert.equal(g.cost, null) }
  assert.deepEqual(run(t.valued), hard) // aynı tohum, aynı sonuç
  assert.deepEqual(run([]), [])
})
test('Well of Souls seçenekleri item level\'a ve tarafa uyar; havuz önbelleği itemler arasında karışmaz', () => {
  const bone = actions.find((a) => a.name === 'Preserved Rib')!, rand = seeded(3)
  const at = (ilvl: number) => { const it: Item = { ...robe, ilvl, corrupted: false, mods: [] }, r = tryAction(ds, it, bone, new Set(), rand); assert.ok(typeof r !== 'string', String(r)); return r.item }
  for (const ilvl of [82, 45, 82, 30]) for (let n = 0; n < 40; n++) {
    const it = at(ilvl), hidden = affixes(it).find((m) => m.pending)!, list = revealOptions(ds, it, hidden, rand)
    assert.equal(list.length, 3); assert.equal(new Set(list).size, 3)
    for (const m of list) { assert.equal(m.t, hidden.affix); assert.ok(m.l <= ilvl, `ilvl ${ilvl}: ${m.x} (${m.l})`) }
  }
})
test('kilitli itemde işe yaramayan yollar "yapılabilir" görünmez; yükseltici Forgemark kendi yolunda kalır', () => {
  const list = recipeStates(ds, robe, actions)
  assert.ok(list.find((r) => r.recipe.id === 'theme')?.blocked ?? true)
  assert.ok(!list.some((r) => r.recipe.section === 'Add a mod' && !r.blocked))
  const all = recipes(ds, robe), up = actions.filter((a) => a.name.startsWith('Sanguar '))
  assert.equal(up.length, 3)
  for (const a of up) assert.deepEqual(all.filter((r) => r.covers(a)).map((r) => r.id), ['forgeup'])
})
