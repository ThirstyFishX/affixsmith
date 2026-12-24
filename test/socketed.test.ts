import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { rateItem } from '../src/core/advice.ts'
import { buildQuery, marketRows, presetEdits, runeLines, type Row } from '../src/core/market.ts'
import { originOf } from '../src/core/origin.ts'
import { parseItem, template } from '../src/core/parse.ts'
import { ranking } from '../src/core/sift.ts'
import { resolveSockets } from '../src/core/sockets.ts'
import type { Dataset, Item } from '../src/core/types.ts'
import { LESS } from '../src/data/trade-hash.ts'
import { lineStats } from '../src/data/trade-lines.ts'

/** Takılan her şey (Rune, Soul Core, Idol, Abyssal Eye, Congealed Mist) ve kolyelerin bütün anoint'leri: adı, resmi, değeri ve aramadaki satırı. Metinler oyunun yazdığı gibi kurulur. */
const ds: Dataset = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8'))
const CLASS: Record<string, string> = { 'Body Armour': 'Body Armours', Helmet: 'Helmets', TowerShield: 'Shields', Targe: 'Shields', CrestShield: 'Shields', Buckler: 'Bucklers', Focus: 'Foci', Claw: 'Claws', Dagger: 'Daggers', 'One Hand Sword': 'One Hand Swords', 'One Hand Axe': 'One Hand Axes', 'One Hand Mace': 'One Hand Maces', Spear: 'Spears', Flail: 'Flails', Bow: 'Bows', Crossbow: 'Crossbows', 'Two Hand Sword': 'Two Hand Swords', 'Two Hand Axe': 'Two Hand Axes', 'Two Hand Mace': 'Two Hand Maces', Warstaff: 'Quarterstaves', Talisman: 'Talismans', TrapTool: 'Traps', Wand: 'Wands', Staff: 'Staves', Sceptre: 'Sceptres' }
const base: Record<string, string> = {}
for (const [n, b] of Object.entries(ds.bases)) if (!/^Rune(?:forged|mastered)/.test(n)) base[b.k] ??= n
const read = (text: string): Item => { const p = parseItem(ds, text.replace(/\n/g, '\r\n')); assert.ok(p.ok, `${p.ok ? '' : p.why}\n${text}`); return p.item }
const worn = (k: string, lines: string[], mods = '', rarity = 'Rare'): Item => read(`Item Class: ${CLASS[k] ?? k}\nRarity: ${rarity}\nTest Item\n${base[k]}\n--------\nSockets: S \n--------\nItem Level: 80\n--------\n${lines.map((l) => `${l} (rune)`).join('\n')}${mods ? `\n--------\n${mods}` : ''}`)
const found = (i: Item): string[] => resolveSockets(ds, i).options.map((l) => l.map((a) => a.n).join('+'))
/** Bir türde ne yazdığı. */
const says = (a: Dataset['augments'][number], k: string): string[] => a.fx.filter((f) => f.k.includes(k)).flatMap((f) => f.x)

test('takılan her taş, takılabildiği her item türünde: metinden tanınır, her satırının tek ve doğru bir resmi olur, değeri aramaya aynen geçer', () => {
  let tried = 0; const twins = new Set<string>(), unsearchable = new Set<string>()
  for (const a of ds.augments) for (const k of new Set(a.fx.flatMap((f) => f.k))) {
    const x = says(a, k); if (!x.length) continue
    assert.ok(base[k], `bilinmeyen tür ${k}`); tried++
    const item = worn(k, x), o = found(item), why = `${a.n} / ${k}: ${x.join(' | ')} → ${o}`
    assert.equal(item.runes.length, x.length, why); assert.ok(o.includes(a.n), why); if (o.length > 1) twins.add([...o].sort().join(' = '))
    for (const l of item.runes) { const from = originOf(ds, { base: item.base, corrupted: false, runes: [a.n] }, { kind: 'rune', text: l }); assert.deepEqual([from?.names, !!from?.art[0]], [[a.n], true], `${why}: ${l}`) }
    const rows = marketRows(ds, item).filter((r) => r.mark === 'rune')
    for (const { line, stats } of runeLines(ds, item)) if (!stats.length) unsearchable.add(line); else assert.ok(rows.some((r) => r.label === line && r.ids.length), `${why}: ${line} aramada yok`)
    for (const r of rows) { const n = r.label.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? []; if (r.value !== null && n.length === 1) assert.equal(Math.abs(r.value), n[0], `${why}: ${r.label}`) }
  }
  assert.ok(ds.augments.length >= 318 && tried > 2900, `${ds.augments.length} taş, ${tried} deneme`)
  assert.ok(twins.size <= 2, [...twins].join('\n')) // aynı metni yazan iki taş: ipucu ikisini de söyler
  assert.ok(unsearchable.size <= UNSEARCHABLE, [...unsearchable].join('\n')) // sitede karşılığı olmayan satırlar
})
/** Sitenin rune filtresi olmayan satırlar, sitenin 1.0.1'den sonraki listesiyle karşılaştırıldı. */
const UNSEARCHABLE = 5

/** Sitede filtresi hiç olmayan Bonded satırları. */
const BARE = ['Bonded: Minions Leeching Life from their Hits also causes you to Leech 25% of that much Life', 'Bonded: 12% increased Skill Speed while on Low Mana', 'Bonded: Adds 1 to 16 Lightning damage to Attacks', 'Bonded: Adds 5 to 8 Cold damage to Attacks', 'Bonded: Cannot be Light Stunned while Channeling', 'Bonded: 100% increased Block chance against Projectiles']
test('Bonded satırları: sitede filtresi olan hepsi aranır, sitenin ters sözle yazdıkları da', () => {
  const bare = new Set<string>(); let n = 0
  for (const a of ds.augments) for (const f of a.fx) for (let i = 0; i < f.b.length;) {
    // İkiye bölünmüş cümle: ikinci satırın başında "Bonded" yazmaz
    const wide = [3, 2].find((k) => i + k <= f.b.length && (lineStats(template(`Bonded: ${f.b.slice(i, i + k).join(' ')}`), 'rune').length || BARE.includes(`Bonded: ${f.b.slice(i, i + k).join(' ')}`))) ?? 1, line = `Bonded: ${f.b.slice(i, i + wide).join(' ')}`; i += wide; n++
    if (!lineStats(template(line), 'rune').length) bare.add(line)
  }
  assert.ok(n > 400, String(n)); assert.deepEqual([...bare].sort(), [...BARE].sort())
  const row = (k: string, l: string) => { const r = marketRows(ds, worn(k, [l])).find((x) => x.mark === 'rune'); return r && [r.ids.join(), r.value, r.flip] }
  assert.deepEqual(row('Gloves', 'Bonded: 25% reduced Magnitude of Bleeding on You'), ['rune.stat_3144895835', 25, true]); assert.deepEqual(row('Body Armour', 'Bonded: 5% increased Spirit Reservation Efficiency of Skills'), ['rune.stat_3435915371', 5, false])
  assert.deepEqual(row('Buckler', 'Bonded: 20% of damage Blocked is Recouped as Mana'), ['rune.stat_3475931631', null, false], 'sitenin sözünde sayı yok')
})
/** Oyunun kendisi "reduced" yazarken artı sayan üç filtre, ve eksi değere de aynı sözü yazan ikisi: bu ikisi hiçbir itemde yok. */
const REDUCES = new Set([3855016469, 1443060084, 1745952865]), SAME = new Set([2017682521, 664606484])
test('site satırları: aynı filtrenin "increased" ve "reduced" hali ters işaretlidir, adı "reduced" olanda "reduced" artıdır', () => {
  const rows = [...fs.readFileSync('src/data/trade-lines.ts', 'utf8').matchAll(/^(\w+)([+-])(\d+) (.+)$/gm)].map((m) => ({ hash: parseInt(m[1]!, 36), plus: m[2] === '+', text: m[4]! })), by = new Map<string, typeof rows>(); let pairs = 0, named = 0
  for (const r of rows) { const key = `${r.hash} ${r.text.replace(/\b(?:increased|reduced)\b/, '~')}`; by.set(key, [...by.get(key) ?? [], r]) }
  for (const g of by.values()) { const up = g.filter((r) => /\bincreased\b/.test(r.text)), down = g.filter((r) => /\breduced\b/.test(r.text)); if (up.length === 1 && down.length === 1 && !SAME.has(up[0]!.hash)) { pairs++; assert.notEqual(up[0]!.plus, down[0]!.plus, down[0]!.text); assert.equal(down[0]!.plus, LESS.has(down[0]!.hash) || REDUCES.has(down[0]!.hash), down[0]!.text) } }
  for (const m of ds.mods) for (const [i, l] of m.x.split('\n').entries()) { const h = m.h?.[i]; if (h && LESS.has(Math.abs(h)) && /\b(?:reduced|less)\b/.test(l)) { named++; assert.ok(h > 0, `${m.id}: ${l}`) } }
  assert.ok(pairs > 100 && named > 10, `${pairs} çift, ${named} mod`)
})

test('1.0.1 ile gelenler: sitede filtresi olan satır aranır, olmayan hiç sorulmaz', () => {
  const ids = (i: Item) => marketRows(ds, i).flatMap((r) => r.any ?? r.ids).filter((x) => /^(?:explicit|fractured|desecrated|rune)\./.test(x))
  const bat = (k: string) => { const f = ds.augments.find((a) => a.n === 'Bat Idol')!.fx.find((x) => x.k.includes(k))!; return [...f.x, ...f.b!.map((l, i) => (i ? l : `Bonded: ${l}`))] }
  assert.deepEqual(ids(worn('Boots', bat('Boots'))), ['rune.stat_1931730620', 'rune.stat_839196018']); assert.deepEqual(ids(worn('Sceptre', bat('Sceptre'))), [])
  const blood = (k: string, x: string) => worn(k, [], `{ Suffix Modifier "of the Sanguar" (Tier: 1) }\n${x}\n{ Prefix Modifier "Heavy" (Tier: 8) }\n45(40-49)% increased Physical Damage`)
  for (const i of [blood('Staff', 'Empowered Spells inflict Corrupted Blood on\nHit equal to 25(20-30)% of Damage Dealt'), blood('Bow', 'Critical Hits with this weapon inflicts Corrupted Blood on\nHit equal to 24(21-27)% of Damage Dealt')]) {
    assert.ok(i.mods.some((m) => m.name === 'of the Sanguar' && m.def), 'mod tanınır'); assert.ok(!/3731939127|1027907703/.test(JSON.stringify(ids(i))), 'site bilmediği filtre yüzünden bütün aramayı geri çevirir')
  }
  for (const [x, id] of [['25(20-30)% increased Effect of Puppet Master', '2692607668'], ['Allies in your Presence Regenerate 3 Rage per second if you have gained Rage Recently', '678416802']] as const) assert.deepEqual(ids(worn('Sceptre', [], `{ Suffix Modifier "of Blood" (Tier: 1) }\n${x}`)), [`explicit.stat_${id}`, `fractured.stat_${id}`])
})

test('aynı rune birden çok sokette: toplam başka bir karışıma da uysa önce o gösterilir', () => {
  let n = 0
  for (const a of ds.augments) for (const k of a.lim ? [] : new Set(a.fx.flatMap((f) => f.k))) for (const times of [2, 3]) {
    const x = says(a, k); if (!x.length || !x.every((l) => /\d/.test(l) && !/\b(?:for|per|every|within|last) \d/.test(l))) continue
    const item = worn(k, x.map((l) => l.replace(/\d+(?:\.\d+)?/g, (m) => String(Math.round(Number(m) * times * 100) / 100)))); item.sockets = times; n++
    const [first] = resolveSockets(ds, item).options, why = `${times} x ${a.n} / ${k}: ${first?.map((o) => o.n).join(' + ')}`
    assert.ok(first, why); if (first.length === times) assert.equal(new Set(first).size, 1, why)
  }
  assert.ok(n > 2000, String(n))
})

test('takılan taşın etkisini büyüten modlar: oyunun yazdığı büyütülmüş sayıdan da aynı taş bulunur', () => {
  const raise = (l: string, plus: number): string => l.replace(/\d+(?:\.\d+)?/g, (m, at: number) => { if (/\b(?:for|per|every|within|last) $/.test(l.slice(0, at))) return m; const f = 10 ** (m.split('.')[1]?.length ?? 0); return String(Math.floor(Number(m) * (1 + plus / 100) * f + 0.001) / f) })
  for (const [mod, plus, only] of [['20(20-30)% increased effect of Socketed Augment Items', 20], ['60% increased effect of Socketed Augment Items', 60], ['50(40-60)% increased effect of Socketed Runes', 50, 'Rune'], ['50(40-60)% increased effect of Socketed Soul Cores', 50, 'Soul Core']] as const) {
    let n = 0
    for (const a of ds.augments) { if (only && a.t !== only) continue; for (const k of new Set(a.fx.flatMap((f) => f.k))) { const x = says(a, k); if (!x.length) continue; n++; const o = found(worn(k, x.map((l) => raise(l, plus)), `{ Suffix Modifier "x" (Tier: 1) }\n${mod}`)); assert.ok(o.includes(a.n), `${mod}: ${a.n} / ${k}: ${x.map((l) => raise(l, plus)).join(' | ')} → ${o}`) } }
    assert.ok(n > 300, `${mod}: ${n}`)
  }
  // Kendisini başka bir item türü sayan Unique'ler
  for (const [as, k] of [['Helmet', 'Helmet'], ['Shield', 'Targe']] as const) for (const a of ds.augments) { const x = says(a, k); if (x.length) assert.ok(found(worn('Body Armour', x, `{ Unique Modifier }\nThis item gains bonuses from Socketed Items as though it was a ${as}`, 'Unique')).includes(a.n), `${as}: ${a.n}`) }
})

const amulet = (anoint: string | null, rest: string, on = 'Jade Amulet', rarity = 'Rare', name = 'Test Noose\n'): Item => read(`Item Class: Amulets\nRarity: ${rarity}\n${name}${on}\n--------\nItem Level: 80\n--------\n${anoint ? `Allocates ${anoint} (enchant)\n--------\n` : ''}${rest}`)
const LIFE = '{ Prefix Modifier "Stalwart" (Tier: 5) }\n+52(40-59) to maximum Life', GOOD = `${LIFE}\n{ Suffix Modifier "x" (Tier: 1) }\n+3 to Level of all Projectile Skills\n{ Suffix Modifier "of the Penguin" (Tier: 3) }\n+32(31-35)% to Cold Resistance`
test('her anoint: satırı okunur, üç Emotion\'ı sırasıyla ve resimleriyle bulunur, sitedeki seçeneği gönderilir', () => {
  const by = new Map<string, Dataset['notables']>(); for (const n of ds.notables) by.set(n.n, [...by.get(n.n) ?? [], n])
  assert.ok(ds.notables.length >= 959 && by.size >= 957, `${ds.notables.length} tarif, ${by.size} ad`); assert.equal(new Set(ds.notables.map((n) => n.e.join())).size, ds.notables.length, 'her tarif tek bir Notable verir')
  const options = new Set<string>(), twice: string[] = [], missing: string[] = []
  for (const [name, all] of by) {
    const item = amulet(name, LIFE), row = marketRows(ds, item).find((r) => r.mark === 'enchant'), from = originOf(ds, { base: item.base, corrupted: false, runes: [] }, { kind: 'enchant', text: `Allocates ${name}` })
    assert.ok(item.extras.includes(`Allocates ${name}`), name)
    if (all.length === 1) assert.deepEqual([from?.by, from?.names, from?.art.every(Boolean)], ['anoint', all[0]!.e, true], name); else { twice.push(name); assert.equal(from, null, `${name}: hangisi olduğu yazmaz, yanlış tarif gösterilmez`) }
    if (!row) { missing.push(name); continue }
    assert.equal(row?.ids.length, all.length, `${name}: ${row?.ids}`); for (const i of row!.ids) { assert.match(i, /^enchant\.stat_2954116742\|\d+$/); assert.ok(!options.has(i), `${name}: ${i} başka bir anoint'in`); options.add(i) }
  }
  assert.deepEqual(twice.sort(), ['Devastation', 'Strike True'], 'aynı adı taşıyan iki ayrı Notable')
  assert.deepEqual(missing, ['Infinite Incantation'], 'sitenin kendi listesinde de seçeneği yok (1.0.1); böyle bir anoint aranmaz, satırı da çıkmaz')
  const chosen = (n: string) => marketRows(ds, amulet(n, LIFE)).find((r) => r.mark === 'enchant')!.ids.map((x) => x.split('|')[1])
  assert.deepEqual([chosen("Prospero's Pact"), chosen('Explosives Expert')], [['9609'], ['27417']], '1.0.1 eski numarayı Explosives Expert\'e verdi')
})
test('anoint aramayı kendiliğinden daraltmaz: aynı kolye anoint\'li ve anoint\'siz aynı aramayı yapar; istenirse seçilir', () => {
  const on = (i: Item, wide: 'wide' | 'quick') => { const rows = marketRows(ds, i), e = presetEdits(rows, wide, 10, i.rarity === 'Unique' ? () => 1 : ranking(ds, i, rateItem(ds, i))); return { rows, e, labels: rows.filter((r) => e[r.id]!.on).map((r: Row) => r.label) } }
  for (const [rest, base_, rarity, name] of [[LIFE], [GOOD], ['{ Unique Modifier }\n+95(80-120) to all Attributes\n{ Unique Modifier }\n-4 Physical Damage taken from Attack Hits', 'Stellar Amulet', 'Unique', 'Astramentis\n'], ['{ Implicit Modifier }\n+13(10-15) to Dexterity (implicit)', 'Jade Amulet', 'Normal', '']] as const) for (const wide of ['wide', 'quick'] as const) for (const a of ['Heavy Blade', 'Devastation'])
    assert.deepEqual(on(amulet(a, rest, base_, rarity, name), wide).labels, on(amulet(null, rest, base_, rarity, name), wide).labels, `${rarity ?? 'Rare'} ${wide} ${a}`)
  for (const [a, n] of [['Heavy Blade', 1], ['Devastation', 2]] as const) { const i = amulet(a, LIFE), { rows, e } = on(i, 'wide'), r = rows.find((x) => x.mark === 'enchant')!, q = JSON.stringify(buildQuery(i, rows, { ...e, [r.id]: { on: true, min: '', max: '' } }, { league: 'X', scope: 'class', rarity: 'any', corrupted: false } as never)); assert.equal(r.ids.filter((x) => q.includes(`"${x}"`)).length, n, q) }
})
