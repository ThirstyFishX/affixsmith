import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { buildActions } from '../src/core/actions.ts'
import { OUT_OF_SCOPE, unknownItems } from '../src/core/coverage.ts'
import { stuffCrafts, stuffNames, stuffOf, type Gem } from '../src/core/gems.ts'
import { marketRows, presetEdits } from '../src/core/market.ts'
import { evenOdds } from '../src/core/engine.ts'
import { METHODS, suits } from '../src/core/howto.ts'
import { parseItem } from '../src/core/parse.ts'
import { reachAll } from '../src/core/reach.ts'
import { tryVaal, vaalOutcomes } from '../src/core/simulate.ts'
import { BOSS_DROPS, dropsOf } from '../src/core/boss-drops.ts'
import { beside } from '../src/core/place.ts'
import { notHere, recipeStates } from '../src/core/recipes.ts'
import type { Dataset } from '../src/core/types.ts'
import { kindsOnSite } from '../src/data/trade-kinds.ts'
import * as S from './samples.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset, actions = buildActions(ds)
const read = (t: string) => { const p = parseItem(ds, t); assert.ok(p.ok, JSON.stringify(p).slice(0, 200)); return p.item }
const text = (...l: string[]) => l.join('\r\n')

const GEM = ['Rarity: Gem', 'Explosive Shot', '--------', 'Attack, AoE, Projectile, Fire', 'Level: 14', 'Mana Cost: 41', 'Quality: +8% (augmented)', 'Sockets: G G G G ', '--------', 'Place into an empty skill gem slot']
test("gem: \"Item Class\" satırı olsa da olmasa da tanınır; level, kalite, soket ve Corrupted okunur", () => {
  for (const t of [text(...GEM), text('Item Class: Skill Gems', ...GEM)]) {
    const p = parseItem(ds, t) as { ok: false; gem?: Gem }; assert.equal(p.ok, false); assert.deepEqual(p.gem, { level: 14, quality: 8, sockets: 4, corrupted: false })
  }
  assert.equal((parseItem(ds, text(...GEM, '--------', 'Corrupted')) as { gem?: Gem }).gem?.corrupted, true)
})
test("gem craft'ları: geçen her eşya veride var, yapılamayanın nedeni yazılır ve sona gider", () => {
  for (const n of stuffNames()) assert.ok(ds.currencies[n], `${n} veride yok`)
  const of = (g: Partial<Gem>) => stuffCrafts('gem', { level: 14, quality: 8, sockets: 4, corrupted: false, ...g }), why = (g: Partial<Gem>, id: string) => of(g).find((r) => r.recipe.id === id)!.blocked
  assert.equal(of({})[0]!.recipe.id, 'gem20'); assert.equal(why({}, 'gem20'), null); assert.match(why({ level: 20 }, 'gem20')!, /zaten level 20/)
  assert.match(why({}, 'gemtwice')!, /Corrupted/); assert.equal(why({ corrupted: true }, 'gemtwice'), null); assert.ok(why({ corrupted: true }, 'gemvaal') && why({ corrupted: true }, 'gemsockets') && why({ corrupted: true }, 'gemquality'))
  assert.ok(why({ sockets: 5 }, 'gemsockets') && why({ quality: 20 }, 'gemquality'))
  const list = of({ level: 20, sockets: 5 }); assert.deepEqual(list.map((r) => !!r.blocked), [...list].map((r) => !!r.blocked).sort((a, b) => Number(a) - Number(b)))
  assert.deepEqual(['Uncut Skill Gem (Level 19)', 'Starlit Ore', 'Soul Core of Tacati', 'Divine Orb'].map((n) => stuffOf(ds, [n], null)), ['uncut', 'ore', 'core', null])
  assert.equal(stuffOf(ds, ['x'], { level: null, quality: 0, sockets: 0, corrupted: false }), null, 'destek gem\'inde bunlar yapılamaz')
})
test("kapsam: gem, Soul Core ve cevher eşyaları da ya bir craft'ta ya da gerekçeli listede", () => {
  assert.deepEqual(unknownItems(ds, actions), [])
  for (const x of OUT_OF_SCOPE.filter((o) => /gems\.ts/.test(o.why))) assert.ok(Object.values(ds.currencies).some((c) => x.ids.test(c.id)), x.why)
})

const TABLET = (basic: boolean) => text('Item Class: Tablet', 'Rarity: Rare', 'Phoenix Design', 'Delirium Tablet', '--------', 'Item Level: 80', '--------', ...(basic ? [] : ['{ Implicit Modifier }']), `Adds a Mirror of Delirium to a Map${basic ? ' (implicit)' : ''}`, '10 uses remaining (implicit)', '--------',
  ...[['Prefix Modifier "Elevated"', '18(12-18)% increased Experience gain in Map'], ['Prefix Modifier "Brimming"', 'Map has 28(25-35)% increased number of Rare Monsters'], ['Suffix Modifier "of Shrines"', 'Map has 98(70-100)% increased chance to contain Shrines']].flatMap(([h, l]) => (basic ? [l!.replace(/\([\d-]+\)/, '')] : [`{ ${h} (Tier: 1) }`, l!])),
  '--------', 'Can be used in a personal Map Device to add modifiers to a Map.')
test('tablet: her modu ve kalan kullanım sayısı aranabilir, iki kopyalama biçiminde de', () => {
  for (const basic of [false, true]) {
    const rows = marketRows(ds, read(TABLET(basic))), mods = rows.filter((r) => r.kind === 'mod')
    assert.deepEqual(mods.map((r) => r.value), [18, 28, 98], basic ? 'sade' : 'ayrıntılı'); assert.ok(mods.every((r) => /^explicit\.stat_\d+$/.test(r.ids[0]!) && kindsOnSite(Number(r.ids[0]!.split('_')[1])).includes('explicit')))
    assert.deepEqual(rows.filter((r) => r.id === 'uses').map((r) => [r.value, r.ids[0]]), [[10, 'pseudo.pseudo_number_of_uses_remaining']])
  }
})
test("unique tablet: zar atan satırı aralığıyla, sabit satırı tek başına aranır; pahalılaştıran satırda sınır yukarıdan konur", () => {
  for (const basic of [false, true]) {
    const item = read(text('Item Class: Tablet', 'Rarity: Unique', 'Freedom of Faith', 'Ritual Tablet', '--------', 'Item Level: 80', '--------', ...(basic ? [] : ['{ Implicit Modifier }']), 'Adds Ritual Altars to a Map', `5 uses remaining${basic ? '' : ' (implicit)'}`, '--------',
      ...(basic ? ['Favours at Ritual Altars in Area costs 12% increased Tribute', 'Can Reroll Favours at Ritual Altars in your Maps twice as many times'] : ['{ Unique Modifier }', 'Favours at Ritual Altars in Area costs 12(10-15)% increased Tribute', '{ Unique Modifier }', 'Can Reroll Favours at Ritual Altars in your Maps twice as many times']), '--------', 'Can be used in a personal Map Device to add modifiers to a Map.'))
    const rows = marketRows(ds, item), mods = rows.filter((r) => r.kind === 'mod'); assert.deepEqual(mods.map((r) => [r.ids, r.value]), [[['explicit.stat_1228222525'], 12], [['explicit.stat_2500154144'], null]], basic ? 'sade' : 'ayrıntılı'); assert.equal(rows.find((r) => r.id === 'uses')?.value, 5)
    if (!basic) { assert.deepEqual(mods[0]!.span, [10, 15]); const e = presetEdits(rows, 'wide', 10, () => 1)[mods[0]!.id]!; assert.deepEqual([e.on, e.min, e.max], [true, '', '12']); assert.equal(presetEdits(rows, 'quick', 10, () => 1)[mods[0]!.id]!.max, '12') }
  }
})
test('flask ve charm: her mod aranabilir; charm\'ın ne zaman çalıştığı da', () => {
  const charm = marketRows(ds, read(text('Item Class: Charms', 'Rarity: Magic', 'Golden Charm of the Constant', '--------', 'Lasts 1 Second', 'Consumes 80 of 80 Charges on use', '--------', 'Item Level: 79', '--------', 'Used when you Kill a Rare or Unique Enemy (implicit)', '--------', '{ Suffix Modifier "of the Constant" (Tier: 6) }', '27(23-30)% increased Charges gained')))
  assert.deepEqual(charm.filter((r) => r.kind === 'mod').map((r) => [r.ids[0], r.value]), [['explicit.stat_3196823591', 27], ['implicit.stat_4010341289', null]])
  const flask = marketRows(ds, read(text('Item Class: Life Flasks', 'Rarity: Magic', 'Saturated Ultimate Life Flask of the Distiller', '--------', 'Recovers 2254 Life over 3 Seconds', '--------', 'Item Level: 84', '--------', '{ Prefix Modifier "Saturated" (Tier: 1) — Life }', '78(76-80)% increased Amount Recovered', '{ Suffix Modifier "of the Distiller" (Tier: 3) }', '25(26-24)% reduced Charges per use')))
  assert.deepEqual(flask.filter((r) => r.kind === 'mod').map((r) => [r.value, r.flip]), [[78, false], [25, true]])
})
test('waystone ve relic: modun kendisi aranır, sitede karşılığı olmayan ödül satırları aranmaz', () => {
  const way = marketRows(ds, read(text('Item Class: Waystones', 'Rarity: Rare', 'Hex Route', 'Waystone (Tier 15)', '--------', 'Waystone Tier: 15', 'Pack Size: +12% (augmented)', '--------', 'Item Level: 80', '--------', '{ Prefix Modifier "Infernal" (Tier: 1) }', 'Monsters deal 17(15-19)% of Damage as Extra Fire', '15% more Waystones found in Area', 'Monsters have 16% more Effectiveness')))
  assert.deepEqual(way.filter((r) => r.kind === 'mod').map((r) => [r.label, r.value]), [['Monsters deal 17% of Damage as Extra Fire', 17]]); assert.equal(way.find((r) => r.id === 'map_packsize')?.value, 12)
  const tier = presetEdits(way, 'wide', 10, () => 1).map_tier!; assert.deepEqual([way.find((r) => r.id === 'map_tier')?.value, tier.on, tier.min, tier.max], [15, true, '15', '15'], 'yalnızca aynı tier karşılaştırılır')
  const relic = marketRows(ds, read(text('Item Class: Relics', 'Rarity: Magic', 'Steadfast Urn Relic of Dampening', '--------', 'Item Level: 82', '--------', '{ Prefix Modifier "Steadfast" (Tier: 1) }', '5(5-8)% increased maximum Life', '{ Suffix Modifier "of Dampening" (Tier: 1) }', 'Monsters have 5(5-6)% chance to drop double Sacred Water')))
  assert.ok(relic.filter((r) => r.kind === 'mod').length === 2 && relic.filter((r) => r.kind === 'mod').every((r) => r.ids[0]!.startsWith('sanctum.')))
})
test('tier 16 waystone: oyun ödül satırlarını yazmasa da modlar doğru kademeyle okunur, iki yeni getiri aranır', () => {
  const mods = ['{ Prefix Modifier "Destructive" (Tier: 1) }', 'Monsters have 207(200-240)% increased Critical Hit Chance', 'Monsters have +21(21-25)% Critical Damage Bonus', '{ Prefix Modifier "Puncturing" (Tier: 1) }', 'Monsters have 15(15-20)% chance to inflict Bleeding on Hit', '{ Prefix Modifier "Tough" (Tier: 1) }', '20(20-25)% more Monster Life', '{ Suffix Modifier "of Overpowering" (Tier: 1) }', 'Monster have 118(100-119)% increased Elemental Ailment Application', '{ Suffix Modifier "of Obstruction" (Tier: 1) }', 'Monsters take 30(26-30)% reduced Extra Damage from Critical Hits', '{ Suffix Modifier "of Fatigue" (Tier: 1) }', 'Players have 25(25-20)% less Cooldown Recovery Rate']
  const it = read(text('Item Class: Waystones', 'Rarity: Rare', 'Hex Route', 'Waystone (Tier 16)', '--------', 'Waystone Tier: 16', 'Item Rarity: +36% (augmented)', 'Pack Size: +9% (augmented)', 'Monster Rarity: +25% (augmented)', 'Monster Effectiveness: +13% (augmented)', 'Waystone Drop Chance: +85% (augmented)', '--------', 'Item Level: 82', '--------', ...mods)), rows = marketRows(ds, it)
  assert.deepEqual(it.mods.map((m) => m.affix).join(''), 'pppsss'); assert.ok(it.mods.every((m) => m.def), 'hepsi tanınır')
  for (const m of it.mods) for (const l of m.lines) { const r = /(\d+)\((\d+)-(\d+)\)/.exec(l); if (r) assert.ok(m.def!.x.includes(`(${r[2]}-${r[3]})`) || m.def!.x.includes(`(${r[3]}-${r[2]})`), `${l}: ${m.def!.x}`) }
  assert.deepEqual(rows.filter((r) => r.id.startsWith('map_')).map((r) => [r.id, r.value]).sort(), [['map_bonus', 85], ['map_iir', 36], ['map_magic_monsters', 13], ['map_packsize', 9], ['map_rare_monsters', 25], ['map_tier', 16]])
  assert.deepEqual(rows.filter((r) => r.kind === 'mod').map((r) => r.value), [207, 21, 15, 20, 118, 30, 25]); assert.ok(rows.every((r) => r.path || r.ids.length))
})
test('jewel: Refined katalizörler ve Liquid Emotion yöntemleri çıkar; alamadığı craft türleri nedeniyle yazılır', () => {
  const jewel = read(S.JEWEL), states = recipeStates(ds, jewel, actions), used = states.flatMap((r) => r.recipe.steps.flatMap((s) => s.use))
  assert.ok(states.some((r) => /Liquid Emotion/.test(r.recipe.name)), states.map((r) => r.recipe.name).join(', ')); assert.ok(used.some((n) => /^Refined /.test(n)))
  for (const n of used) assert.ok(ds.currencies[n] || ds.augments.some((a) => a.n === n), `${n} veride yok`)
  assert.ok(notHere(jewel, actions).some((x) => x.group === 'Essence')); assert.ok(!notHere(read(S.RING_RARE), actions).some((x) => x.group === 'Essence')); assert.ok(notHere(read(S.RING_RARE), actions).some((x) => /Emotion/.test(x.group)))
})
test('"Unscalable Value" notu satırın parçası sayılmaz', () => {
  const it = read(S.RING_RARE.replace(/(\+\d+\([\d-]+\) to [^\r\n]+)/, '$1 — Unscalable Value')); assert.ok(it.mods.length); assert.ok(!JSON.stringify(it).includes('Unscalable'))
})
test('kendi itemin ana pencerenin sağında açılır; sığmazsa solda, hiç sığmazsa geniş olan yanda', () => {
  const area = { x: 0, y: 0, width: 1920, height: 1040 }, at = (x: number, w = 480) => beside({ x, y: 60, width: w, height: 800 }, area, 380, 600).x
  assert.deepEqual([at(100), at(1000), at(1400), at(300, 1300)], [588, 1488, 1012, 1540])
})
test("boss'tan düşenler penceresi ana pencerenin solunda açılır; sığmazsa sağda, hiç sığmazsa geniş olan yanda; sürüklendiği yerde kalır", () => {
  const area = { x: 0, y: 0, width: 1920, height: 1040 }, at = (x: number, w = 480, off?: { dx: number; dy: number }) => beside({ x, y: 60, width: w, height: 800 }, area, 300, 500, off, 'left').x
  assert.deepEqual([at(1400), at(700), at(100), at(0), at(280, 1400), at(200, 1500)], [1092, 392, 588, 488, 0, 1620]); assert.equal(at(700, 480, { dx: 500, dy: 0 }), 1200)
})
test("boss anahtarları: her anahtar ve düşen her item oyunun verisinde var, bir anahtar tek yere götürür", () => {
  const known = new Set([...Object.values(ds.priceIds), ...Object.values(ds.uniques ?? {}).flat()]), keys = BOSS_DROPS.flatMap((b) => b.keys)
  for (const b of BOSS_DROPS) { for (const n of [...b.keys, ...b.drops]) assert.ok(known.has(n), n); assert.equal(new Set(b.drops).size, b.drops.length, b.from); assert.ok(b.drops.every((d) => !b.keys.includes(d)), b.from) }
  assert.equal(new Set(keys).size, keys.length); assert.equal(dropsOf(['Origin Core'])?.from, 'The Arbiter of Divinity'); assert.equal(dropsOf(['Chaos Orb', 'Simulacrum'])?.from, 'Simulacrum'); assert.equal(dropsOf(['Chaos Orb']), undefined)
  // Yamayla yeni bir anahtar gelirse burada görülür: ya listesi yazılır ya da neden olmadığı bilinir
  const OLD = /^Breachlord's|^Vial of Fate$/ // anahtar olmayanlar. Reliquary anahtarlarının kasasında ne olduğunu yazan bir kaynak yok
  const without = [...new Set(Object.values(ds.priceIds))].filter((n) => /Signet$|(Crisis|Calamity) Fragment$|^Origin (Core|Spark|Cradle)$| Fate$|Triskelion|^Breach(stone|lord)|Invitation$|^Simulacrum$|^Idol of Estazunti$|^An Audience/.test(n) && !dropsOf([n]) && !OLD.test(n))
  assert.deepEqual(without.sort(), [])
})

test('flask ve charm: Rare olamaz; öneriler, yollar, Vaal ve anlatımlar buna uyar', () => {
  const make = (cls: string, base: string, mods: string, rarity = 'Magic') => { const r = parseItem(ds, `Item Class: ${cls}\nRarity: ${rarity}\n${base}\n--------\nItem Level: 84\n--------\n${mods}`); assert.ok(r.ok); return r.item }
  const flask = make('Life Flasks', 'Ultimate Life Flask', '{ Prefix Modifier "Saturated" (Tier: 1) }\n78(76-80)% increased Amount Recovered\n{ Suffix Modifier "of the Distiller" (Tier: 3) }\n25(26-24)% reduced Charges per use'), charm = make('Charms', 'Golden Charm', '{ Suffix Modifier "of the Constant" (Tier: 6) }\n27(23-30)% increased Charges gained')
  const actions = buildActions(ds)
  for (const item of [flask, charm]) {
    const used = new Set(reachAll(ds, item, actions).flatMap((r) => [...r.ways.values()].flat().map((w) => w.action.name)))
    assert.ok(used.size > 0); for (const n of used) assert.match(n, /Orb of (Transmutation|Augmentation)$/, `${item.base}: ${n}`)
    const ways = recipeStates(ds, item, actions).map((r) => r.recipe.id); for (const id of ['white', 'sanctify', 'exalt', 'fracture', 'whittle']) assert.ok(!ways.includes(id), id)
    for (const id of ['magic', 'reforge', 'vaal']) assert.ok(ways.includes(id), id); assert.equal(ways.includes('quality'), item === flask)
    assert.deepEqual(vaalOutcomes(ds, item), ['quality']); assert.deepEqual(METHODS.filter((m) => suits(m.id, item)).map((m) => m.id), ['orb']); assert.ok(evenOdds(ds, item))
  }
  const full = { ...flask, quality: { value: 20, type: null } }
  for (let i = 0; i < 40; i++) { const r = tryVaal(ds, full, 'quality', () => i / 40).item; assert.ok(r.quality!.value >= 10 && r.quality!.value <= 23 && r.corrupted); assert.deepEqual(r.mods, full.mods) }
})
test('üçten bir (Reforging Bench): Magic ve Rare ekipmanda var; beyaz, corrupted, unique ve tablette yok', () => {
  const act = buildActions(ds).find((a) => a.id === 'bench:reforge')!, of = (cls: string, base: string, rarity: string, end = '') => { const r = parseItem(ds, `Item Class: ${cls}\nRarity: ${rarity}\n${rarity === 'Rare' ? 'X Y\n' : ''}${base}\n--------\nItem Level: 80${end}`); assert.ok(r.ok, base); return act.run(r.item) }
  assert.equal(of('Jewels', 'Ruby', 'Rare').blocked, null); assert.equal(of('Body Armours', 'Vile Robe', 'Magic').blocked, null)
  assert.ok(of('Body Armours', 'Vile Robe', 'Normal').blocked); assert.ok(of('Body Armours', 'Vile Robe', 'Rare', '\n--------\nCorrupted').blocked); assert.ok(of('Tablet', 'Breach Tablet', 'Magic').irrelevant)
})
test('jewel yollarında Essence değil Liquid Emotion var', () => {
  const r = parseItem(ds, 'Item Class: Jewels\nRarity: Rare\nX Y\nRuby\n--------\nItem Level: 80'); assert.ok(r.ok)
  assert.deepEqual(METHODS.filter((m) => suits(m.id, r.item)).map((m) => m.id), ['orb', 'emotion', 'abyss', 'all'])
})
