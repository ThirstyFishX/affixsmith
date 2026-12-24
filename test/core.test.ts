import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { buildActions, type Action } from '../src/core/actions.ts'
import { affixes, families, rollMany, rollable, slots } from '../src/core/engine.ts'
import { checkTargets, nextSteps } from '../src/core/goal.ts'
import { withoutNote } from '../src/core/note.ts'
import { candidatesOf, parseItem, template } from '../src/core/parse.ts'
import { reachAll } from '../src/core/reach.ts'
import { effectOn, resolveSockets } from '../src/core/sockets.ts'
import { sourcesOf } from '../src/core/sources.ts'
import type { Dataset, Item } from '../src/core/types.ts'
import { worthOf } from '../src/core/value.ts'
import * as S from './samples.ts'

const ds: Dataset = JSON.parse(fs.readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8'))
const actions = buildActions(ds)
const act = (name: string): Action => { const a = actions.find((x) => x.name === name); assert.ok(a, `${name} yok`); return a }
const read = (t: string): Item => { const r = parseItem(ds, t); assert.ok(r.ok, JSON.stringify(r)); return r.item }
const near = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`)
const sum = (l: { p: number }[]) => l.reduce((s, r) => s + r.p, 0)

test('rare item: modlar, fractured bayrağı ve slotlar', () => {
  const it = read(S.RING_RARE)
  assert.equal(it.base, 'Gold Ring'); assert.equal(it.ilvl, 80)
  const m = affixes(it)
  assert.equal(m.length, 3)
  assert.ok(m.every((x) => x.def), 'her mod veriyle eşleşmeli')
  assert.deepEqual(m.map((x) => x.fractured), [false, true, false])
  assert.deepEqual([slots(it).p.open, slots(it).s.open], [2, 1])
})
test('satır metni, ad ve değerle doğru tier bulunur', () => {
  const life = affixes(read(S.RING_RARE))[0]!
  assert.match(life.def!.x, /\(\d+-\d+\) to maximum Life/)
  const [lo, hi] = /\((\d+)-(\d+)\)/.exec(life.def!.x)!.slice(1).map(Number)
  assert.ok(52 >= lo! && 52 <= hi!, life.def!.x)
})
test('başlıksız kopya: satırlar sayılara en iyi uyan modlara bölünür', () => {
  const plate = (...lines: string[]) => affixes(read(['Item Class: Body Armours', 'Rarity: Rare', 'Doom Shell', 'Fur Plate', '--------', 'Item Level: 82', '--------', ...lines].join('\r\n'))).map((m) => m.lines.length)
  // Zırh ve can veren tek mod bu kadar yüksek gelmez: iki ayrı mod
  assert.deepEqual([plate('110% increased Armour', '+180 to maximum Life'), plate('+180 to maximum Life', '110% increased Armour')], [[1, 1], [1, 1]])
  assert.deepEqual(plate('41% increased Armour', '+45 to maximum Life'), [2], 'ikisi de aynı modun aralığında'); assert.deepEqual(plate('41% increased Armour', '+45 to maximum Life (fractured)'), [1, 1], 'biri kilitli, biri değil')
  // Her modun kendi satırları, üç satırlı olanlar da, yine tek moddur
  const pools = new Map(Object.entries(ds.bases).filter(([, b]) => b.k === 'Body Armour').map(([n, b]) => [b.p, [n, b] as const]))
  for (const [n, b] of pools.values()) for (const d of candidatesOf(ds, b)) if (d.t && d.x.includes('\n')) assert.equal(affixes(read(['Item Class: Body Armours', 'Rarity: Rare', 'Doom Shell', n, '--------', 'Item Level: 82', '--------', ...d.x.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, '$1').split('\n')].join('\r\n'))).length, 1, d.id)
  const hidden = read(S.RING_BASIC + '\r\nUnrevealed Desecrated Suffix Modifier').mods.at(-1)!; assert.deepEqual([hidden.pending, hidden.affix, hidden.desecrated], [true, 's', true])
})
test('başlıksız (basit) kopya aynı modları bulur', () => {
  const a = affixes(read(S.RING_BASIC)).map((m) => m.def!.id), b = affixes(read(S.RING_OPEN)).map((m) => m.def!.id)
  assert.deepEqual(a, b)
})
test('magic item: taban adı ve iki satırlı hibrit mod', () => {
  const it = read(S.BOW_MAGIC)
  assert.equal(it.base, 'Heavy Bow')
  assert.equal(affixes(it)[0]!.def!.id, 'LocalIncreasedPhysicalDamagePercentAndAccuracyRating1')
})
test('karakterin kullanamadığı item: oyunun ismin yerine yazdığı not okunmaz, item aynı kalır', () => {
  const NOTE = 'You cannot use this item. Its stats will be ignored', all = Object.entries(S).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1].startsWith('Item Class: '))
  const noted = (text: string) => { const l = text.split(/\r?\n/); return [...l.slice(0, 2), NOTE, '--------', ...l.slice(2)].join('\r\n') }
  assert.ok(all.length > 10)
  for (const [name, text] of all) assert.deepEqual(parseItem(ds, noted(text)), parseItem(ds, text), name)
  // Craft yapılamayan şeylerde de ad not değil, eşyanın kendisi olmalı: arama o adla gider
  const gem = ['Rarity: Gem', 'Fireball', '--------', 'Spell, Fire', 'Level: 12', '--------', 'Item Level: 1'].join('\n'), odd = parseItem(ds, gem.replace('Gem\n', `Gem\n${NOTE}\n--------\n`))
  assert.deepEqual(odd, parseItem(ds, gem)); assert.ok(!odd.ok && odd.names?.includes('Fireball') && !JSON.stringify(odd).includes('cannot use'))
  // Notu olmayan metin olduğu gibi kalır, tire satırı olmayan ya da item olmayan da
  for (const text of [S.RING_RARE, 'Merhaba. Nasılsın\n--------\nx', 'You cannot use this item. Its stats will be ignored', '']) assert.equal(withoutNote(text), text)
})
test('alakasız metin ve başka dil ayırt edilir', () => {
  assert.deepEqual(parseItem(ds, 'merhaba'), { ok: false, why: 'not-item' })
  assert.equal((parseItem(ds, S.TURKISH) as { why: string }).why, 'language')
})
test('template: atılmış değer ile aralık aynı kalıba düşer', () => {
  assert.equal(template('+72(70-84) to maximum Life'), template('+(70-84) to maximum Life'))
  assert.equal(template('-20(-25--15)% to X'), template('(-25--15)% to X'))
})

test('rollable: toplam 1, item level / grup / slot kuralları', () => {
  const it = read(S.RING_RARE), r = rollable(ds, it)
  near(sum(r), 1)
  assert.ok(r.every((x) => x.mod.l <= 80))
  const taken = new Set(affixes(it).flatMap((m) => m.def!.g))
  assert.ok(r.every((x) => !x.mod.g.some((g) => taken.has(g))), 'itemdeki gruplar tekrar gelemez')
  assert.ok(rollable(ds, it, { only: 'p' }).every((x) => x.mod.t === 'p'))
})
test('Minimum Modifier Level: alt tierlar elenir, tür tamamen elenmez', () => {
  const it = read(S.RING_OPEN), all = rollable(ds, it), hi = rollable(ds, it, { minLevel: 50 })
  const fam = (l: typeof all) => new Set(l.map((r) => r.mod.g.join() + r.mod.t))
  assert.deepEqual([...fam(hi)].sort(), [...fam(all)].sort(), 'hiçbir mod türü kaybolmamalı')
  assert.ok(hi.length < all.length)
})
test('iki mod eklenince olasılıklar toplamı 2', () => near(sum(rollMany(ds, read(S.RING_OPEN), 2)), 2, 1e-6))
test('seviye kilidi tier olarak görünür', () => {
  const f = families(ds, read(S.RING_NORMAL)).find((x) => x.label === '+#% to Fire Resistance')!
  assert.equal(f.tiers[0]!.tier, 1); assert.ok(f.tiers[0]!.locked, 'ilvl 68 en üst fire res tierını (82) alamaz')
})

test('rarity kapıları', () => {
  const n = read(S.RING_NORMAL), r = read(S.RING_OPEN), m = read(S.BOW_MAGIC)
  assert.equal(act('Orb of Transmutation').run(n).blocked, null)
  assert.ok(act('Exalted Orb').run(n).blocked); assert.ok(act('Orb of Transmutation').run(r).blocked)
  assert.equal(act('Regal Orb').run(m).blocked, null)
  assert.match(act('Greater Regal Orb').run(m).blocked!, /35/, 'ilvl 30 iteme min 35 orb atılamaz')
})
test('Chaos: fractured mod silinmez, olasılıklar tutarlı', () => {
  const it = read(S.RING_RARE), o = act('Chaos Orb').run(it)
  assert.equal(o.removes.length, 2); near(sum(o.removes), 1); near(sum(o.adds), 1)
  assert.ok(o.removes.every((r) => !r.mod.fractured))
})
test('Omenler: yalnız prefix exalt, Whittling en düşük seviyeyi siler', () => {
  const it = read(S.RING_OPEN)
  assert.ok(act('Exalted Orb').run(it, new Set(['Omen of Sinistral Exaltation'])).adds.every((r) => r.mod.t === 'p'))
  const w = act('Chaos Orb').run(it, new Set(['Omen of Whittling']))
  assert.equal(w.removes.length, 1)
  assert.equal(w.removes[0]!.mod.def!.l, Math.min(...affixes(it).map((m) => m.def!.l)))
})
test('Fracturing Orb en az 4 uygun mod ister', () => assert.match(act('Fracturing Orb').run(read(S.RING_OPEN)).blocked!, /en az 4/))
test('corrupted item kilitlidir', () => {
  const it = read(`${S.RING_OPEN}\r\n--------\r\nCorrupted`)
  assert.ok(act('Vaal Orb').group === 'Vaal (Corrupted)' && act('Vaal Orb').run(it).blocked)
  for (const a of actions) if (a.group !== 'Vaal (Corrupted)' && a.name !== 'Mirror of Kalandra') assert.ok(a.run(it).blocked, a.name)
})
test('essence garanti modu tabana göre gelir', () => {
  const m = read(S.BOW_MAGIC), o = act('Lesser Essence of Battle').run(m)
  assert.ok(o.blocked === null ? o.sure.length > 0 : o.blocked.length > 0)
  assert.equal(act('Perfect Essence of the Mind').run(read(S.RING_OPEN)).sure[0]!.id, 'EssenceIncreasedManaPercent1')
})
test('rare jewel en fazla 2 prefix + 2 suffix alır', () => {
  const s = slots(read(S.JEWEL)); assert.deepEqual([s.p.max, s.s.max], [2, 2])
})
test('her eylem her örnekte çalışır ve geçerli olasılık üretir', () => {
  for (const t of [S.RING_RARE, S.RING_OPEN, S.RING_NORMAL, S.BOW_MAGIC, S.JEWEL]) for (const a of actions) for (const om of [[], ...a.omens.map((o) => [o])]) {
    const o = a.run(read(t), new Set(om))
    for (const r of o.adds) assert.ok(r.p > 0 && r.p <= 1 + 1e-9, `${a.name} ${om}: ${r.p}`)
    if (!o.blocked) assert.ok(o.effect, a.name)
  }
})

test('hedef: çakışma, item level ve öneri', () => {
  const it = read(S.RING_OPEN)
  const res = families(ds, it).filter((f) => /to (Chaos|Lightning) Resistance/.test(f.label) && !/ and /.test(f.label)).map((f) => f.tiers.at(-1)!.mod)
  assert.equal(res.length, 2)
  const c = checkTargets(it, res)
  assert.deepEqual(c.problems, []); assert.ok(c.statuses.every((s) => s.state === 'missing'))
  assert.ok(nextSteps(it, res, actions).length > 3)
  const top = nextSteps(read(S.RING_MAGIC), res, actions)[0]!
  assert.equal(top.hit, 1); assert.equal(top.action.group, 'Essence', 'garanti yol en üstte olmalı')
  assert.equal(checkTargets(read(S.RING_NORMAL), [families(ds, it).find((f) => f.label === '+#% to Fire Resistance')!.tiers[0]!.mod]).statuses[0]!.state, 'impossible')
})
test('tüm tabanların havuzu var', () => {
  for (const [n, b] of Object.entries(ds.bases)) assert.ok(ds.pools[b.p]!.normal.length > 0, n)
})
test('açığa çıkmamış desecrated mod slot tutar ve ikinci desecration engellenir', () => {
  const it = read(S.RING_UNREVEALED)
  assert.equal(slots(it).s.open, 0)
  assert.match(act('Preserved Collarbone').run(it).blocked!, /desecrated/)
})
test('düşük item levelda desecration özel modlarının neden boş olduğu söylenir', () => {
  const o = act('Gnawed Collarbone').run(read(S.RING_OPEN.replace('Item Level: 80', 'Item Level: 60')))
  assert.equal(o.blocked, null); assert.equal(o.options.length, 0)
  assert.ok(o.notes.some((n) => /item level 65/.test(n.text)))
})
test('unique: mod eklenemez, Divine ve Vaal kullanılabilir', () => {
  const it = read(S.UNIQUE)
  assert.equal(affixes(it).length, 0)
  assert.ok(reachAll(ds, it, actions).every((r) => r.state === 'never' && r.why === 'Unique iteme mod eklenemez'))
  const usable = actions.map((a) => ({ n: a.name, o: a.run(it) })).filter((x) => !x.o.blocked)
  for (const { n, o } of usable) assert.ok(!o.adds.length && !o.sure.length && !o.removes.length, n)
  for (const n of ['Divine Orb', 'Vaal Orb', 'Flesh Catalyst', 'Vaal Cultivation Orb']) assert.ok(usable.some((x) => x.n === n), n)
})
test('gerçek oyun metni: dört modun hepsi bulunur ve tier numaraları oyununkiyle aynıdır', () => {
  const it = read(S.WAND_REAL), fam = families(ds, it)
  assert.deepEqual([it.base, it.ilvl, slots(it).p.open, slots(it).s.open], ['Attuned Wand', 81, 1, 1])
  assert.deepEqual(affixes(it).map((m) => [m.tier, fam.flatMap((f) => f.tiers).find((t) => t.mod === m.def)?.tier]), [[5, 5], [2, 2], [1, 1], [4, 4]])
})
test('gerçek oyun metni: soket, rün ve itemin verdiği yetenek okunur', () => {
  const it = read(S.WAND_REAL)
  assert.deepEqual([it.sockets, it.runes, it.extras, it.props], [1, ['50% increased Spell Damage'], ['Grants Skill: Level 18 Mana Drain'], ['Requires: Level 48']])
  assert.deepEqual(resolveSockets(ds, it).options.map((o) => o.map((a) => a.n)), [['Greater Iron Rune']])
})
test('rünler: toplam etkiden çözülür, belirsizlikte tüm olasılıklar döner, açıklanamayan boş kalır', () => {
  const it = (n: number, ...runes: string[]): Item => ({ ...read(S.WAND_REAL), sockets: n, runes })
  const names = (i: Item) => resolveSockets(ds, i).options.map((o) => o.map((a) => a.n).sort().join('+'))
  assert.deepEqual(names(it(2, '50% increased Spell Damage')), ['Greater Iron Rune', 'Lesser Iron Rune+Lesser Iron Rune'])
  assert.deepEqual(names(it(2, '60% increased Spell Damage', '+15 to Strength')), ['Perfect Iron Rune+Perfect Robust Rune'])
  assert.deepEqual(names(it(2, '47% increased Spell Damage')), [])
  assert.deepEqual(names(it(2)), [])
})
test('rünler craft kurallarını değiştirir: ek slot, ek mod havuzu, ek Crafted mod', () => {
  const wand = read(S.WAND_REAL), plus = (l: string): Item => ({ ...wand, runes: [l] })
  assert.equal(slots(plus('+1 Suffix Modifier allowed')).s.max, 4)
  const before = rollable(ds, wand), after = rollable(ds, plus('Can roll Destruction modifiers'))
  const fresh = after.filter((r) => !before.some((b) => b.mod === r.mod))
  assert.ok(fresh.length > 0 && fresh.every((r) => r.mod.id.startsWith('DestructionInfluence')))
  near(sum(after), 1)
  const helm = ds.augments.find((a) => a.n === "Vorana's Carnage")!
  assert.ok(effectOn(helm, 'Helmet') && !effectOn(helm, 'Wand'))
})
test('catalyst: yalnızca uyan türdeki modları güçlendirir, doğru item türünde görünür', () => {
  const ring = read(S.RING_OPEN), o = act('Flesh Catalyst').run(ring)
  assert.deepEqual(o.changes.map((c) => c.mod.name), ['Stalwart'])
  assert.ok(act('Refined Flesh Catalyst').run(ring).irrelevant && !act('Refined Flesh Catalyst').run(read(S.JEWEL)).irrelevant)
  const full: Item = { ...ring, quality: { value: 20, type: 'Life Modifiers' } }
  assert.match(act('Flesh Catalyst').run(full).blocked!, /en yüksek/)
  assert.match(act("Xoph's Catalyst").run(full).notes[0]!.text, /yerine geçer/)
})
test('kalite satırı iki biçimde de okunur', () => {
  assert.deepEqual(read(S.RING_OPEN.replace('Requires: Level 60', 'Quality (Life Modifiers): +12% (augmented)\r\nRequires: Level 60')).quality, { value: 12, type: 'Life Modifiers' })
  assert.deepEqual(read(S.BOW_MAGIC.replace('Requires:', 'Quality: +20% (augmented)\r\nRequires:')).quality, { value: 20, type: null })
})
test('Upgrading Forgemark: item level 35 sınırı ve bir üst tier', () => {
  const o = act('Sanguar Resin').run(read(S.BOW_MAGIC))
  assert.equal(o.blocked, null); assert.ok(o.changes.length > 0 && o.changes.every((c) => /^T\d+: /.test(c.to)))
  assert.match(act('Sanguar Oil').run(read(S.RING_OPEN)).blocked!, /35/)
})
test('Orb of Sacrifice: corruption enchantment yükseltilmiş haline bağlanır', () => {
  const it = read(`${S.RING_OPEN}\r\n--------\r\n{ Corruption Enhancement — Mana }\r\n+22(20-25) to maximum Mana\r\n--------\r\nCorrupted`)
  const o = act("Kamasa's Orb of Sacrifice").run(it)
  assert.equal(o.blocked, null); assert.match(o.gives[0]!, /→ \+\(80-100\) to maximum Mana/)
  assert.match(act("Kopec's Orb of Sacrifice").run(it).blocked!, /zırh/)
  assert.match(act("Kamasa's Orb of Sacrifice").run(read(S.RING_OPEN)).blocked!, /corrupted/)
})
test('kapsam: oyundaki her item craft eşyası bir eyleme ya da omen\'e bağlı', () => {
  const covered = new Set([...actions.map((a) => a.name), ...actions.flatMap((a) => a.omens)])
  // 2026-12-14'te ligde işlem gören ve ekipmana uygulanan her şey (gem, harita ve parçalar hariç)
  for (const n of ["Artificer's Orb", "Architect's Orb", "Hinekora's Lock", 'Mirror of Kalandra', 'Orb of Extraction', 'Vaal Siphoner', 'Vaal Cultivation Orb', 'Altered Collarbone', 'Sanguar Resin', 'Sanguar Thread', 'Sanguar Oil',
    ...Object.keys(ds.currencies).filter((n) => /(Catalyst|Infuser|Orb of Sacrifice|Essence .*|^Essence.*|Alloy|Flux|Jawbone|Rib|Collarbone|Cranium)$/.test(n) && !/^(Thaumaturgic|Ancient Infuser)/.test(n)), ...ds.augments.map((a) => a.n)])
    assert.ok(covered.has(n), n)
})
test('mod kaynakları: wand için poe2db\'deki her bölüm ayrı listelenir', () => {
  const src = (t: string) => Object.fromEntries(sourcesOf(ds, read(t)).map((s) => [s.id, s]))
  const w = src(S.WAND_REAL)
  // poe2db Wands sayfası: normal 152, desecrated 15, corrupted 14, bloodmark 3, destruction 9 (2'si bu tabana gelmez)
  assert.deepEqual([w.normal!.mods.length, w.abyss!.mods.length, w.vaal!.mods.length, w.bloodmark!.mods.length, w.rune!.mods.length], [152, 15, 14, 3, 7])
  assert.ok(w.essence!.mods.length > 10 && w.alloy!.mods.length > 0 && w.vaal!.up.size === 14)
  assert.ok([...w.essence!.via.values()].flat().every((n) => /Essence/.test(n)))
  assert.ok(src(S.JEWEL).emotion && src(S.RING_OPEN).breach && src(S.RING_OPEN).genesis)
  for (const s of Object.values(w)) if (!s.enchant) assert.ok(families(ds, read(S.WAND_REAL), s.mods).every((f) => f.affix), s.id)
})
test('hedef: Abyss modu seçilince kemik ve lord omeni önerilir, ikincisi reddedilir', () => {
  const it = read(S.WAND_REAL), abyss = sourcesOf(ds, it).find((s) => s.id === 'abyss')!.mods
  const steps = nextSteps(it, [abyss.find((m) => m.n.includes('Kurgal') && /increased Chaos Damage/.test(m.x))!], actions)
  assert.ok(steps.some((s) => s.action.name === 'Preserved Jawbone' && s.maybe > 0 && s.hit === 0))
  assert.equal(steps[0]!.omen, 'Omen of the Blackblooded') // seçenekleri en çok daraltan yol önce
  assert.match(checkTargets(it, [abyss.find((m) => m.t === 's')!, abyss.find((m) => m.t === 'p')!], ds).problems.join(), /yalnızca 1/)
})
const item = (cls: string, rarity: string, head: string[], ...rest: string[]) => read([`Item Class: ${cls}`, `Rarity: ${rarity}`, ...head, '--------', 'Item Level: 80', '--------', ...rest].join('\r\n'))
const usable = (it: Item) => actions.filter((a) => !a.run(it).blocked).map((a) => a.name)
test('waystone, tablet ve relic: modları okunur, yalnızca onlara uyan yöntemler çıkar', () => {
  const way = item('Waystones', 'Rare', ['Hex Route', 'Waystone (Tier 15)'], '{ Prefix Modifier "Infernal" (Tier: 1) }', 'Monsters deal 17(15-19)% of Damage as Extra Fire', '15% more Waystones found in Area', 'Monsters have 16% more Effectiveness')
  assert.equal(affixes(way)[0]!.def?.id, 'MapMonsterDamageAsFire3')
  assert.ok(usable(way).includes('Preserved Vertebrae') && usable(way).includes('Exalted Orb') && !usable(way).some((n) => /Catalyst|Essence|Rune|Whetstone|Jawbone|Forgemark|Crimson/.test(n)))
  assert.ok(sourcesOf(ds, way).some((s) => s.id === 'abyss'))
  const tab = item('Tablet', 'Magic', ["Collector's Breach Tablet"], '{ Prefix Modifier "Collector\'s" (Tier: 1) }', '10(8-12)% increased Rarity of Items found in Map')
  assert.ok(affixes(tab)[0]!.def && usable(tab).includes('Ancient Infuser') && !usable(tab).includes('Vaal Orb'))
  const relic = item('Relics', 'Magic', ['Steadfast Urn Relic'], '{ Prefix Modifier "Steadfast" (Tier: 3) }', '7(5-8)% increased maximum Life')
  assert.ok(affixes(relic)[0]!.def && usable(relic).includes('Orb of Augmentation') && !usable(way).includes('Ancient Infuser'))
})
test('anoint, Verisium Anvil ve Reforging Bench tarifleri doğru iteme bağlı', () => {
  const jade = item('Amulets', 'Normal', ['Jade Amulet'])
  assert.ok(usable(jade).includes('Anoint (Instilling)') && usable(jade).includes('Pearlescent Amulet'))
  assert.equal(sourcesOf(ds, jade).find((s) => s.id === 'anoint')?.count, ds.notables.length)
  assert.ok(ds.notables.length > 900 && ds.notables.every((n) => n.e.length === 3 && n.x.length > 0 && n.e.every((e) => ds.currencies[e])))
  assert.match(act('Runeforged Rusted Cuirass').run(item('Body Armours', 'Normal', ['Rusted Cuirass'])).effect, /20x Verisium/)
  assert.ok(!usable(read(S.WAND_REAL)).includes('Anoint (Instilling)'))
})
test('poe2db Modifiers sayfasındaki her item sayfası veride var', () => {
  const pages = new Set(Object.values(ds.bases).map((b) => b.page))
  const attrs = ['str', 'dex', 'int', 'str_dex', 'str_int', 'dex_int']
  // https://poe2db.tw/us/Modifiers "Modifiers Calc" listesi (2026-12-14)
  const listed = ['Claws', 'Daggers', 'Wands', 'One_Hand_Swords', 'One_Hand_Axes', 'One_Hand_Maces', 'Sceptres', 'Spears', 'Flails', 'Bows', 'Staves', 'Two_Hand_Swords', 'Two_Hand_Axes', 'Two_Hand_Maces', 'Quarterstaves', 'Crossbows', 'Traps', 'Talismans', 'Amulets', 'Rings', 'Belts',
    ...['Gloves', 'Boots', 'Helmets', 'Body_Armours'].flatMap((p) => attrs.map((a) => `${p}_${a}`)), 'Body_Armours_str_dex_int', 'Quivers', 'Tower_Shields', 'Targes', 'Bucklers', 'Crest_Shields', 'Foci',
    ...['Ruby', 'Emerald', 'Sapphire', 'Diamond'].flatMap((j) => [j, `Time-Lost_${j}`]), 'Life_Flasks', 'Mana_Flasks', 'Charms',
    ...['Urn', 'Amphora', 'Vase', 'Seal', 'Coffer', 'Tapestry', 'Incense'].map((r) => `${r}_Relic`), ...['Breach', 'Expedition', 'Delirium', 'Ritual', 'Irradiated', 'Overseer', 'Abyss', 'Temple'].map((t) => `${t}_Tablet`), 'Waystones_low_tier', 'Waystones_mid_tier', 'Waystones_top_tier']
  assert.equal(listed.length, 81)
  assert.deepEqual(listed.filter((p) => !pages.has(p)), [])
})
test('Abyss: Mark of the Abyssal Lord varsa kemik her zaman onu siler', () => {
  const it = item('Crest Shields', 'Rare', ['Dire Bastion', Object.entries(ds.bases).find(([, b]) => b.page === 'Crest_Shields')![0]], '{ Prefix Modifier "Abyssal" }', 'Bears the Mark of the Abyssal Lord', '{ Suffix Modifier "of the Salamander" (Tier: 6) }', '+14(11-15)% to Fire Resistance')
  assert.equal(affixes(it)[0]!.def?.id, 'EssenceAbyssPrefix')
  const o = act('Preserved Rib').run(it)
  assert.equal(o.blocked, null); assert.match(o.effect, /Mark of the Abyssal Lord silinir/)
  assert.deepEqual(o.removes.map((r) => [r.mod.def?.id, r.p]), [['EssenceAbyssPrefix', 1]])
  assert.ok(act('Essence of the Abyss').run(item('Crest Shields', 'Rare', ['Dire Bastion', it.base], '{ Suffix Modifier "of the Salamander" (Tier: 6) }', '+14(11-15)% to Fire Resistance')).sure.length)
})
test('kalite sınırı itemin kendi satırlarından gelir', () => {
  const ring = (q: number, ...lines: string[]) => read(['Item Class: Rings', 'Rarity: Rare', 'Dread Loop', 'Breach Ring', '--------', `Quality (Life Modifiers): +${q}% (augmented)`, '--------', 'Item Level: 80', '--------', '{ Implicit Modifier }', ...lines, '--------', '{ Prefix Modifier "Virile" (Tier: 5) }', '+95(85-99) to maximum Life'].join('\r\n'))
  assert.equal(act('Flesh Catalyst').run(ring(20, '+20% to Maximum Quality')).blocked, null)
  assert.match(act('Flesh Catalyst').run(ring(40, '+20% to Maximum Quality')).blocked!, /en yüksek/)
  assert.match(act('Flesh Catalyst').run(ring(20, '+10 to Strength')).blocked!, /en yüksek/)
})
test('hedef: iteme hiçbir yolla gelmeyen mod "mümkün" sayılmaz, rünle açılan mod rünü söyler', () => {
  const ring = read(S.RING_OPEN), src = sourcesOf(ds, ring), own = new Set(src.filter((s) => s.id !== 'genesis').flatMap((s) => s.mods.map((m) => m.g.join())))
  const gen = src.find((s) => s.id === 'genesis')!.mods.find((m) => m.l <= ring.ilvl && !own.has(m.g.join()))!
  const g = checkTargets(ring, [gen], ds).statuses[0]!
  assert.equal(g.state, 'impossible'); assert.match(g.why!, /Genesis/)
  const wand = read(S.WAND_REAL), taken = new Set(affixes(wand).flatMap((m) => m.def?.g ?? []))
  const ru = sourcesOf(ds, wand).find((s) => s.id === 'rune')!.mods.find((m) => m.l <= wand.ilvl && !m.g.some((x) => taken.has(x)))!
  const r = checkTargets(wand, [ru], ds).statuses[0]!
  assert.equal(r.state, 'missing'); assert.match(r.why!, /önce rune gerekli: \w/)
  assert.equal(checkTargets(ring, [ru], ds).statuses[0]!.state, 'impossible')
})
test('değeri değişmiş sabit mod, "+4(3) to Level", kendi kademesiyle tanınır', () => {
  let n = 0
  for (const [base, cls] of [['Gold Amulet', 'Amulets'], ['Attuned Wand', 'Wands'], ['Gothic Quarterstaff', 'Quarterstaves'], ['Emerald', 'Jewels']] as const) for (const m of candidatesOf(ds, ds.bases[base] ?? Object.values(ds.bases).find((b) => b.c === cls)!)) {
    if (!m.t || /\(\d/.test(m.x) || !/\d/.test(m.x)) continue
    const lines = m.x.replace(/\d+(?:\.\d+)?/g, (v) => `${Math.round(Number(v) * 1.22) + 1}(${v})`), name = ds.bases[base] ? base : Object.entries(ds.bases).find(([, b]) => b.c === cls)![0]
    const p = parseItem(ds, `Item Class: ${cls}\nRarity: Rare\nDoom Thing\n${name}\n--------\nItem Level: 82\n--------\n{ ${m.t === 'p' ? 'Prefix' : 'Suffix'} Modifier }\n${lines}\n--------\nSanctified`); assert.ok(p.ok, name)
    const got = p.item.mods[0]!.def; assert.equal(got?.x, m.x, `${name}: ${lines}`); n++
  }
  assert.ok(n > 20, `${n} mod`)
})
test('Time-Lost jewel: yarıçap modları tanınır, pazar numarası normal jewel modununkinden farklıdır', () => {
  const it = read(S.TIME_LOST), ids = affixes(it).map((m) => m.def?.id)
  assert.deepEqual(ids, ['JewelRadiusArmour', 'JewelRadiusAreaofEffect', 'AbyssModRadiusJewelPrefixPercentMaximumLife'])
  // Üç numara da Path of Building'in verisinden
  const h = (id: string) => ds.mods.find((m) => m.id === id)!.h
  assert.deepEqual([h('JewelRadiusAccuracy'), h('JewelRadiusAilmentChance'), h('AbyssModRadiusJewelPrefixPercentMaximumLife')], [[533892981], [412709880], [160888068]])
  assert.notDeepEqual(h('JewelRadiusArmour'), h('JewelArmour'))
  assert.equal(worthOf('Jewel', ds.mods.find((m) => m.id === 'JewelRadiusAreaofEffect')!).stars, worthOf('Jewel', ds.mods.find((m) => m.id === 'JewelAreaofEffect')!).stars)
})
