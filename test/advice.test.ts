import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { buildActions, type Action } from '../src/core/actions.ts'
import { cheapestWay, propose, rateItem } from '../src/core/advice.ts'
import { affixes, canBeRare, families, maxSlots, poolOf, slots, weights } from '../src/core/engine.ts'
import { marketRows, presetEdits } from '../src/core/market.ts'
import { checkTargets } from '../src/core/goal.ts'
import { resolveSockets } from '../src/core/sockets.ts'
import { parseItem } from '../src/core/parse.ts'
import { SNAPSHOT } from '../src/core/price-snapshot.ts'
import { sameUnit } from '../src/core/price.ts'
import { reachAll } from '../src/core/reach.ts'
import { SECTIONS, recipeStates, recipes } from '../src/core/recipes.ts'
import { fits, followRoute, planRoute } from '../src/core/route.ts'
import { reveal, revealOptions, tryAction } from '../src/core/simulate.ts'
import type { Dataset, Item, ModDef } from '../src/core/types.ts'
import { RULES, VALUED, plainText } from '../src/core/value.ts'
import { SCHEMA } from '../src/data/build.ts'
import { pack, relink, unpack } from '../src/ui/wire.ts'
import * as S from './samples.ts'

const ds: Dataset = JSON.parse(fs.readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8'))
const actions = buildActions(ds), price = (n: string): number | null => SNAPSHOT[n] ?? null
const read = (t: string): Item => { const r = parseItem(ds, t); assert.ok(r.ok, JSON.stringify(r)); return r.item }
const act = (name: string): Action => { const a = actions.find((x) => x.name === name); assert.ok(a, `${name} yok`); return a }
const seeded = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const SAMPLES = { RING_RARE: S.RING_RARE, RING_OPEN: S.RING_OPEN, RING_NORMAL: S.RING_NORMAL, BOW_MAGIC: S.BOW_MAGIC, JEWEL: S.JEWEL, RING_MAGIC: S.RING_MAGIC, RING_UNREVEALED: S.RING_UNREVEALED, WAND_REAL: S.WAND_REAL }
/** Her item türünden bir beyaz taban. */
const KINDS = [...new Map(Object.values(ds.bases).filter((b) => ds.pools[b.p]?.normal.length).map((b) => [b.k, b])).values()]
const white = (base: string): Item => read(`Item Class: X\nRarity: Normal\n${base}\n--------\nItem Level: 82`)
const tier = (it: Item, re: RegExp, n: number): ModDef => { const f = families(ds, it).find((x) => re.test(x.label)); assert.ok(f, String(re)); return f.tiers[n - 1]!.mod }

/** Rare item, istenen modlarla. */
const rare = (base: string, mods: ModDef[]): Item => ({ ...white(base), rarity: 'Rare', mods: mods.map((def) => ({ kind: def.t === 'p' ? 'prefix' : 'suffix', affix: def.t, name: def.n, tier: null, lines: [def.x], fractured: false, desecrated: false, crafted: false, pending: false, def })) })
/** Havuzdan birbirine ve istenene değmeyen modlar. */
const others = (base: string, p: number, s: number, not: ModDef[] = []): ModDef[] => { const used = new Set(not.flatMap((m) => m.g)), out: ModDef[] = [], pool = poolOf(ds, white(base)).normal.map(([i]) => ds.mods[i]!); for (const [t, n] of [['p', p], ['s', s]] as const) for (let k = 0; k < n; k++) { const m = pool.find((x) => x.t === t && !x.g.some((g) => used.has(g)))!; m.g.forEach((g) => used.add(g)); out.push(m) } return out }
test('kemiğin gösterilen şansı denemede çıkanla aynı: yer boşken de item doluyken de, lord omeniyle de', () => {
  for (const [base, re, bone, omens] of [['Ruby', /^\(1-2\)% increased Dexterity/, 'Preserved Cranium', ['Omen of Dextral Necromancy']], ['Gold Ring', /to Lightning and Chaos Resistances/, 'Preserved Collarbone', ['Omen of the Sovereign']], ['Heavy Bow', /Penetrate .* Lightning/, 'Preserved Jawbone', []]] as const) for (const full of [false, true]) {
    const want = poolOf(ds, white(base)).desecrated.map((i) => ds.mods[i]!).find((m) => re.test(m.x))!, max = maxSlots(white(base), 'Rare'), it = rare(base, others(base, full ? max.p : 1, full ? max.s : 1, [want])), rand = seeded(5)
    const way = reachAll(ds, it, actions).find((r) => r.fam.tiers.some((t) => t.mod === want))!.ways.get(want)!.find((w) => w.action.name === bone && w.omens.join() === omens.join())!
    let hit = 0
    for (let i = 0; i < 6000; i++) { const t = tryAction(ds, it, act(bone), new Set(omens), rand); assert.ok(typeof t !== 'string'); if (revealOptions(ds, t.item, t.item.mods.find((m) => m.pending)!, rand).includes(want)) hit++ }
    assert.ok(way.guess && Math.abs(way.p - hit / 6000) < 0.02, `${base} ${full}: gösterilen ${way.p.toFixed(3)}, deneme ${(hit / 6000).toFixed(3)}`)
  }
  const wand = rare('Attuned Wand', others('Attuned Wand', 1, 1)), vials = reachAll(ds, wand, actions).flatMap((r) => [...r.ways.values()].flat()).filter((w) => w.action.name.startsWith('Bloodvial'))
  assert.ok(vials.length >= 2 && vials.every((w) => Math.abs(w.p * vials.length - 1) < 1e-9), 'Bloodvial tek mod getirir, üçünden biri seçilmez')
})
test('ağırlığı bilinmeyen kademe en yakın kademesinin ağırlığını alır, her yerde aynı', () => {
  const it = white('Gold Ring'), raw = new Map(poolOf(ds, it).normal.map(([i, w]) => [ds.mods[i]!, w])), all = new Map(weights(ds, it).map((x) => [x.mod, x.w])), some = families(ds, it).find((f) => f.tiers.some((t) => !raw.get(t.mod)) && f.tiers.some((t) => raw.get(t.mod)))!
  assert.ok(some, 'örnek değişmiş'); const known = some.tiers.filter((t) => raw.get(t.mod)); for (const t of some.tiers) assert.equal(all.get(t.mod), raw.get(t.mod) || raw.get(known.reduce((a, b) => (Math.abs(b.mod.l - t.mod.l) < Math.abs(a.mod.l - t.mod.l) ? b : a)).mod))
  assert.ok([...all.values()].every((w) => w > 0))
})
test('Mark of the Abyssal Lord: kemik işareti siler, plan bunu sonraki adımlarda da bilir', () => {
  for (const [base, side, to] of [['Heavy Bow', 's', 'p'], ['Heavy Bow', 'p', 'p'], ['Gold Ring', 's', 'p']] as const) {
    const pool = poolOf(ds, white(base)), mark = pool.guaranteed.map(([, i]) => ds.mods[i]!).find((m) => /Mark of the Abyssal/.test(m.x) && m.t === side)!, rest = others(base, 1, 1), it = rare(base, [mark, ...rest])
    const want = pool.desecrated.map((i) => ds.mods[i]!).find((m) => m.t === to && !m.g.some((g) => rest.some((x) => x.g.includes(g))))!, f = followRoute(ds, it, [want], actions, price, { base: 2 }, false)!, rand = seeded(3)
    let sum = 0
    for (let n = 0; n < 400; n++) for (let cur = it, steps = 0; ; assert.ok(++steps < 50_000, 'plan dönüp duruyor')) {
      const use = f.next(cur); if (use === 'done') break
      assert.ok(use); const t = tryAction(ds, cur, use.action, new Set(use.omens), rand); assert.ok(typeof t !== 'string', String(t)); sum += [use.action.name, ...use.omens].reduce((s, x) => s + price(x)!, 0); cur = t.item
      for (let h; (h = cur.mods.find((m) => m.pending));) { const list = revealOptions(ds, cur, h, rand), r = reveal(cur, h, list.find((m) => fits(m, want)) ?? list[0]!, rand); assert.ok(typeof r !== 'string'); cur = r.item }
    }
    assert.ok(Math.abs(sum / 400 / f.cost - 1) < 0.18, `${base} ${side}: hesap ${f.cost.toFixed(0)}, deneme ${(sum / 400).toFixed(0)}`)
  }
})
test('Omen of Whittling: plan itemdeki boş modların seviyesini ve tarafını bilir, yazdığı maliyet oynayınca da çıkar', () => {
  const base = '[DNT] Ritualistic Axe', at = { ...white(base), ilvl: 75 }, pool = poolOf(ds, at), all = [...pool.normal.map(([i]) => ds.mods[i]!), ...pool.guaranteed.map(([, i]) => ds.mods[i]!), ...pool.desecrated.map((i) => ds.mods[i]!)], of = (re: RegExp) => all.find((m) => re.test(m.x))!
  const it = { ...rare(base, [/^Adds \(62-85\) to \(101-129\) Fire/, /^Adds 1 to \(4-6\) Lightning/, /^\(155-169\)% increased Phys/, /^\+\(9-12\) to Strength/].map(of)), ilvl: 75 }
  for (const want of [
    [/^Adds \(62-85\) to \(101-129\) Fire/, /^Gain .*15-20.*Damage as Extra Light/, /^Hits with this Weapon Penetrate \(15-25\)% Light/], // eskiden otuz katı tutuyordu
    [/^\(155-169\)% increased Phys/, /^Gain .*15-20.*Damage as Extra Phys/, /^Adds \(16-24\) to \(28-42\) Phys/, /^\(37-46\)% increased Critical Hit/], // beş katı
  ].map((list) => list.map(of))) {
    const f = followRoute(ds, it, want, actions, price, { base: 2 }, false)!, rand = seeded(9), N = 150; let sum = 0, whittled = 0
    for (let n = 0; n < N; n++) for (let cur = it, steps = 0; ; assert.ok(++steps < 50_000, 'plan dönüp duruyor')) {
      const use = f.next(cur); if (use === 'done') break
      assert.ok(use); whittled += Number(use.omens.includes('Omen of Whittling')); const t = tryAction(ds, cur, use.action, new Set(use.omens), rand); assert.ok(typeof t !== 'string', String(t)); sum += [use.action.name, ...use.omens].reduce((s, x) => s + price(x)!, 0); cur = { ...t.item, ilvl: 75 }
      for (let h; (h = cur.mods.find((m) => m.pending));) { const list = revealOptions(ds, cur, h, rand), r = reveal(cur, h, list.find((m) => want.some((x) => fits(m, x))) ?? list[0]!, rand); assert.ok(typeof r !== 'string'); cur = { ...r.item, ilvl: 75 } }
    }
    const ratio = sum / N / f.cost; assert.ok(whittled > 0, 'örnek değişmiş'); assert.ok(ratio < 1.45 && ratio > 0.7, `hesap ${f.cost.toFixed(0)}, deneme ${(sum / N).toFixed(0)}`)
  }
})
test('plan hangi modun Desecrated olduğunu bilir: başka mod silinince yeni kemik hakkı doğmuş saymaz', () => {
  const base = 'Conscripted Instrument', pool = poolOf(ds, white(base)), all = [...pool.normal.map(([i]) => ds.mods[i]!), ...pool.guaranteed.map(([, i]) => ds.mods[i]!)], of = (l: number, re: RegExp) => all.find((m) => m.l === l && re.test(m.x))!
  const own = [of(30, /^\(14-16\)% increased Attac/), of(59, /^\(47-56\)% increased Criti/), of(65, /^Adds \(27-41\) to \(46-69\)/), of(75, /^\(155-169\)% increased Phy/)], want = [...own, of(72, /^Gain \(25-33\)% of Damage/), of(72, /^\+3 to Level of all Attac/)]
  const it = rare(base, [...own, of(70, /^\(31-45\)% increased Magni/)]), f = followRoute(ds, it, want, actions, price, { base: 2 }, false)!, rand = seeded(11), N = 250; let sum = 0
  for (let n = 0; n < N; n++) for (let cur = it, steps = 0; ; assert.ok(++steps < 50_000, 'plan dönüp duruyor')) {
    const use = f.next(cur); if (use === 'done') break
    assert.ok(use); const t = tryAction(ds, cur, use.action, new Set(use.omens), rand); assert.ok(typeof t !== 'string', String(t)); sum += [use.action.name, ...use.omens].reduce((s, x) => s + price(x)!, 0); cur = t.item
    for (let h, again = use.omens.includes('Omen of Abyssal Echoes'); (h = cur.mods.find((m) => m.pending));) {
      const have = affixes(cur), good = (m: ModDef) => want.some((x) => fits(m, x) && !have.some((y) => fits(y.def, x))); let list = revealOptions(ds, cur, h, rand); if (again && !list.some(good)) { again = false; list = revealOptions(ds, cur, h, rand) }
      const r = reveal(cur, h, list.find(good) ?? list.find((m) => !want.some((x) => x.g.some((g) => m.g.includes(g)))) ?? list[0]!, rand); assert.ok(typeof r !== 'string'); cur = r.item
    }
  }
  assert.ok(Math.abs(sum / N / f.cost - 1) < 0.22, `hesap ${f.cost.toFixed(0)}, deneme ${(sum / N).toFixed(0)}`) // önceki hesap 1,7 katı tutuyordu
})
test('beyazdan başlarken itemdeki rune sayılmaz', () => {
  const it = { ...rare('Gold Ring', []), runes: ['+1 Suffix Modifier allowed'] }, four = families(ds, white('Gold Ring')).filter((f) => f.affix === 's').slice(0, 4).map((f) => f.tiers.at(-1)!.mod)
  assert.equal(maxSlots(it, 'Rare').s, 4); assert.equal(planRoute(ds, it, four, actions, price, { base: 2 }).fresh, null); assert.ok(planRoute(ds, it, four.slice(0, 3), actions, price, { base: 2 }).fresh)
})

test('"Şu an gelir" ancak ve ancak o modu getiren bir eşya gerçekten atılabiliyorsa yazar', () => {
  const craft = new Set(['Basic orbs', 'Essence', 'Alloy', 'Delirium (Emotion)', 'Abyss (Desecration)', 'Forgemark'])
  for (const [name, text] of Object.entries(SAMPLES)) {
    const it = read(text), can = new Set<ModDef>()
    for (const a of actions) if (craft.has(a.group)) { const o = a.run(it); if (!o.blocked) for (const m of [...o.sure, ...o.adds.filter((r) => r.p > 0).map((r) => r.mod), ...o.options]) if (m.t && m.l <= it.ilvl) can.add(m) }
    for (const r of reachAll(ds, it, actions)) {
      const really = r.fam.tiers.some((t) => can.has(t.mod))
      if (r.state === 'now') assert.ok(really, `${name}: ${r.fam.label} gelmiyor`)
      else if (r.state !== 'have') assert.ok(!really, `${name}: ${r.fam.label} geliyor ama "${r.why}" yazıyor`)
    }
  }
})

test('Prefix ve suffixi dolu Magic itemde essence modları "dolu" sayılmaz', () => {
  const it = read(S.RING_MAGIC), s = slots(it)
  assert.equal(it.rarity, 'Magic')
  const full: Item = { ...it, mods: [...it.mods.filter((m) => !m.affix), ...(['p', 's'] as const).map((t) => { const f = families(ds, it).find((x) => x.affix === t)!; return { ...it.mods.find((m) => m.affix)!, kind: t === 'p' ? 'prefix' as const : 'suffix' as const, affix: t, def: f.tiers.at(-1)!.mod } })] }
  assert.equal(slots(full).p.open + slots(full).s.open, 0); assert.ok(s)
  const given = new Set(ds.pools[full.baseDef!.p]!.guaranteed.filter(([n]) => ds.currencies[n]?.d.startsWith('Upgrades a Magic')).map(([, i]) => ds.mods[i]!))
  const list = reachAll(ds, full, actions), own = new Set(affixes(full).flatMap((m) => m.def!.g))
  const essence = list.filter((r) => r.fam.tiers.some((t) => given.has(t.mod) && !t.locked && !t.mod.g.some((g) => own.has(g))))
  assert.ok(essence.length > 5)
  for (const r of essence) assert.equal(r.state, 'now', `${r.fam.label}: ${r.why}`)
  for (const r of list) assert.ok(!/dolu/.test(r.why ?? ''), `${r.fam.label}: ${r.why}`)
})

test('Dolu Rare itemde Perfect Essence, Alloy ve kemik yine çalışır', () => {
  const it = read(S.WAND_REAL), used = affixes(it), groups = new Set(used.flatMap((m) => m.def?.g ?? []))
  const add: ModDef[] = []
  for (const f of families(ds, it)) { const m = f.tiers.at(-1)!.mod, n = used.filter((x) => x.affix === m.t).length + add.filter((x) => x.t === m.t).length; if (n < 3 && !m.g.some((g) => groups.has(g) || add.some((x) => x.g.includes(g)))) add.push(m) }
  const full: Item = { ...it, mods: [...it.mods, ...add.map((def) => ({ ...used[0]!, kind: def.t === 'p' ? 'prefix' as const : 'suffix' as const, affix: def.t, def, lines: [def.x] }))] }
  assert.equal(slots(full).p.open + slots(full).s.open, 0)
  const now = reachAll(ds, full, actions).filter((r) => r.state === 'now'), from = new Set(now.flatMap((r) => [...r.ways.values()].flat()).filter((w) => !w.need).map((w) => w.action.group))
  for (const g of ['Essence', 'Alloy', 'Abyss (Desecration)', 'Basic orbs']) assert.ok(from.has(g as never), g)
})

test('Gelmeyen her mod için belirli bir neden yazar', () => {
  for (const [name, text] of Object.entries(SAMPLES)) for (const r of reachAll(ds, read(text), actions)) if (r.state === 'never') assert.ok(r.why && r.why !== 'şu an bu modu getirebilecek bir eşya yok', `${name}: ${r.fam.label}`)
})

test('Değer tablosundaki her kural veride bir moda uyar', () => {
  const seen: [string, string, 'p' | 's' | null][] = []
  for (const b of KINDS) for (const c of Object.values(ds.bases).filter((x) => x.k === b.k)) { const p = ds.pools[c.p]!; for (const i of new Set([...p.normal.map((x) => x[0]), ...p.desecrated, ...p.breach, ...p.bloodmark, ...p.guaranteed.map((x) => x[1])])) seen.push([c.k, plainText(ds.mods[i]!), ds.mods[i]!.t]) }
  const uniq = [...new Map(seen.map((x) => [x.join('|'), x])).values()]
  for (const r of RULES) assert.ok(uniq.some(([k, x, t]) => (!r.k || (r.k as readonly string[]).includes(k)) && (!r.t || r.t === t) && r.re.test(x)), String(r.re))
})

test('Her item türü için hedefler geçerli: yer aşmaz, aynı gruptan iki mod istemez, ulaşılabilir', () => {
  for (const b of KINDS) {
    const name = Object.keys(ds.bases).find((n) => ds.bases[n] === b)!, it: Item = { ...white(name) }
    if (!it.baseDef || !VALUED.has(b.k)) { assert.equal(rateItem(ds, it), null, b.k); continue }
    const rating = rateItem(ds, it)!
    assert.equal(rating.label, 'empty')
    for (const theme of rating.themes) {
      const sets = propose(ds, it, actions, price, theme), max = maxSlots(it, 'Rare')
      if (canBeRare(it)) assert.ok(sets.length, `${b.k} ${theme}: öneri yok`)
      for (const s of sets) {
        assert.ok(s.targets.filter((t) => t.t === 'p').length <= max.p && s.targets.filter((t) => t.t === 's').length <= max.s, `${b.k} ${s.name}: yer aşıldı`)
        const g = s.targets.flatMap((t) => [...new Set(t.g)]); assert.equal(new Set(g).size, g.length, `${b.k} ${s.name}: aynı grup`)
        const reach = reachAll(ds, it, actions)
        for (const t of s.targets) { const r = reach.find((x) => x.fam.tiers.some((y) => y.mod === t))!; assert.ok(r.state !== 'never' && cheapestWay(r, t, price), `${b.k}: ${t.x}`) }
      }
    }
  }
})

test('Itemdeki iyi modlar hedefte korunur', () => {
  const it = read(S.WAND_REAL), chaos = affixes(it).find((m) => m.lines[0]!.includes('Chaos Spell'))!.def!
  for (const s of propose(ds, it, actions, price, 'spell')) assert.ok(s.kept.includes(chaos) && s.targets.includes(chaos), s.name)
})

test('Yolun hesaplanan ortalaması, gerçek deneme motorundaki ortalamayla uyuşur', () => {
  const it = read(S.RING_NORMAL), targets = [tier(it, /^\+# to maximum Life$/, 3), tier(it, /^\+#% to Fire Resistance$/, 3)]
  const route = followRoute(ds, it, targets, actions, price, { base: 2 }, true)!
  assert.ok(route)
  const bare: Item = { ...it, rarity: 'Normal', mods: it.mods.filter((m) => !m.affix) }, rng = seeded(7), runs = 2500
  let spent = 0, steps = 0, clash = 0
  for (let i = 0; i < runs; i++) {
    let cur = bare; spent += 2
    for (let n = 0; ; n++) {
      assert.ok(n < 5000, 'yol bitmiyor')
      const u = route.next(cur)
      assert.notEqual(u, undefined, 'tanınmayan durum')
      if (u === 'done') break
      if (!u) { cur = bare; spent += 2; continue }
      const r = tryAction(ds, cur, u.action, new Set(u.omens), rng)
      // Plan, aranan modun düşük kademesinin gelmiş olmasını ortalama alır; o nadir durumda yeni tabanla başlanır.
      if (typeof r === 'string') { assert.match(r, /aynı gruptan/); clash++; cur = bare; spent += 2; continue }
      spent += [u.action.name, ...u.omens].reduce((s, x) => s + price(x)!, 0); steps++; cur = r.item
      for (let p; (p = cur.mods.find((m) => m.pending)); ) {
        const list = revealOptions(ds, cur, p, rng), have = affixes(cur), pick = list.find((m) => targets.some((t) => fits(m, t) && !have.some((h) => fits(h.def, t)))) ?? list[0]!
        cur = reveal(cur, p, pick, rng).item
      }
    }
    for (const t of targets) assert.ok(affixes(cur).some((m) => fits(m.def, t)))
  }
  assert.ok(clash < steps * 0.01, `${clash}/${steps}`)
  const ratio = spent / runs / route.cost
  assert.ok(ratio > 0.88 && ratio < 1.12, `hesap ${route.cost.toFixed(1)}, deneme ${(spent / runs).toFixed(1)}`)
})

test('Hedef zaten tamamsa yol boş, masraf sıfır', () => {
  const it = read(S.WAND_REAL), p = planRoute(ds, it, affixes(it).slice(0, 2).map((m) => m.def!), actions, price, { base: 2 })
  assert.equal(p.keep?.cost, 0); assert.equal(p.keep?.stages.length, 0); assert.equal(p.better, 'keep')
})

test('Plan iş parçacığından kayıpsız döner', () => {
  const it = read(S.RING_MAGIC), mods = new Map(ds.mods.map((m) => [m.id, m])), byId = new Map(actions.map((a) => [a.id, a]))
  const t = [tier(it, /^\+# to maximum Life$/, 4), tier(it, /^\+#% to Cold Resistance$/, 4)], p = planRoute(ds, it, t, actions, price, { base: 2 }), q = unpack(pack(p), mods, byId)
  assert.deepEqual(q, p)
  assert.ok(q.fresh!.stages[0]!.use!.action === p.fresh!.stages[0]!.use!.action && q.targets[0] === t[0])
  const copy = relink(ds, structuredClone(it), mods)
  assert.ok(affixes(copy).every((m, i) => m.def === affixes(it)[i]!.def))
})

test('Craft yolları: yazan her eşya gerçek, her craft eşyası bir yolda geçer', () => {
  const names = new Set([...Object.keys(ds.currencies), ...ds.augments.map((a) => a.n)]), items = [read(S.WAND_REAL), read(S.RING_NORMAL), white('Ruby'), white('Waystone (Tier 15)')], covered = new Set<string>()
  for (const it of items) for (const r of recipes(ds, it)) {
    assert.ok(r.section !== 'Gems' && SECTIONS.includes(r.section))
    for (const s of r.steps) for (const n of [...s.use, ...(s.omens ?? [])]) assert.ok(names.has(n), `${r.name}: ${n}`)
    for (const a of actions) if (r.covers(a)) covered.add(a.id)
  }
  assert.deepEqual(actions.filter((a) => !covered.has(a.id)).map((a) => a.name), [])
  // Bir yol "yapılabilir" diyorsa eşyalarından biri gerçekten atılabilir.
  for (const it of items) for (const r of recipeStates(ds, it, actions)) if (!r.blocked && !['light', 'sanctify', 'putrefaction', 'waystone'].includes(r.recipe.id)) assert.ok(r.actions.some((a) => !a.run(it).blocked), r.recipe.name)
})

test('Chaotic omenler yalnızca Waystone\'da', () => {
  const map = white('Waystone (Tier 15)'), rare: Item = { ...map, rarity: 'Rare', mods: families(ds, map).slice(0, 1).map((f) => ({ ...read(S.RING_RARE).mods.find((m) => m.affix)!, affix: f.affix, def: f.tiers[0]!.mod, lines: [f.tiers[0]!.mod.x], fractured: false, desecrated: false, crafted: false })) }
  assert.equal(act('Chaos Orb').run(rare, new Set(['Omen of Chaotic Rarity'])).blocked, null)
  assert.match(act('Chaos Orb').run(read(S.WAND_REAL), new Set(['Omen of Chaotic Rarity'])).blocked!, /Waystone/)
})

test('Essence, tabana uymayan türevi listelemez', () => {
  assert.equal(ds.schema, SCHEMA)
  const given = (base: string, name: string) => ds.pools[ds.bases[base]!.p]!.guaranteed.filter(([n]) => n === name).map(([, i]) => plainText(ds.mods[i]!))
  const wand = given('Attuned Wand', 'Essence of the Infinite')
  assert.ok(wand.length && wand.every((x) => /Intelligence/.test(x)), wand.join())
  for (const [n, b] of Object.entries(ds.bases)) if (b.k === 'Body Armour' && !b.page?.endsWith('str_dex_int')) assert.ok(given(n, 'Essence of Enhancement').length <= 1, n)
})

test('Yedek fiyatlar geçerli ve temel eşyaları kapsar', () => {
  for (const [n, p] of Object.entries(SNAPSHOT)) assert.ok(p > 0 && Number.isFinite(p) && ds.currencies[n], n)
  for (const n of ['Orb of Transmutation', 'Orb of Augmentation', 'Regal Orb', 'Orb of Alchemy', 'Exalted Orb', 'Chaos Orb', 'Orb of Annulment', 'Fracturing Orb', 'Omen of Whittling', 'Omen of Light']) assert.ok(SNAPSHOT[n], n)
  assert.equal(SNAPSHOT['Exalted Orb'], 1)
})

test('Seviyesi itemi aşan garanti moda ne liste ne yol ne deneme güvenir', () => {
  let seen = 0
  for (const base of ['Heavy Bow', 'Attuned Wand', 'Sapphire Ring']) {
    const item: Item = { ...white(base), ilvl: 30 }, rare: Item = { ...item, rarity: 'Rare' }
    for (const a of actions.filter((x) => x.group === 'Essence' || x.group === 'Alloy')) {
      const it: Item = ds.currencies[a.name]!.d.startsWith('Upgrades a Magic') ? { ...item, rarity: 'Magic' } : rare, o = a.run(it)
      if (o.blocked || !o.sure.length || !o.sure.every((m) => m.l > 30)) continue
      seen++
      assert.match(String(tryAction(ds, it, a, new Set(), seeded(1))), /doğrulanmadı/, a.name)
      for (const r of reachAll(ds, it, actions)) for (const m of o.sure) assert.ok(!r.ways.get(m)?.some((w) => w.action.name === a.name), `${a.name} listede`)
    }
    const themes = rateItem(ds, rare)?.themes ?? []
    assert.ok(themes.length, base)
    for (const t of themes) for (const s of propose(ds, item, actions, price, t)) for (const st of planRoute(ds, item, s.targets, actions, price, { base: 2 }).fresh?.stages ?? []) {
      if (st.use && ['Essence', 'Alloy'].includes(st.use.action.group)) {
        const sure = [rare, { ...rare, rarity: 'Magic' as const }].flatMap((x) => st.use!.action.run(x).sure)
        for (const g of st.gains) assert.ok(sure.some((m) => fits(m, g.target) && m.l <= 30), `${base} ${s.id}: ${st.use.action.name}`)
      }
    }
  }
  assert.ok(seen > 5, `yalnızca ${seen} örnek`)
})

test('Yan yana yazılan fiyatlar tek birimde', () => {
  assert.equal(sameUnit(76, [400], 250), '0,3 Divine')
  assert.equal(sameUnit(400, [76], 250), '1,6 Divine')
  assert.equal(sameUnit(76, [100], 250), '76 Exalted')
  assert.equal(sameUnit(76, [400], null), '76 Exalted')
})

test('Benzerini bul: işe yaramayan mod aranmaz, iyi mod hep aranır', () => {
  const it = read(S.WAND_REAL), rating = rateItem(ds, it)!, rows = marketRows(ds, it), of = (r: (typeof rows)[number]) => rating.mods.find((j) => j.mod === r.mod)?.verdict
  const e = presetEdits(rows, 'wide', 10, (r) => (of(r) === 'good' ? 2 : of(r) === 'filler' ? 0 : 1)), on = rows.filter((r) => e[r.id]!.on)
  assert.ok(rows.some((r) => of(r) === 'filler') && on.length > 0)
  assert.ok(on.every((r) => of(r) !== 'filler'))
  assert.ok(rows.every((r) => of(r) !== 'good' || e[r.id]!.on))
})

test('Robe: iki soket rünle dolu okunur, modlar Desecrated ve geçerli bir hedef', () => {
  const it = read(S.ROBE)
  assert.equal(it.sockets, 2)
  assert.equal(it.corrupted, true)
  assert.equal(affixes(it).length, 6)
  assert.ok(affixes(it).every((m) => m.desecrated && m.def), JSON.stringify(affixes(it).map((m) => m.def?.id ?? m.lines)))
  const worn = resolveSockets(ds, it).options[0] ?? []
  assert.ok(worn.length > 0 && worn.length <= 2, 'rünler çözülemedi')
  const c = checkTargets({ ...it, corrupted: false, rarity: 'Normal', mods: [] }, affixes(it).map((m) => m.def!), ds)
  assert.deepEqual(c.problems, [])
})
