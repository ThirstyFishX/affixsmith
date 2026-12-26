import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { rateItem } from '../src/core/advice.ts'
import type { Listing } from '../src/core/listings.ts'
import { buildQuery, chosenRows, marketRows, presetEdits, type Edit, type Form, type Row } from '../src/core/market.ts'
import { parseItem } from '../src/core/parse.ts'
import { askOf, covers, findable, passes, ranking, rarely, sameSockets, weakest } from '../src/core/sift.ts'
import type { Dataset } from '../src/core/types.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset
const read = (t: string) => { const p = parseItem(ds, t); assert.ok(p.ok); return p.item }
const FORM: Form = { league: 'Standard', scope: 'class', rarity: 'any', corrupted: false }
const item = (cls: string, base: string, mods: string[], props: string[] = []) => read([`Item Class: ${cls}`, 'Rarity: Rare', 'Test Item', base, ...(props.length ? ['--------', ...props] : []), '--------', 'Item Level: 82', '--------', ...mods.map((m) => `{ ${/Movement|Life|Mana|Energy|Physical|^17/.test(m) ? 'Prefix' : 'Suffix'} Modifier "x" (Tier: 2) }\n${m}`)].join('\n'))
const BOOTS = () => item('Boots', 'Rawhide Boots', ['30% increased Movement Speed', '+110 to maximum Life', '17% increased Rarity of Items found', '+23% to Chaos Resistance', '+30% to Fire Resistance'])
const wide = (it: ReturnType<typeof read>) => { const rows = marketRows(ds, it); return { rows, edits: presetEdits(rows, 'wide', 10, ranking(ds, it, rateItem(ds, it))) } }
const by = (rows: Row[], re: RegExp) => { const r = rows.find((x) => re.test(x.label)); assert.ok(r, String(re)); return r }
const turn = (e: Record<string, Edit>, r: Row, x: Partial<Edit>): Record<string, Edit> => ({ ...e, [r.id]: { ...e[r.id]!, ...x } })
/** A listing with these lines; the filters come from the item's own rows. */
const listing = (rows: Row[], lines: [RegExp, number][], more: Partial<Listing> = {}): Listing => ({ id: 'a', amount: 1, currency: 'exalted', at: null, seller: 'x', state: 'online', instant: true, gone: false, name: 'N', base: 'Rawhide Boots', rarity: 'Rare', ilvl: 80, quality: 0, sockets: 0, runes: [], props: ['Evasion Rating: 100'], flags: [],
  mods: lines.map(([re, n]) => { const r = by(rows, re); return { text: r.label.replace(/\d+/, String(n)), kind: 'explicit' as const, tier: null, stat: r.ids[0]! } }), ...more })

test('benzer arama en değerli dört özellikle başlar; değersizi ve toplamda sayılanı ayrıca istemez', () => {
  const { rows, edits } = wide(BOOTS()), on = chosenRows(rows, edits).map((x) => x.row.label)
  assert.equal(on.length, 4); assert.ok(on.some((l) => /Movement Speed/.test(l)), on.join()); assert.equal(edits[by(rows, /Fire Resistance/).id]!.on, false)
  // İki iyi resistance, tek bir iyi moddan öndedir: toplamları aranır
  const two = wide(item('Boots', 'Rawhide Boots', ['30% increased Movement Speed', '+110 to maximum Life', '17% increased Rarity of Items found', '+23% to Chaos Resistance', '+33% to Fire Resistance', '+33% to Cold Resistance'])); assert.deepEqual([two.edits.res!.on, chosenRows(two.rows, two.edits).length, two.edits.res!.min], [true, 4, '60'])
  // Silahta tek tek hasar modları değil toplam DPS; Accuracy istenmez
  const bow = wide(item('Bows', 'Gemini Bow', ['155% increased Physical Damage', 'Adds 20 to 35 Physical Damage', '+3 to Level of all Projectile Skills', '15% increased Attack Speed'], ['Physical Damage: 120-260 (augmented)', 'Attacks per Second: 1.30 (augmented)'])), picks = chosenRows(bow.rows, bow.edits)
  assert.deepEqual(picks.map((x) => x.row.id).filter((id) => !id.startsWith('m')), ['pdps']); assert.ok(!picks.some((x) => /Physical Damage|Attack Speed/.test(x.row.label))); assert.equal(picks.length, 2)
  // Zırhta toplam savunma
  const robe = wide(item('Body Armours', 'Vile Robe', ['+90 to maximum Energy Shield', '100% increased Energy Shield', '+100 to maximum Life'], ['Energy Shield: 600 (augmented)']))
  assert.deepEqual(chosenRows(robe.rows, robe.edits).map((x) => x.row.id).filter((id) => !id.startsWith('m')), ['es']); assert.equal(chosenRows(robe.rows, robe.edits).length, 2)
})

test('aynı satırı iki mod veriyorsa toplamı bir kez aranır, biri kapatılınca kalanı', () => {
  const it = item('Rings', 'Gold Ring', ['17% increased Rarity of Items found', '+100 to maximum Life', '+50 to maximum Mana', '18% increased Rarity of Items found']), rows = marketRows(ds, it), two = rows.filter((r) => /Rarity/.test(r.label) && r.kind === 'mod'); assert.equal(two.length, 2)
  let e: Record<string, Edit> = Object.fromEntries(rows.map((r) => [r.id, { on: two.includes(r), min: String(r.value), max: '' }]))
  const ask = () => (buildQuery(it, rows, e, FORM) as { query: { stats: { filters: { value: object }[] }[] } }).query.stats[0]!.filters.map((f) => f.value)
  assert.deepEqual(ask(), [{ min: 35 }]); e = turn(e, two[0]!, { on: false }); assert.deepEqual(ask(), [{ min: 18 }])
})

test('hiçbir arama seçilenlerden azını istemez: gelen her ilanda işaretli her şey vardır', () => {
  for (const it of [BOOTS(), item('Bows', 'Gemini Bow', ['155% increased Physical Damage', '+3 to Level of all Projectile Skills', '15% increased Attack Speed'], ['Physical Damage: 120-260 (augmented)', 'Attacks per Second: 1.30 (augmented)'])]) for (const loose of [false, true]) {
    const { rows, edits } = wide(it), all = Object.fromEntries(rows.map((r) => [r.id, { ...edits[r.id]!, on: edits[r.id]!.on || r.kind === 'mod' }]))
    for (const e of [edits, all]) { const q = buildQuery(it, rows, e, { ...FORM, ...(loose ? { fractured: true } : {}) }) as { query: { stats: { type: string; value?: { min: number }; filters: object[] }[] } }, [g] = q.query.stats, soft = chosenRows(rows, e).filter((x) => !x.row.path).length; assert.equal(q.query.stats.length, 1, 'site birden çok grubu girişsiz kabul etmiyor'); if (g!.type === 'count') assert.equal(g!.value!.min, soft); else assert.deepEqual([g!.type, g!.filters.length], ['and', soft]) }
  }
})

test('yeni soru eldeki ilanlarda cevaplanıyorsa arama gerekmez, genişliyorsa gerekir', () => {
  const it = BOOTS(), { rows, edits } = wide(it), sent = askOf(rows, edits, FORM), ask = (e: Record<string, Edit>, f: Partial<Form> = {}) => covers(sent, askOf(rows, e, { ...FORM, ...f }), rows)
  const a = chosenRows(rows, edits)[0]!.row, extra = rows.find((r) => r.kind === 'mod' && !edits[r.id]!.on)!
  assert.equal(ask(edits), true); assert.equal(ask(turn(edits, a, { on: false })), false, 'biri kapatılınca')
  assert.equal(ask(turn(edits, extra, { on: true })), true, 'özellik eklemek'); assert.equal(ask(turn(edits, a, { min: String(Number(edits[a.id]!.min) + 1) })), true, 'değeri yükseltmek'); assert.equal(ask(turn(edits, a, { min: '1' })), false, 'değeri düşürmek'); assert.equal(ask(turn(edits, a, { min: '' })), false)
  assert.equal(ask(edits, { scope: 'type' }), true); assert.equal(ask(edits, { rarity: 'rare' }), true)
  const high = turn(edits, a, { max: '40' }), top = askOf(rows, high, FORM), from = (e: Record<string, Edit>) => covers(top, askOf(rows, e, FORM), rows)
  assert.equal(ask(high), true, 'üst sınır koymak'); assert.deepEqual([from(turn(high, a, { max: '38' })), from(turn(high, a, { max: '45' })), from(edits)], [true, false, false], 'üst sınırı indirmek, yükseltmek, kaldırmak')
  for (const f of [{ corrupted: true }, { league: 'Hardcore' }, { fractured: true }] as Partial<Form>[]) assert.equal(ask(edits, f), false, JSON.stringify(f))
  const narrow = askOf(rows, edits, { ...FORM, scope: 'type', rarity: 'rare' }); assert.equal(covers(narrow, askOf(rows, edits, FORM), rows), false)
  const empty = rows.find((r) => r.id.startsWith('empty_')); if (empty) assert.equal(ask(turn(edits, empty, { on: true })), false, 'ilanda görünmeyen bir şey yalnızca sitede sorulabilir')
})

test('Mirrored, Fractured ve Sanctified: çıkarmak eldeki ilanlardan ayıklanır, "yalnızca" demek yeni arama ister', () => {
  const it = BOOTS(), { rows, edits } = wide(it), q = (f: Partial<Form>) => askOf(rows, edits, { ...FORM, ...f }), full: [RegExp, number][] = [[/Movement Speed/, 30], [/maximum Life/, 110], [/Rarity/, 17], [/Chaos Resistance/, 23], [/Fire Resistance/, 30]]
  for (const m of ['mirrored', 'fractured', 'sanctified'] as const) {
    const can = (a: Partial<Form>, b: Partial<Form>) => covers(q(a), q(b), rows)
    assert.deepEqual([can({}, { [m]: false }), can({ [m]: null }, { [m]: false }), can({ [m]: false }, { [m]: false }), can({ [m]: true }, { [m]: true })], [true, true, true, true], m)
    assert.deepEqual([can({}, { [m]: true }), can({ [m]: false }, {}), can({ [m]: true }, {}), can({ [m]: false }, { [m]: true }), can({ [m]: true }, { [m]: false })], [false, false, false, false, false], m)
    const l = listing(rows, full), is: Listing = m === 'fractured' ? { ...l, mods: l.mods.map((x, i) => (i ? x : { ...x, kind: 'fractured' as const })) } : { ...l, flags: [m === 'mirrored' ? 'Mirrored' : 'Sanctified'] }, left = (x: Listing, f: Partial<Form>) => passes(x, it, rows, q(f), q({}))
    assert.deepEqual([left(l, { [m]: false }), left(is, { [m]: false }), left(is, {})], [true, false, true], m)
  }
})

test('kural deneyle: kapsandığı söylenen her sorunun bütün cevapları eski aramanın içindedir', () => {
  const it = BOOTS(), { rows, edits } = wide(it), mods = rows.filter((r) => !r.path && r.kind === 'mod'); let n = 7, yes = 0, no = 0; const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647
  const some = (share: number): Record<string, Edit> => Object.fromEntries(rows.map((r) => { const v = edits[r.id]!; return [r.id, { on: mods.includes(r) && rnd() < share, min: rnd() < 0.15 ? '' : String(Math.round(Number(v.min || 1) * (0.8 + Math.floor(rnd() * 3) * 0.2))), max: '' }] }))
  const all = Array.from({ length: 400 }, () => new Map(mods.filter(() => rnd() < 0.75).map((r) => [r.id, r.value! * (0.6 + rnd() * 0.8)])))
  const fits = (l: Map<string, number>, a: ReturnType<typeof askOf>) => a.wants.every((w) => { const v = l.get(w.id); return v !== undefined && (w.min === undefined || v >= w.min) })
  for (let i = 0; i < 3000; i++) { const a = askOf(rows, some(0.35), FORM), b = askOf(rows, some(0.7), FORM); if (!a.wants.length) continue; if (!covers(a, b, rows)) { no++; continue } yes++; for (const l of all) if (fits(l, b)) assert.ok(fits(l, a), JSON.stringify([a, b])) }
  assert.ok(yes > 100 && no > 100, `${yes} evet, ${no} hayır`)
})

test('eldeki ilanlardan yeni soruya uyanlar kalır; bilinemeyen elenmez, sitenin baktığına yeniden bakılmaz', () => {
  const it = BOOTS(), { rows, edits } = wide(it), full: [RegExp, number][] = [[/Movement Speed/, 30], [/maximum Life/, 110], [/Rarity/, 17], [/Chaos Resistance/, 23], [/Fire Resistance/, 30]], sent = askOf(rows, turn(edits, by(rows, /Movement Speed/), { on: false }), FORM), ok = (l: Listing, e = edits, f: Partial<Form> = {}) => passes(l, it, rows, askOf(rows, e, { ...FORM, ...f }), sent)
  assert.equal(ok(listing(rows, full)), true); assert.equal(ok(listing(rows, full.slice(1))), false, 'yok'); assert.equal(ok(listing(rows, [[/Movement Speed/, 10], ...full.slice(1)])), false, 'düşük')
  assert.equal(ok(listing(rows, full, { base: 'Other Boots' })), true); assert.equal(ok(listing(rows, full, { base: 'Other Boots' }), edits, { scope: 'type' }), false); assert.equal(ok(listing(rows, full, { rarity: 'Magic' }), edits, { rarity: 'rare' }), false)
  assert.equal(ok(listing(rows, full.slice(0, 1))), true, 'sitenin zaten baktığı modlar ilanda görünmese de ilan kalır'); assert.equal(ok(listing(rows, full), turn(edits, by(rows, /maximum Life/), { min: '120' })), false, 'yükseltilen değere burada bakılır')
})

test('toplam resistance rünü ve implicit\'i de sayar, site gibi; ilanda sayı yoksa ilan elenmez', () => {
  const it = item('Boots', 'Rawhide Boots', ['30% increased Movement Speed', '+110 to maximum Life', '17% increased Rarity of Items found', '+33% to Fire Resistance', '+33% to Cold Resistance']), { rows, edits } = wide(it), now = askOf(rows, edits, FORM), sent = askOf(rows, { ...edits, res: { ...edits.res!, on: false } }, FORM); assert.equal(edits.res!.on, true)
  const l = listing(rows, [[/Movement Speed/, 30], [/maximum Life/, 110], [/Rarity/, 17], [/Fire Resistance/, 40]]), rune = { text: '+20% to Cold Resistance', kind: 'rune' as const, tier: null, stat: null }
  assert.equal(passes(l, it, rows, now, sent), false, '40 yetmez'); assert.equal(passes({ ...l, mods: [...l.mods, rune] }, it, rows, now, sent), true, 'rünle 60'); assert.equal(passes({ ...l, mods: l.mods.slice(0, 3) }, it, rows, now, sent), false)
  const robe = item('Body Armours', 'Vile Robe', ['+90 to maximum Energy Shield', '100% increased Energy Shield', '+100 to maximum Life'], ['Energy Shield: 600 (augmented)']), w = wide(robe), none = askOf(w.rows, turn(w.edits, by(w.rows, /^Energy Shield/), { on: false }), FORM)
  assert.equal(passes({ ...l, props: [], mods: listing(w.rows, [[/maximum Life/, 100]]).mods }, robe, w.rows, askOf(w.rows, w.edits, FORM), none), true)
})

test('waystone: canavarları zorlaştıran modlar değil, tier ve en yüksek iki getirisi aranır', () => {
  const it = read(['Item Class: Waystones', 'Rarity: Rare', 'Hex Route', 'Waystone (Tier 15)', '--------', 'Waystone Tier: 15', 'Waystone Drop Chance: +85% (augmented)', 'Item Rarity: +40% (augmented)', 'Pack Size: +12% (augmented)', '--------', 'Item Level: 80', '--------', '{ Prefix Modifier "Infernal" (Tier: 1) }', 'Monsters deal 17(15-19)% of Damage as Extra Fire'].join('\n')), rows = marketRows(ds, it), rank = ranking(ds, it, rateItem(ds, it))
  const on = (p: 'wide' | 'quick') => { const e = presetEdits(rows, p, 10, rank); return rows.filter((r) => e[r.id]!.on).map((r) => `${r.id} ${e[r.id]!.min}-${e[r.id]!.max}`).sort() }
  assert.deepEqual(on('wide'), ['map_bonus 77-', 'map_iir 36-', 'map_tier 15-15']); assert.deepEqual(on('quick'), ['map_bonus 85-', 'map_iir 40-', 'map_tier 15-15'])
})

test('yalnızca değersiz modu olan itemde tek mod aranır: hepsi birden hiçbir şey bulmazdı', () => {
  const { rows, edits } = wide(item('Belts', 'Wide Belt', ['2 to 4 Physical Thorns damage', '6 Life Regeneration per second', '14% reduced Charm Charges used'])); assert.equal(chosenRows(rows, edits).length, 1)
})

test('birebir: item level, socket ve quality işaretli gelmez, hepsi birden boş sonuç verirdi; sonradan işaretlenince hak harcamaz', () => {
  const make = (sockets: string) => read(['Item Class: Body Armours', 'Rarity: Rare', 'Test Item', 'Vile Robe', '--------', 'Quality: +20% (augmented)', 'Energy Shield: 600 (augmented)', ...(sockets ? ['--------', `Sockets: ${sockets}`] : []), '--------', 'Item Level: 79', '--------', '{ Prefix Modifier "x" (Tier: 2) }', '+100 to maximum Life', '{ Suffix Modifier "x" (Tier: 2) }', '+40% to Cold Resistance'].join('\n'))
  const BODY = ['ilvl', 'rune_sockets', 'quality']
  const it = make('S S'), rows = marketRows(ds, it), start = presetEdits(rows, 'quick', 10, () => 2), all = { ...start, ...Object.fromEntries(BODY.map((id) => [id, { ...start[id]!, on: true }])) }
  assert.deepEqual([BODY.filter((id) => start[id]!.on), BODY.map((id) => start[id]!.min)], [[], ['79', '2', '20']])
  const wider = askOf(rows, start, FORM), exact = askOf(rows, all, { ...FORM, scope: 'type' }); assert.equal(covers(wider, exact, rows), true); assert.equal(covers(exact, wider, rows), false)
  const l: Listing = { ...listing(rows, [[/maximum Life/, 100], [/Cold Resistance/, 40]]), base: 'Vile Robe', ilvl: 79, sockets: 2, quality: 20, props: ['Quality: +20%', 'Energy Shield: 600'] }
  assert.equal(passes(l, it, rows, exact, wider), true); for (const less of [{ ilvl: 70 }, { sockets: 1 }, { props: ['Energy Shield: 600'] }]) assert.equal(passes({ ...l, ...less }, it, rows, exact, wider), false, JSON.stringify(less))
})

test('sıradan iyi bir yüzüğün ve eldivenin dört iyi modu da aranır, ikisi değil', () => {
  const picks = (it: ReturnType<typeof read>) => { const rows = marketRows(ds, it), rank = ranking(ds, it, rateItem(ds, it)); return chosenRows(rows, findable(ds, it, rows, presetEdits(rows, 'quick', 10, rank), rank)).map((x) => x.row.label).sort() }
  assert.deepEqual(picks(item('Rings', 'Gold Ring', ['+85 to maximum Life', '+33% to Fire Resistance', '+30% to Cold Resistance', '+18% to Chaos Resistance'])), ['+18% to Chaos Resistance', '+85 to maximum Life', 'total Elemental Resistance'], 'iki resistance tek toplamda')
  assert.deepEqual(picks(item('Gloves', 'Firm Bracers', ['+90 to maximum Life', 'Adds 13 to 22 Physical Damage to Attacks', '13% increased Attack Speed', '+33% to Fire Resistance'])), ['+90 to maximum Life', '13% increased Attack Speed', 'Adds 13 to 22 Physical Damage to Attacks', 'total Elemental Resistance'])
})

test('az bulunan bir araya gelişte en değersizi bırakılır, sıradan olanda hepsi aranır; en az ikisi ve DPS kalır', () => {
  const look = (it: ReturnType<typeof read>) => { const { rows, edits } = wide(it), rank = ranking(ds, it, rateItem(ds, it)), e = findable(ds, it, rows, edits, rank); return { before: chosenRows(rows, edits).map((x) => x.row), after: chosenRows(rows, e).map((x) => x.row), rare: rarely(ds, it, rows, e), rows, e, rank } }
  const ring = look(item('Rings', 'Gold Ring', ['+20 to maximum Life', '+20 to maximum Mana', '+10% to Fire Resistance'])); assert.deepEqual(ring.after, ring.before)
  const boots = look(BOOTS()); assert.ok(boots.after.length < boots.before.length && boots.after.length >= 2, `${boots.before.length} → ${boots.after.length}`); assert.ok(boots.after.every((r) => boots.before.some((x) => x.id === r.id)))
  const worst = (l: Row[]) => Math.min(...l.map(boots.rank)), gone = boots.before.filter((r) => !boots.after.some((x) => x.id === r.id)); assert.ok(gone.every((r) => boots.rank(r) <= worst(boots.after)), 'kalanlar gidenlerden değerli')
  const bow = look(item('Bows', 'Gemini Bow', ['155% increased Physical Damage', 'Adds 20 to 35 Physical Damage', '+4 to Level of all Projectile Skills', '15% increased Attack Speed', '+30% to Critical Damage Bonus'], ['Physical Damage: 120-260 (augmented)', 'Attacks per Second: 1.30 (augmented)'])); assert.ok(bow.after.some((r) => r.id === 'pdps')); assert.ok(bow.after.length >= 2)
  let e = boots.e, n = 0; for (let w = weakest(boots.rows, e, boots.rank); w && n < 9; w = weakest(boots.rows, e, boots.rank)) { e = turn(e, w, { on: false }); n++ } assert.equal(chosenRows(boots.rows, e).length, 2, 'filtreleri gevşetmek son ikisine dokunmaz')
})

test("oyuncunun söylediği skill soketi eldeki ilanları süzer; sayısı bilinmeyen ilan elenmez, aramaya da karışmaz", () => {
  const skill = (text: string, n: number, sure = true) => ({ text, kind: 'skill' as const, tier: null, stat: null, sockets: { n, sure } }), of = (...mods: ReturnType<typeof skill>[]) => ({ mods }), GLOOM = 'Grants Skill: Level 20 Shadow Illusion'
  const list = [of(skill(GLOOM, 4)), of(skill(GLOOM, 5)), of(skill(GLOOM, 4, false)), of(skill('Grants Skill: Level 20 Malice', 3)), of()]
  assert.deepEqual(list.map((l) => sameSockets(l, {})), [true, true, true, true, true])
  assert.deepEqual(list.map((l) => sameSockets(l, { 'Shadow Illusion': 4 })), [true, false, true, true, true])
  assert.deepEqual(list.map((l) => sameSockets(l, { 'Shadow Illusion': 5 })), [false, true, true, true, true])
  // İki skill veren item: ikisi de tutmalı
  const two = of(skill(GLOOM, 5), skill('Grants Skill: Level 20 Malice', 4)); assert.deepEqual([{ 'Shadow Illusion': 5, Malice: 4 }, { 'Shadow Illusion': 5, Malice: 5 }].map((t) => sameSockets(two, t)), [true, false])
})
