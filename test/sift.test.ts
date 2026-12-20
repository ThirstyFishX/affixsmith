import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { rateItem } from '../src/core/advice.ts'
import type { Listing } from '../src/core/listings.ts'
import { buildQuery, chosenRows, marketRows, presetEdits, type Edit, type Form, type Row } from '../src/core/market.ts'
import { parseItem } from '../src/core/parse.ts'
import { askOf, covers, lacksOf, ranking, rarely } from '../src/core/sift.ts'
import type { Dataset } from '../src/core/types.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset
const read = (t: string) => { const p = parseItem(ds, t); assert.ok(p.ok); return p.item }
const FORM: Form = { league: 'Standard', scope: 'class', rarity: 'any', corrupted: false, anyKind: false, loose: true }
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

test('"1 mod eksik olabilir": dört özellikten üçü istenir; ikiden az kalınca, Unique\'te ve kapalıyken hepsi', () => {
  const it = BOOTS(), { rows, edits } = wide(it), stats = (e: Record<string, Edit>, f: Partial<Form> = {}) => { const q = buildQuery(it, rows, e, { ...FORM, ...f }) as { query: { stats: { type: string; value?: { min: number }; filters: object[] }[] } }; assert.equal(q.query.stats.length, 1, 'site birden çok grubu girişsiz kabul etmiyor'); return q.query.stats[0]! }
  assert.deepEqual([stats(edits).type, stats(edits).value, stats(edits).filters.length], ['count', { min: 3 }, 4]); assert.equal(stats(edits, { loose: false }).type, 'and')
  let e = edits; for (const x of chosenRows(rows, edits).slice(0, 2)) e = turn(e, x.row, { on: false })
  assert.deepEqual([stats(e).type, askOf(rows, e, FORM).need], ['and', 2], 'iki özellikte hepsi şart, yoksa bütün sınıf gelirdi')
})

test('yeni soru eldeki ilanlarda cevaplanıyorsa arama gerekmez, genişliyorsa gerekir', () => {
  const it = BOOTS(), { rows, edits } = wide(it), sent = askOf(rows, edits, FORM), ask = (e: Record<string, Edit>, f: Partial<Form> = {}) => covers(sent, askOf(rows, e, { ...FORM, ...f }), rows)
  const [a, b] = chosenRows(rows, edits).map((x) => x.row) as [Row, Row], extra = rows.find((r) => r.kind === 'mod' && !edits[r.id]!.on)!, off = turn(edits, a, { on: false })
  assert.equal(ask(edits), true); assert.equal(ask(edits, { loose: false }), true, 'hepsi şart olunca')
  assert.equal(ask(off, { loose: false }), true, 'biri kapatılınca eksik olabilecek olan odur'); assert.equal(ask(off), false, 'bir de eksik istenirse genişler'); assert.equal(ask(turn(off, b, { on: false }), { loose: false }), false, 'ikisi kapatılınca')
  assert.equal(ask(turn(edits, extra, { on: true })), true, 'özellik eklemek'); assert.equal(ask(turn(edits, a, { min: String(Number(edits[a.id]!.min) + 1) })), true, 'değeri yükseltmek'); assert.equal(ask(turn(edits, a, { min: '1' })), false, 'değeri düşürmek'); assert.equal(ask(turn(edits, a, { min: '' })), false)
  assert.equal(ask(edits, { scope: 'type' }), true); assert.equal(ask(edits, { rarity: 'rare' }), true)
  const high = turn(edits, a, { max: '40' }), top = askOf(rows, high, FORM), from = (e: Record<string, Edit>) => covers(top, askOf(rows, e, FORM), rows)
  assert.equal(ask(high), true, 'üst sınır koymak'); assert.deepEqual([from(turn(high, a, { max: '38' })), from(turn(high, a, { max: '45' })), from(edits)], [true, false, false], 'üst sınırı indirmek, yükseltmek, kaldırmak')
  // DPS ve savunma her ilanda şarttır: kapatmak aramayı genişletir
  const it2 = item('Bows', 'Gemini Bow', ['155% increased Physical Damage', 'Adds 20 to 35 Physical Damage', '+4 to Level of all Projectile Skills', '15% increased Attack Speed', '+30% to Critical Damage Bonus'], ['Physical Damage: 120-260 (augmented)', 'Attacks per Second: 1.30 (augmented)']), bow = wide(it2), dps = bow.rows.find((r) => r.id === 'pdps')!, was = askOf(bow.rows, bow.edits, FORM)
  const q = buildQuery(it2, bow.rows, bow.edits, FORM) as { query: { stats: { type: string; value?: object; filters: object[] }[] } }; assert.deepEqual(q.query.stats.map((s) => [s.type, s.value, s.filters.length]), [['count', { min: 1 }, 2]], 'DPS şart, iki moddan biri yeter')
  for (const loose of [true, false]) assert.equal(covers(was, askOf(bow.rows, turn(bow.edits, dps, { on: false }), { ...FORM, loose }), bow.rows), false); assert.equal(covers(was, askOf(bow.rows, turn(bow.edits, dps, { min: '300' }), FORM), bow.rows), true)
  for (const f of [{ corrupted: true }, { league: 'Hardcore' }, { anyKind: true }] as Partial<Form>[]) assert.equal(ask(edits, f), false, JSON.stringify(f))
  const narrow = askOf(rows, edits, { ...FORM, scope: 'type', rarity: 'rare' }); assert.equal(covers(narrow, askOf(rows, edits, FORM), rows), false)
  const empty = rows.find((r) => r.id.startsWith('empty_')); if (empty) assert.equal(ask(turn(edits, empty, { on: true })), false, 'ilanda görünmeyen bir şey yalnızca sitede sorulabilir')
})

test('kural deneyle: kapsandığı söylenen her sorunun bütün cevapları eski aramanın içindedir', () => {
  const it = BOOTS(), { rows, edits } = wide(it), mods = rows.filter((r) => !r.path && r.kind === 'mod'); let n = 7, yes = 0, no = 0; const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647
  const some = (): [Record<string, Edit>, Form] => [Object.fromEntries(rows.map((r) => { const v = edits[r.id]!; return [r.id, { on: mods.includes(r) && rnd() < 0.6, min: rnd() < 0.15 ? '' : String(Math.round(Number(v.min || 1) * (0.8 + Math.floor(rnd() * 3) * 0.2))), max: '' }] })), { ...FORM, loose: rnd() < 0.5 }]
  const all = Array.from({ length: 400 }, () => new Map(mods.filter(() => rnd() < 0.75).map((r) => [r.id, r.value! * (0.6 + rnd() * 0.8)])))
  const passes = (l: Map<string, number>, a: ReturnType<typeof askOf>) => a.wants.filter((w) => { const v = l.get(w.id); return v !== undefined && (w.min === undefined || v >= w.min) }).length >= a.need
  for (let i = 0; i < 3000; i++) { const a = askOf(rows, ...some()), b = askOf(rows, ...some()); if (!a.wants.length) continue; if (!covers(a, b, rows)) { no++; continue } yes++; for (const l of all) if (passes(l, b)) assert.ok(passes(l, a), JSON.stringify([a, b])) }
  assert.ok(yes > 100 && no > 100, `${yes} evet, ${no} hayır`)
})

test('ilanda neyin eksik ya da düşük olduğu söylenir; bilinemeyen eksik sayılmaz, sitenin baktığına yeniden bakılmaz', () => {
  const it = BOOTS(), { rows, edits } = wide(it), sent = askOf(rows, edits, FORM), full: [RegExp, number][] = [[/Movement Speed/, 30], [/maximum Life/, 110], [/Rarity/, 17], [/Chaos Resistance/, 23], [/Fire Resistance/, 30]], lacks = (l: Listing, e = edits, f: Partial<Form> = {}, from = sent) => lacksOf(l, it, rows, askOf(rows, e, { ...FORM, ...f }), from)
  assert.deepEqual(lacks(listing(rows, full)), [])
  assert.deepEqual(lacks(listing(rows, full.slice(1))), [{ name: 'Movement Speed', low: false }]); assert.deepEqual(lacks(listing(rows, [[/Movement Speed/, 10], ...full.slice(1)])), [{ name: 'Movement Speed', low: true }])
  assert.deepEqual(lacks(listing(rows, full, { base: 'Other Boots' }), edits, { scope: 'type' }).map((x) => x.name), ['Rawhide Boots'])
  const strict = askOf(rows, edits, { ...FORM, loose: false }); assert.deepEqual(lacks(listing(rows, full.slice(1)), edits, { loose: false }, strict), [], 'hepsi şartken site zaten baktı'); assert.equal(lacks(listing(rows, full.slice(1)), turn(edits, by(rows, /Movement Speed/), { min: '30' }), { loose: false }, strict).length, 1, 'yükseltilen değere burada bakılır')
  // Site dört özellikten en çok birinin eksik olmasına izin verdi. İki eksik görünüyorsa okumadığımız bir şey saymıştır: ilan suçlanmaz
  assert.deepEqual(lacks(listing(rows, full.slice(2))), []); assert.equal(lacks(listing(rows, full.slice(2)), turn(edits, by(rows, /Fire Resistance/), { on: true, min: '40' })).length, 1, 'sonradan eklenene yine bakılır')
})

test('toplam resistance rünü ve implicit\'i de sayar, site gibi; ilanda sayı yoksa toplam eksik denmez', () => {
  const it = item('Boots', 'Rawhide Boots', ['30% increased Movement Speed', '+110 to maximum Life', '17% increased Rarity of Items found', '+33% to Fire Resistance', '+33% to Cold Resistance']), { rows, edits } = wide(it), sent = askOf(rows, edits, FORM); assert.equal(edits.res!.on, true)
  const base: [RegExp, number][] = [[/Movement Speed/, 30], [/maximum Life/, 110], [/Rarity/, 17], [/Fire Resistance/, 40]], l = listing(rows, base), rune = { text: '+20% to Cold Resistance', kind: 'rune' as const, tier: null, stat: null }
  assert.deepEqual(lacksOf(l, it, rows, sent, sent).map((x) => x.low), [true], '40 yetmez'); assert.deepEqual(lacksOf({ ...l, mods: [...l.mods, rune] }, it, rows, sent, sent), [], 'rünle 60')
  assert.deepEqual(lacksOf({ ...l, mods: l.mods.slice(0, 3) }, it, rows, sent, sent).map((x) => x.low), [false])
  const robe = item('Body Armours', 'Vile Robe', ['+90 to maximum Energy Shield', '100% increased Energy Shield', '+100 to maximum Life'], ['Energy Shield: 600 (augmented)']), w = wide(robe), none = askOf(w.rows, turn(w.edits, by(w.rows, /^Energy Shield/), { on: false }), FORM)
  assert.deepEqual(lacksOf({ ...l, props: [], mods: listing(w.rows, [[/maximum Life/, 100]]).mods }, robe, w.rows, askOf(w.rows, w.edits, FORM), none), [])
})

test('waystone: canavarları zorlaştıran modlar değil, tier ve en yüksek iki getirisi aranır', () => {
  const it = read(['Item Class: Waystones', 'Rarity: Rare', 'Hex Route', 'Waystone (Tier 15)', '--------', 'Waystone Tier: 15', 'Waystone Drop Chance: +85% (augmented)', 'Item Rarity: +40% (augmented)', 'Pack Size: +12% (augmented)', '--------', 'Item Level: 80', '--------', '{ Prefix Modifier "Infernal" (Tier: 1) }', 'Monsters deal 17(15-19)% of Damage as Extra Fire'].join('\n')), rows = marketRows(ds, it), rank = ranking(ds, it, rateItem(ds, it))
  const on = (p: 'wide' | 'quick') => { const e = presetEdits(rows, p, 10, rank); return rows.filter((r) => e[r.id]!.on).map((r) => `${r.id} ${e[r.id]!.min}-${e[r.id]!.max}`).sort() }
  assert.deepEqual(on('wide'), ['map_bonus 77-', 'map_iir 36-', 'map_tier 15-15']); assert.deepEqual(on('quick'), ['ilvl 80-', 'map_bonus 85-', 'map_iir 40-', 'map_packsize 12-', 'map_tier 15-15'])
})

test('yalnızca değersiz modu olan itemde tek mod aranır: hepsi birden hiçbir şey bulmazdı', () => {
  const { rows, edits } = wide(item('Belts', 'Wide Belt', ['2 to 4 Physical Thorns damage', '6 Life Regeneration per second', '14% reduced Charm Charges used'])); assert.equal(chosenRows(rows, edits).length, 1)
})

test('birebir: item level, socket ve quality de işaretli gelir, itemde olmayan gelmez; geniş aramadan sonra hak harcamaz', () => {
  const make = (sockets: string) => read(['Item Class: Body Armours', 'Rarity: Rare', 'Test Item', 'Vile Robe', '--------', 'Quality: +20% (augmented)', 'Energy Shield: 600 (augmented)', ...(sockets ? ['--------', `Sockets: ${sockets}`] : []), '--------', 'Item Level: 79', '--------', '{ Prefix Modifier "x" (Tier: 2) }', '+100 to maximum Life', '{ Suffix Modifier "x" (Tier: 2) }', '+40% to Cold Resistance'].join('\n'))
  const body = (it: ReturnType<typeof read>, p: 'quick' | 'wide') => { const rows = marketRows(ds, it), e = presetEdits(rows, p, 10, () => 2); return ['ilvl', 'rune_sockets', 'quality'].map((id) => (e[id]?.on ? e[id]!.min : '')) }
  assert.deepEqual([body(make('S S'), 'quick'), body(make(''), 'quick'), body(make('S S'), 'wide')], [['79', '2', '20'], ['79', '', '20'], ['', '', '']])
  const it = make('S S'), rows = marketRows(ds, it), ask = (p: 'quick' | 'wide', f: Partial<Form>) => askOf(rows, presetEdits(rows, p, 10, () => 2), { ...FORM, ...f }), wider = ask('wide', { scope: 'class' }), exact = ask('quick', { scope: 'type', loose: false }); assert.equal(covers(wider, exact, rows), true)
  const l: Listing = { ...listing(rows, [[/maximum Life/, 100], [/Cold Resistance/, 40]]), base: 'Vile Robe', ilvl: 79, sockets: 2, quality: 20, props: ['Quality: +20%', 'Energy Shield: 600'] }
  assert.deepEqual(lacksOf(l, it, rows, exact, wider), []); assert.deepEqual(lacksOf({ ...l, ilvl: 70, sockets: 1, props: ['Energy Shield: 600'] }, it, rows, exact, wider).map((x) => [x.name, x.low]), [['Item Level', true], ['Quality', false], ['Sockets', true]])
})

test('yaygın özelliklerde hepsi, az bulunanlarda biri eksik aranır', () => {
  const pick = (it: ReturnType<typeof read>) => { const { rows, edits } = wide(it); return rarely(ds, it, rows, edits) }
  assert.equal(pick(BOOTS()), true); assert.equal(pick(item('Rings', 'Gold Ring', ['+20 to maximum Life', '+20 to maximum Mana', '+10% to Fire Resistance'])), false)
})
