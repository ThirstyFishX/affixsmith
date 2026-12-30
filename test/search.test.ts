import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { gaps, paperOf } from '../src/core/compare.ts'
import { readListing, type Listing } from '../src/core/listings.ts'
import { askOf, covers, off } from '../src/core/sift.ts'
import { buildQuery, chosenRows, firstWay, formOf, hasHidden, headOf, listingQuery, loosened, marketRows, marks, marksOf, numberIn, plainQuery, presetEdits, twinsOf, valueIn, type Edit, type Form, type Row } from '../src/core/market.ts'
import { parseItem, template } from '../src/core/parse.ts'
import type { Dataset } from '../src/core/types.ts'
import { pageOf } from '../src/core/pages.ts'
import { choiceStats, siteIds, withChoice } from '../src/data/trade-choices.ts'
import { lineStats, skillStats } from '../src/data/trade-lines.ts'
import { MAX_URL, tradeUrl } from '../src/main/site.ts'
import * as S from './samples.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset
const read = (t: string) => { const p = parseItem(ds, t); assert.ok(p.ok); return p.item }
const FORM: Form = { league: 'Standard', scope: 'class', rarity: 'any', corrupted: false }
interface Q { query: { status: object; name?: string; type?: string; stats: { type: string; value?: { min: number }; filters: { id: string; value?: { min?: number; max?: number } }[] }[]; filters: Record<string, { filters: Record<string, unknown> }> } }
const ask = (text: string, e: (r: Row[]) => Record<string, Edit>, f: Partial<Form> = {}) => { const it = read(text), rows = marketRows(ds, it), q = JSON.parse(JSON.stringify(buildQuery(it, rows, e(rows), { ...FORM, ...f }))) as Q; return { rows, q: q.query, ids: q.query.stats.flatMap((s) => s.filters) } }
const on = (min = true) => (rows: Row[]): Record<string, Edit> => Object.fromEntries(rows.map((r) => [r.id, { on: true, min: min && r.value !== null ? String(r.value) : '', max: '' }]))
const wide = (rows: Row[]) => presetEdits(rows, 'wide', 10, () => 1)
const ALL = Object.entries(S).filter(([n]) => n !== 'TURKISH' && n !== 'TIME_LOST') as [string, string][]

test('arama: seçilen her satır siteye giden aramada vardır; sayılan grup en az satır sayısı kadar eşleşme ister', () => {
  for (const [name, text] of ALL) for (const loose of [false, true]) {
    const { rows, q, ids } = ask(text, on(), loose ? { fractured: true } : {}), seen = new Set(ids.map((f) => f.id)), groups = q.stats.filter((s) => s.type === 'count')
    for (const r of rows.filter((x) => !x.path)) assert.ok((loose ? r.any : r.ids).some((id) => seen.has(id)) || [...seen].some((id) => id.startsWith('pseudo.pseudo_total_')), `${name}: "${r.label}" aranmıyor`)
    for (const r of rows.filter((x) => x.path)) assert.ok(q.filters[r.path![0]]?.filters[r.path![1]], `${name}: ${r.id}`)
    const single = q.stats.filter((s) => s.type === 'and').flatMap((s) => s.filters).length
    assert.equal(single + (groups[0]?.value?.min ?? 0), chosenRows(rows, on()(rows)).filter((x) => !x.row.path).length, `${name}: satır sayısı (aynı satır iki moddaysa toplamı bir kez)`); assert.ok(groups.length <= 1)
  }
})
test("arama: Screamcatcher'ın her satırı tek filtreyle aranır; rün ve yetenek de seçilebilir", () => {
  const { rows, ids, q } = ask(S.SCREAM, on(), { corrupted: true }), of = (x: RegExp) => { const r = rows.find((y) => x.test(y.label)); assert.ok(r, String(x)); return ids.find((f) => r.ids.includes(f.id)) }
  assert.deepEqual(q.stats.map((s) => s.type), ['and']); assert.equal(ids.length, rows.filter((r) => !r.path).length)
  assert.deepEqual(of(/more Spell Damage/), { id: 'explicit.stat_2886964002', value: { min: 97 } }, "staff'ın kendi filtresi")
  assert.deepEqual(of(/Critical Hit Chance for Spells/), { id: 'rune.stat_737908626', value: { min: 24 } }); assert.deepEqual(of(/Level of all Spell Skills/), { id: 'rune.stat_124131830', value: { min: 1 } })
  assert.deepEqual([of(/Unleash/), of(/Level 19 Eternal Screams/)], [{ id: 'skill.unleash', value: { min: 19 } }, { id: 'skill.eternal_screams', value: { min: 19 } }])
  assert.equal(q.name, 'Screamcatcher'); assert.deepEqual(q.filters.misc_filters, { filters: { corrupted: { option: 'true' } } })
})
test('arama: unique\'te yalnızca değeri değişen satırlar açık gelir, pay aralığın yüzdesidir; kusursuz değer olduğu gibi kalır', () => {
  const rows = marketRows(ds, read(S.SCREAM)), e = wide(rows), open = rows.filter((r) => e[r.id]!.on)
  assert.deepEqual(open.map((r) => [headOf(r), e[r.id]!.min]), [['more Spell Damage', '95'], ['Slow Magnitude', '20']])
  assert.ok(rows.find((r) => /Intelligence/.test(r.label))!.fixed)
  assert.equal(loosened({ value: 100, span: [80, 100] }, 10), '100'); assert.equal(loosened({ value: 81, span: [80, 100] }, 10), '80'); assert.equal(loosened({ value: 1.5, span: [1, 2] }, 10), '1.4'); assert.equal(loosened({ value: 19, mark: 'skill' }, 50), '19'); assert.equal(loosened({ value: 50 }, 10), '45')
  const plain = marketRows(ds, read(S.SCREAM.replace(/\(\d+-\d+\)/g, '').replace(/^\{.*\r?\n/gm, ''))), p = wide(plain)
  assert.ok(plain.some((r) => r.mod?.kind === 'unique' && p[r.id]!.on), 'aralıksız kopyada da boş başlamaz'); assert.ok(!plain.some((r) => r.fixed), 'aralık yazmıyorsa hiçbir satıra sabit denmez')
})
test('arama: rünler, implicit ve yetenek kendiliğinden açılmaz', () => {
  for (const [name, text] of ALL) { const rows = marketRows(ds, read(text)), e = wide(rows); assert.ok(!rows.some((r) => ['rune', 'implicit', 'skill'].includes(r.mark ?? '') && e[r.id]!.on), name) }
})
test('arama: Mirrored, Fractured ve Sanctified düğmeleri; craft edilen itemde Mirrored baştan istenmez', () => {
  const misc = (f: Partial<Form>) => ask(S.WAND_REAL, wide, f).q.filters.misc_filters!.filters, no = { option: 'false' }, yes = { option: 'true' }, wand = read(S.WAND_REAL)
  assert.deepEqual(misc(marksOf(wand, false)), { mirrored: no, corrupted: no }); assert.deepEqual(misc({}), { corrupted: no }); assert.deepEqual(misc({ mirrored: null, fractured: false, sanctified: false }), { fractured_item: no, sanctified: no, corrupted: no })
  assert.deepEqual(misc({ mirrored: true, fractured: true }), { mirrored: yes, fractured_item: yes, corrupted: no })
  assert.deepEqual([misc({ sanctified: true }), misc({ sanctified: true, corrupted: true })], [{ sanctified: yes }, { sanctified: yes, corrupted: yes }], 'Sanctified aranırken "Corrupted değil" ayrıca gönderilmez')
  // Birebir: item neyse o; benzer arama bunları şart koşmaz
  const is = { ...wand, mirrored: true, sanctified: true, mods: wand.mods.map((m, i) => ({ ...m, fractured: i === 0 })) }
  assert.deepEqual([marksOf(is, true), marksOf(is, false)], [{ mirrored: true, fractured: true, sanctified: true, twice: null, cultivated: null, unrevealed: null, foreseeing: null }, { mirrored: null, fractured: null, sanctified: null, twice: null, cultivated: null, unrevealed: null, foreseeing: null }])
  assert.deepEqual([marksOf(read(S.UNIQUE), true), marksOf(read(S.RING_NORMAL), true)].map((x) => marks.map((m) => x[m])), [marks.map(() => null), marks.map(() => null)])
  // Fractured istenince kilitli mod seçilenlerden biri olabilir: her modun fractured hali de kabul edilir, desecrated hali edilmez
  const loose = ask(S.WAND_REAL, on(), { fractured: true }), plain = ask(S.WAND_REAL, on()), kinds = (a: typeof loose) => new Set(a.ids.map((x) => x.id.split('.')[0]))
  assert.ok(kinds(loose).has('fractured') && !kinds(loose).has('desecrated') && !kinds(plain).has('fractured')); assert.equal(loose.q.stats.length, 1); assert.equal(loose.q.stats[0]!.type, 'count')
  const own = read(S.RING_RARE), rows = marketRows(ds, own), text = (f: Partial<Form>) => JSON.stringify((buildQuery(own, rows, on()(rows), { ...FORM, ...f }) as Q).query.stats)
  assert.ok(own.mods.some((m) => m.fractured)); assert.equal(text({ fractured: true }), text({}).replace('pseudo.pseudo_total_fire_resistance', 'fractured.stat_3372524247'), 'kendi modu zaten fractured: o mod aranır')
})
test('Wiki ve PoE2DB sayfaları: adres itemin İngilizce adından, başka bir yere çıkamaz', () => {
  assert.deepEqual([pageOf('wiki', "Alpha's Howl", 'en'), pageOf('db', "Alpha's Howl", 'en'), pageOf('db', "Alpha's Howl", 'tr')], ["https://www.poe2wiki.net/wiki/Alpha's_Howl", 'https://poe2db.tw/us/Alphas_Howl', 'https://poe2db.tw/tr/Alphas_Howl'])
  assert.deepEqual([pageOf('db', 'Mjölner', 'en'), pageOf('db', 'Waystone (Tier 15)', 'en'), pageOf('wiki', 'Two-Stone Ring', 'tr')], ['https://poe2db.tw/us/Mj%C3%B6lner', 'https://poe2db.tw/us/Waystone_(Tier_15)', 'https://www.poe2wiki.net/wiki/Two-Stone_Ring'])
  assert.deepEqual([pageOf('mods', 'Wands', 'en'), pageOf('mods', 'Wands', 'tr'), pageOf('mods', 'Waystones_top_tier', 'en')], ['https://poe2db.tw/us/Wands#ModifiersCalc', 'https://poe2db.tw/tr/Wands#ModifiersCalc', 'https://poe2db.tw/us/Waystones_top_tier']) // the pages of Waystones have no such list
  for (const bad of ['../../x', '//evil.example', '@evil.example/x', 'a?b#c', '\\\\evil', 'x\ny']) for (const s of ['wiki', 'db', 'mods'] as const) { const u = new URL(pageOf(s, bad, 'en')); assert.deepEqual([u.protocol, u.host, u.search, u.hash, u.username, u.pathname.split('/').length], ['https:', s === 'wiki' ? 'www.poe2wiki.net' : 'poe2db.tw', '', s === 'mods' ? '#ModifiersCalc' : '', '', 3], bad) }
})
test('arama: aynı yazılı satırda sitenin o item türü için tuttuğu filtre seçilir, hiçbir satır karşılıksız kalmaz', () => {
  const uniq = (cls: string, base: string, line: string) => marketRows(ds, read(['Item Class: ' + cls, 'Rarity: Unique', 'Deneme', base, '--------', 'Item Level: 80', '--------', '{ Unique Modifier }', line].join('\r\n'))).find((r) => r.mod?.kind === 'unique')?.ids
  const speed = '12(10-15)% increased Attack Speed', es = '+40(30-50) to maximum Energy Shield', slots = 'Has 3(1-3) Charm Slots'
  assert.deepEqual([uniq('Bows', 'Heavy Bow', speed), uniq('Rings', 'Gold Ring', speed)], [['explicit.stat_210067635'], ['explicit.stat_681332047']])
  assert.deepEqual([uniq('Body Armours', 'Vile Robe', es), uniq('Rings', 'Gold Ring', es)], [['explicit.stat_4052037485'], ['explicit.stat_3489782002']])
  assert.deepEqual([uniq('Belts', 'Heavy Belt', slots), uniq('Wands', 'Attuned Wand', '90(80-100)% more Spell Damage')], [['explicit.stat_2582079000'], ['explicit.stat_586295982']])
  assert.equal(uniq('Rings', 'Gold Ring', '90(80-100)% more Spell Damage')?.length, 3, 'türü bilinmeyende üçü birden sorulur')
})
test('tek ilanı sitede açma: aynı satıcının iki benzer itemi birbirinden ayrılır', () => {
  const staff = (int: number, more: object = {}) => readListing({ id: 'a', listing: { price: { amount: 2, currency: 'divine' }, account: { name: 'Deneme#0000' } }, item: { name: 'Screamcatcher', baseType: 'Roaring Staff', rarity: 'Unique', ilvl: 75, corrupted: true, sockets: [{}, {}], properties: [{ name: '[Quality]', values: [['+20%', 1]] }],
    grantedSkills: [{ values: [['Level 20 Unleash', 25]] }], runeMods: [{ description: '60% increased [Spell] Damage', hash: 'stat.rune.stat_2974417149' }],
    explicitMods: [{ description: '97% more [Spell] Damage', hash: 'stat.explicit.stat_2886964002' }, { description: `+${int} to [Intelligence]`, hash: 'stat.explicit.stat_328541901' }, { description: 'Deal no [ElementalDamage|Elemental Damage]', hash: 'stat.explicit.stat_1' }], ...more } }) as Listing
  const q = (l: Listing) => (listingQuery(ds, l) as unknown as { query: { name?: string; type: string; status: object; stats: { filters: { id: string; value?: object }[] }[]; filters: Record<string, { filters: object }> } }).query, same = (n: number) => ({ min: n, max: n })
  const a = q(staff(30)), b = q(staff(29)), of = (x: typeof a, id: string) => x.stats[0]!.filters.find((f) => f.id === id)?.value
  assert.deepEqual([a.name, a.type, a.status], ['Screamcatcher', 'Roaring Staff', { option: 'any' }])
  assert.deepEqual(a.filters, { trade_filters: { filters: { account: { input: 'Deneme#0000' } } }, type_filters: { filters: { ilvl: same(75), quality: same(20) } }, equipment_filters: { filters: { rune_sockets: same(2) } }, misc_filters: { filters: { corrupted: { option: 'true' } } } })
  assert.deepEqual([of(a, 'explicit.stat_328541901'), of(b, 'explicit.stat_328541901'), of(a, 'explicit.stat_2886964002')], [same(30), same(29), same(97)])
  assert.ok(a.stats[0]!.filters.some((f) => f.id === 'rune.stat_2974417149' && !f.value), 'rünün kendisi sorulur, sayısı sorulmaz'); assert.ok(!of(a, 'explicit.stat_1') && !a.stats[0]!.filters.some((f) => f.id === 'explicit.stat_1'), 'her kopyada aynı olan satır sorulmaz')
  assert.ok(a.stats[0]!.filters.some((f) => /^skill\./.test(f.id) && JSON.stringify(f.value) === JSON.stringify(same(20))))
})
test('tek ilanı sitede açma: gem kendi seviyesi ve support gem socketleriyle aranır, rün socketiyle değil', () => {
  const l = (more: object) => readListing({ id: 'a', listing: { account: { name: 'Deneme#0000' } }, item: { name: '', typeLine: 'Explosive Shot', baseType: 'Explosive Shot', ilvl: 0, properties: [{ name: 'Level', values: [['14', 0]] }, { name: '[Quality]', values: [['+8%', 1]] }], ...more } }) as Listing
  const same = (n: number) => ({ min: n, max: n })
  for (const x of [l({ sockets: Array(5).fill({}) }), l({ gemSockets: Array(5).fill('W') })]) {
    assert.equal(x.sockets, 5)
    assert.deepEqual((listingQuery(ds, x) as unknown as { query: { filters: object } }).query.filters, { trade_filters: { filters: { account: { input: 'Deneme#0000' } } }, type_filters: { filters: { quality: same(8) } }, misc_filters: { filters: { gem_level: same(14), gem_sockets: same(5), corrupted: { option: 'false' } } } })
  }
  // Yamayla gelen, verinin henüz tanımadığı bir silah gem sayılmaz
  const fresh = (listingQuery(ds, l({ typeLine: 'Yeni Kılıç', baseType: 'Yeni Kılıç', rarity: 'Rare', ilvl: 80, sockets: [{}, {}] })) as unknown as { query: { filters: Record<string, { filters: object }> } }).query.filters
  assert.deepEqual([fresh.equipment_filters, fresh.misc_filters], [{ filters: { rune_sockets: same(2) } }, { filters: { corrupted: { option: 'false' } } }])
  assert.deepEqual([l({ gemSockets: ['W', 'W'], sockets: Array(5).fill({}) }).sockets, l({ frameTypeId: 'Gem', sockets: [{}, {}, {}] }).gem], [2, true])
})
test('tek ilanı sitede açma: işaretler sitenin yazdığı gibi, adres tarayıcıya sığar', () => {
  const l = (mods: [string, string][], more: object = {}, props: object[] = []) => readListing({ id: 'a', listing: { account: { name: 'Uzunca bir satıcı adı#0000' } }, item: { name: 'Doom Song', baseType: 'Gold Ring', rarity: 'Rare', ilvl: 80, properties: props, explicitMods: mods.map(([description, n]) => ({ description, hash: `stat.explicit.stat_${n}` })), ...more } }) as Listing
  const values = (x: Listing) => (listingQuery(ds, x) as unknown as Q).query.stats[0]!.filters.map((f) => (f as { value?: { min: number; max: number } }).value)
  const red = ds.mods.flatMap((m) => m.x.split('\n').map((x, i) => [x, m.h?.[i] ?? 0] as const)).find(([x, h]) => h < 0 && /^\(\d+-\d+\)% reduced /.test(x))!
  assert.deepEqual(values(l([['-28% to [Resistances|Fire Resistance]', '3372524247'], ['Adds 5 to 12 [Fire] Damage to [Attack|Attacks]', '1573130764'], ['Regenerate 3.4 [Life] per second', '3325883026'], [red[0].replace(/\(\d+-\d+\)/, '25'), String(-red[1])]])), [{ min: -28, max: -28 }, { min: 8.5, max: 8.5 }, { min: 3.35, max: 3.45 }, { min: -25, max: -25 }])
  assert.deepEqual(values(l([['17% reduced [Flask] [Charges] used', '644456512']])), [{ min: 17, max: 17 }], 'adı "reduced" olan filtre')
  assert.deepEqual(values(l([['+30 to [Intelligence]', '328541901']], {}, [{ name: '[Quality] ([Attack] Modifiers)', values: [['+20%', 1]] }])), [undefined], 'katalizörlü itemde sayı sorulmaz')
  const many = l(Array.from({ length: 16 }, (_, i): [string, string] => [`+${i + 10} to [Intelligence]`, `32854190${i}`]), { name: 'Uzun Bir İsim', sockets: [{}, {}, {}], corrupted: true, duplicated: true })
  assert.ok(tradeUrl('Runes of Aldur', listingQuery(ds, many) as Q).length <= MAX_URL)
})
test('tablo sütunu: ilanın değeri doğru satırdan okunur; rünün satırı modla karışmaz', () => {
  const it = read(S.SCREAM), rows = marketRows(ds, it), row = (x: RegExp) => rows.find((r) => x.test(r.label))!
  const l = readListing({ id: 'a', listing: { price: { amount: 2, currency: 'divine' }, account: { name: 'Deneme#0000' }, fee: 1 }, item: { name: 'Screamcatcher', baseType: 'Roaring Staff', rarity: 'Unique', ilvl: 70, corrupted: true, sockets: [{}, {}], runeMods: [{ description: '30% increased [CriticalHit|Critical Hit] Chance for Spells', hash: 'stat.rune.stat_737908626' }],
    grantedSkills: [{ values: [['Level 18 Unleash', 25]] }], explicitMods: [{ description: '71% more [Spell] Damage', hash: 'stat.explicit.stat_2886964002', mods: [{ magnitudes: [{ min: '80', max: '100' }] }] }, { description: '9% increased [CriticalHit|Critical Hit] Chance for Spells', hash: 'stat.explicit.stat_737908626', mods: [{}] }, { description: 'x', hash: 'y', mods: [{}, {}] }] } }) as Listing
  assert.deepEqual([row(/more Spell/), row(/for Spells/), row(/Unleash/), row(/Slow/), row(/Item Level/), row(/^Sockets/)].map((r) => valueIn(l, r)), [71, 30, 18, null, 70, 2])
  assert.deepEqual([headOf(row(/for Spells/)), headOf(row(/Unleash/)), headOf(row(/all Spell Skills/))], ['Critical Hit Chance for Spells', 'Unleash', 'Level of all Spell Skills'])
  assert.deepEqual(l.mods.filter((m) => m.kind === 'explicit').map((m) => m.range), [['80–100'], undefined, undefined])
  const mine = paperOf(it, rows, () => null, []), g = gaps(l, mine).mods, by = (x: RegExp) => g.get(l.mods.find((m) => x.test(m.text))!)
  assert.deepEqual([by(/more Spell/)?.by, by(/30%/)?.by, by(/9%/)], [-26, 6, undefined])
  assert.equal(numberIn('5% increased Attack Speed per 20 Dexterity'), 5); assert.equal(numberIn('Adds 5 to 12 Fire Damage'), 8.5); assert.equal(numberIn('Deal no Elemental Damage'), null)
})
const rare = (cls: string, base: string, ...mods: string[]) => ['Item Class: ' + cls, 'Rarity: Rare', 'Doom Shell', base, '--------', 'Item Level: 82', '--------', ...mods].join('\r\n')
const CUIRASS = rare('Body Armours', 'Rusted Cuirass', '{ Prefix Modifier "Crocodile\'s" }', '41(39-42)% increased Armour', '+46(42-49) to maximum Life', '{ Prefix Modifier "Rotund" }', '+110(100-119) to maximum Life', '{ Suffix Modifier "of the Kiln" }', '+43(41-45)% to Fire Resistance')
test('aynı satırı veren iki mod: sitede toplamı tek satırdır, o toplam aranır ve ilanla o karşılaştırılır', () => {
  const life = (p: 'quick' | 'wide', worth: (r: Row) => number) => ask(CUIRASS, (rows) => presetEdits(rows, p, 10, worth)).ids.find((x) => x.id.endsWith('stat_3299347043'))?.value?.min
  // Uygulama ikisinden hangisini değerli bulursa bulsun
  for (const best of ['+46', '+110']) assert.deepEqual([life('quick', (r) => (r.label.startsWith(best) ? 2 : 0)), life('wide', (r) => (r.label.startsWith(best) ? 2 : 0))], [156, 141], best)
  const it = read(CUIRASS), rows = marketRows(ds, it), one = rows.find((r) => r.label.startsWith('+46'))!, all = presetEdits(rows, 'quick', 0, () => 2)
  assert.equal(twinsOf(rows, one).length, 2); assert.ok(chosenRows(rows, off(rows, all, one)).every((x) => !/maximum Life/.test(x.row.label)), 'biri kapanınca ikisi de kapanır')
  const l = readListing({ id: 'a', listing: { price: { amount: 1, currency: 'exalted' }, account: { name: 'Deneme#0000' } }, item: { name: 'Doom Shell', baseType: 'Rusted Cuirass', rarity: 'Rare', ilvl: 82, explicitMods: [['41% increased [Armour]', '1062208444'], ['+150 to maximum Life', '3299347043']].map(([description, n]) => ({ description, hash: `stat.explicit.stat_${n}`, mods: [{}] })) } }) as Listing, mine = paperOf(it, rows, () => null, [])
  assert.deepEqual([...gaps(mine, l).mods].map(([m, g]) => [m.text, g.by]), [['41% increased Armour', 0], ['+46 to maximum Life', 6]]); assert.deepEqual([...gaps(l, mine).mods.values()].map((g) => g.by), [0, -6])
})
test('aynı filtreyi biri artıran, biri azaltan iki mod: sitedeki sayı farklarıdır', () => {
  const text = rare('Jewels', 'Time-Lost Ruby', '{ Prefix Modifier "a" }', '16(15-25)% increased Effect of Small Passive Skills in Radius', '{ Prefix Modifier "b" }', 'Upgrades Radius to Large', '25% reduced Effect of Small Passive Skills in Radius'), { ids, rows } = ask(text, (r) => presetEdits(r, 'quick', 0, () => 2)), f = ids.filter((x) => x.id.endsWith('stat_1060572482'))
  assert.equal(rows.filter((r) => r.ids[0]?.endsWith('stat_1060572482')).length, 2); assert.deepEqual(f.map((x) => x.value), [{ min: -9 }])
})
test('Fractured itemi Birebir ararken kilitli modun kendisi aranır, toplamı değil', () => {
  const fire = (f: Partial<Form>) => ask(S.RING_RARE, on(), f).ids.map((x) => x.id).filter((x) => /fire_resistance|3372524247/.test(x))
  assert.deepEqual([fire({ fractured: true }), fire({})], [['fractured.stat_3372524247'], ['pseudo.pseudo_total_fire_resistance']])
})
test('site filtreleri: rün satırlarının ve yeteneklerin karşılığı bilinir', () => {
  assert.deepEqual([skillStats('Unleash'), skillStats('Azmerian Wolf'), skillStats('Yok Böyle Yetenek')], [['skill.unleash'], ['skill.summon_azmerian_wolf'], []])
  assert.deepEqual(lineStats('yok', 'rune'), []); assert.deepEqual(lineStats('¤ to level of all spell skills', 'implicit'), [])
})

test('çok sayılı satır: sitenin sorduğu sayı aranır, ilandan da aynı sayı okunur', () => {
  const both = (line: string, plain: string, want: number) => {
    const r = marketRows(ds, read(`Item Class: Wands\nRarity: Unique\nAdonia's Ego\nSiphoning Wand\n--------\nItem Level: 82\n--------\n{ Unique Modifier }\n${line}`)).find((x) => x.id === 'u0:0')!
    assert.equal(r.value, want, line); assert.equal(numberIn(plain), want, plain)
    return r
  }
  both('8(5-10)% increased Attack Speed per 20 Dexterity', '8% increased Attack Speed per 20 Dexterity', 8)
  both('Drop Ignited Ground while moving, which lasts 8 seconds and Ignites as though dealing Fire Damage equal to 12(10-15)% of your maximum Life', 'Drop Ignited Ground while moving, which lasts 8 seconds and Ignites as though dealing Fire Damage equal to 12% of your maximum Life', 12)
  both('Adds 1 to 5(4-6) Lightning Damage to Attacks', 'Adds 1 to 5 Lightning Damage to Attacks', 3)
  // The site keeps "-1" as a negative number, and +1 is better than -1: the value keeps its sign
  const r = both('-1(-1-+1) to Maximum Power Charges', '-1 to Maximum Power Charges', -1), up = both('+1(-1-1) to Maximum Power Charges', '+1 to Maximum Power Charges', 1)
  assert.deepEqual([r.flip, r.span, up.flip, up.span], [false, [-1, 1], false, [-1, 1]])
  const l = (text: string) => ({ ilvl: 82, sockets: 1, props: [], mods: [{ text, kind: 'explicit' as const, tier: null, stat: r.ids[0]! }] })
  assert.deepEqual([valueIn(l('-1 to Maximum Power Charges'), r), valueIn(l('+1 to Maximum Power Charges'), r), valueIn(l('-1 to Maximum Power Charges'), up)], [-1, 1, -1])
})
test('sıfırı geçen aralık ("-28(-40-+40)%") her itemde okunur: satır işaretiyle aranır, toplam dirençten düşer', () => {
  const head = "Item Class: Rings\nRarity: Unique\nVentor's Gamble\nGold Ring\n--------\nItem Level: 80\n--------\n", lines = ['+0(0-80) to maximum Life', '16(-25-+25)% increased Rarity of Items found', '9(25--25)% reduced Rarity of Items found', '-28(-40-+40)% to Fire Resistance', '+32(-40-+40)% to Cold Resistance']
  const rows = marketRows(ds, read(head + lines.map((l) => `{ Unique Modifier }\n${l}`).join('\n'))), mods = rows.filter((r) => r.kind === 'mod'), wide = presetEdits(rows, 'wide', 10, () => 1)
  assert.deepEqual(mods.map((r) => [r.label, r.value, r.span]), [['+0 to maximum Life', 0, [0, 80]], ['16% increased Rarity of Items found', 16, [-25, 25]], ['9% reduced Rarity of Items found', 9, [-25, 25]], ['-28% to Fire Resistance', -28, [-40, 40]], ['+32% to Cold Resistance', 32, [-40, 40]]])
  // Less rarity is worse, so the search asks for at most that much less; the site gets it as "at least -14"
  assert.deepEqual(mods.map((r) => [wide[r.id]!.min, wide[r.id]!.max]), [['0', ''], ['11', ''], ['', '14'], ['-36', ''], ['24', '']])
  const asked = (buildQuery(read(head), mods, Object.fromEntries(mods.map((r) => [r.id, { ...wide[r.id]!, on: true }])), FORM) as { query: { stats: { filters: { value?: object }[] }[] } }).query.stats[0]!.filters.map((f) => JSON.stringify(f.value))
  assert.deepEqual([...new Set(asked)], ['{"min":0}', '{"min":11}', '{"min":-14}', '{"min":-36}', '{"min":24}']); assert.equal(rows.find((r) => r.id === 'res')!.value, 4)
})
test('eksi değer: istenen yönde aranır', () => {
  const ask = (line: string, opposite = false) => { const rows = marketRows(ds, read(`Item Class: Rings\nRarity: Unique\nVentor's Gamble\nGold Ring\n--------\nItem Level: 80\n--------\n{ Unique Modifier }\n${line}`)), r = rows.find((x) => x.id === 'u0:0')!; assert.ok(r, line); const e = presetEdits(rows, 'quick', 0, () => 1)[r.id]!; return (buildQuery(read('Item Class: Rings\nRarity: Rare\nA\nGold Ring\n--------\nItem Level: 80\n--------\n'), [r], { [r.id]: { ...e, on: true } }, FORM) as { query: { stats: { filters: { value?: object }[] }[] } }).query.stats[0]!.filters[0]!.value }
  assert.deepEqual(ask('-12(-15--10)% to Fire Resistance'), { min: -12 }, 'daha az eksi daha iyidir')
  assert.deepEqual(ask('-40(-60--30) Physical Damage taken from Attack Hits'), { max: -40 }, 'alınan hasarda çok eksi iyidir')
  assert.deepEqual(ask('20(30-10)% reduced Attribute Requirements'), { max: -20 })
})
test('sitenin cevabındaki rün ve yetenek satırı, aranan satırla eşleşir', () => {
  const l = readListing({ id: 'a', listing: { account: { name: 'Deneme#1' } }, item: { rarity: 'Unique', name: 'Screamcatcher', baseType: 'Roaring Staff', ilvl: 80,
    grantedSkills: [{ name: 'Grants Skill', values: [['Level 18 Unleash', 25]], displayMode: 0 }],
    runeMods: [{ description: '30% increased Critical Hit Chance for [Spell|Spells]', domain: 'rune', hash: 'stat.rune.stat_737908626' }] } })!
  const rows = marketRows(ds, read(S.SCREAM)), of = (x: RegExp) => valueIn(l, rows.find((r) => x.test(r.label))!)
  assert.deepEqual([of(/Unleash/), of(/for Spells/), of(/Eternal Screams$/), of(/more Spell Damage/)], [18, 30, null, null])
})

const uniq = (name: string, base: string, cls: string, lines: string[]) => { const r = parseItem(ds, `Item Class: ${cls}\nRarity: Unique\n${name}\n${base}\n--------\nItem Level: 80\n--------\n${lines.map((l) => `{ Unique Modifier }\n${l}`).join('\n')}\n`); assert.ok(r.ok); return r.item }
const EFFECT = "All Mage's Legacies have 36(25-50)% increased effect per duplicate Mage's Legacy you have"
test('Mageblood: aynı Legacy kaç taneyse siteye o sayı gider (19 Aralık 2026 ekran görüntüsü)', () => {
  // Oyun seçilen kelimenin arkasına "(...)" yazar; eski kopyalarda "(Amethyst-Topaz)"
  for (const tail of ['(...) — Unscalable Value', '(Amethyst-Topaz) — Unscalable Value', '']) {
    const item = uniq('Mageblood', 'Utility Belt', 'Belts', [...['Topaz', 'Sulphur', 'Sulphur', 'Sulphur'].map((n) => `Legacy of ${n}${tail}`), EFFECT]), rows = marketRows(ds, item), edits = presetEdits(rows, 'wide', 20, () => 1)
    const legacies = rows.filter((r) => r.copies); assert.deepEqual(legacies.map((r) => [r.label, r.value, r.copies!.length, edits[r.id]!.on, edits[r.id]!.min]), [['Legacy of Topaz', 1, 1, false, '1'], ['Legacy of Sulphur', 3, 3, true, '3']], tail)
    const sent = (e: typeof edits) => JSON.stringify((buildQuery(item, rows, e, FORM).query as { stats: { type: string; filters: { id: string }[] }[] }).stats.map((s) => [s.type, s.filters.filter((f) => f.id.includes('264262054'))]))
    assert.equal(sent(edits), '[["and",[{"id":"explicit.stat_264262054|13","value":{"min":3}}]]]')
    edits[legacies[0]!.id]!.on = true; edits[legacies[1]!.id]!.min = '2'; assert.equal(sent(edits), '[["and",[{"id":"explicit.stat_264262054|14","value":{"min":1}},{"id":"explicit.stat_264262054|13","value":{"min":2}}]]]')
    const mine = paperOf(item, rows, () => null, []).mods.filter((m) => m.text === 'Legacy of Sulphur'); assert.deepEqual(mine.map((m) => m.stat), Array(3).fill('explicit.stat_264262054|13'))
    const l = { ilvl: 80, sockets: 0, props: [], mods: ['Sulphur', 'Sulphur', 'Topaz', 'Gold'].map((n) => ({ text: `Legacy of ${n}`, kind: 'explicit' as const, tier: null, stat: siteIds('explicit', 264262054, `legacy of ${n.toLowerCase()}`)[0]! })) }
    assert.deepEqual(legacies.map((r) => valueIn(l, r)), [1, 2])
  }
  const four = marketRows(ds, uniq('Mageblood', 'Utility Belt', 'Belts', ['Topaz', 'Gold', 'Jade', 'Ruby'].map((n) => `Legacy of ${n}(...)`))); const e = presetEdits(four, 'quick', 0, () => 1)
  assert.deepEqual(four.filter((r) => r.copies).map((r) => e[r.id]!.on), [false, false, false, false], 'hepsi farklıysa seçmek kullanıcıya kalır')
})
test('seçenekli süzgeçler: siteye her zaman seçeneğiyle gider, sitede yoksa hiç gitmez', () => {
  const one = (name: string, lines: string[]) => marketRows(ds, uniq(name, 'Diamond', 'Jewels', lines)).filter((r) => r.kind === 'mod').map((r) => r.ids)
  assert.deepEqual(one('Megalomaniac', ['Allocates Repulsion — Unscalable Value', 'Allocates Javelin']), [['explicit.stat_2954116742|10029'], ['explicit.stat_2954116742|10265']])
  assert.deepEqual(one('From Nothing', ['Passives in Radius of Unwavering Stance can be Allocated\nwithout being connected to your tree']), [['explicit.stat_2422708892|14540']])
  assert.deepEqual([siteIds('explicit', 264262054, 'legacy of nothing'), siteIds('implicit', 264262054, 'legacy of gold'), siteIds('implicit', 462041840, 'x'), choiceStats('legacy of gold', 'implicit')], [[], [], ['implicit.stat_462041840'], []])
  assert.deepEqual([withChoice('explicit.stat_264262054', 'legacy of sulphur'), withChoice('explicit.stat_264262054|13', 'legacy of sulphur'), withChoice('explicit.stat_264262054', 'yok'), withChoice('explicit.stat_3299347043', 'x')], ['explicit.stat_264262054|13', 'explicit.stat_264262054|13', 'explicit.stat_264262054', 'explicit.stat_3299347043'])
  // Listedeki hiçbir seçenekli süzgeç, seçeneksiz haliyle aramaya giremez
  const choice = [264262054, 448592698, 2422708892, 2954116742, 3642528642, 3831171903, 3891355829]; for (const m of ds.mods) m.x.split('\n').forEach((l, i) => { const h = Math.abs(m.h?.[i] ?? 0); if (choice.includes(h)) for (const id of siteIds('explicit', h, template(l))) assert.match(id, /\|\d+$/) })
})
test('arama: Twice Corrupted ve Cultivated yalnızca Corrupted aranırken sorulur; ilandan anlaşılmadığı için iki yanıtı da siteye sorulur', () => {
  const misc = (f: Partial<Form>) => ask(S.WAND_REAL, wide, f).q.filters.misc_filters!.filters, no = { option: 'false' }, yes = { option: 'true' }
  assert.deepEqual(misc({ corrupted: true, twice: true }), { twice_corrupted: yes, corrupted: yes }); assert.deepEqual(misc({ corrupted: true, twice: false, cultivated: true }), { twice_corrupted: no, mutated: yes, corrupted: yes })
  assert.deepEqual(misc({ twice: true, cultivated: false }), { corrupted: no }, 'Corrupted olmayan ikinci kez corrupt edilmiş olamaz')
  const once = read(`${S.WAND_REAL.trimEnd()}\n--------\nCorrupted`), two = read(`${S.WAND_REAL.trimEnd()}\n--------\nTwice Corrupted`)
  assert.deepEqual([once.corrupted, once.twice, two.corrupted, two.twice], [true, false, true, true]); assert.deepEqual([marksOf(two, true).twice, marksOf(two, false).twice, marksOf(once, true).twice], [true, null, null])
  const rows = marketRows(ds, two), e = wide(rows), form: Form = { league: 'Standard', scope: 'class', rarity: 'any', corrupted: true }, sent = askOf(rows, e, form)
  for (const m of ['twice', 'cultivated'] as const) for (const v of [true, false]) assert.equal(covers(sent, askOf(rows, e, { ...form, [m]: v }), rows), false, `${m} ${v}`)
  assert.equal(covers(sent, askOf(rows, e, { ...form, mirrored: false }), rows), true, 'Mirrored ilanda yazar, eldekiler ayıklanır')
})
const BOOT = (body: string, name = 'Test Item\n') => read(`Item Class: Boots\nRarity: Rare\n${name}Rawhide Boots\n--------\n${body}`)
const MOVE = '{ Prefix Modifier "x" (Tier: 1) }\n35% increased Movement Speed'
const send = (item: ReturnType<typeof read>, f: Partial<Form> = {}) => { const rows = marketRows(ds, item), e = wide(rows); return { rows, e, q: (buildQuery(item, rows, e, { league: 'Standard', scope: 'class', rarity: 'any', corrupted: false, ...f }) as { query: { filters: Record<string, { filters: Record<string, object> }> } }).query.filters } }
test('arama: kimliksiz item yalnızca kimliksizlerle ve kendi tier\'ıyla karşılaştırılır', () => {
  const four = BOOT('Item Level: 82\n--------\nUnidentified (Tier 4)', ''), plain = BOOT('Item Level: 82\n--------\nUnidentified', '')
  assert.deepEqual([four.unidentified, four.hiddenTier, plain.unidentified, plain.hiddenTier], [true, 4, true, 0])
  const a = send(four), b = send(plain); assert.deepEqual([a.q.misc_filters!.filters.identified, a.q.misc_filters!.filters.unidentified_tier], [{ option: 'false' }, { min: 4 }]); assert.deepEqual([b.q.misc_filters!.filters.identified, b.q.misc_filters!.filters.unidentified_tier], [{ option: 'false' }, undefined])
  assert.ok(!a.rows.some((r) => r.id.startsWith('empty_')), 'modları bilinmeyen itemde boş yer sayılmaz'); assert.ok(!('identified' in send(BOOT(`Item Level: 82\n--------\n${MOVE}`)).q.misc_filters!.filters))
  // İlanda tier yazmaz: sınır değişince eldekiler elenmez, siteye sorulur
  const form: Form = { league: 'Standard', scope: 'class', rarity: 'any', corrupted: false }, five = { ...a.e, unidentified_tier: { on: true, min: '5', max: '' } }
  assert.equal(covers(askOf(a.rows, a.e, form), askOf(a.rows, five, form), a.rows), false)
})
test('arama: Runic Ward toplamı sorulur, ona giren mod ayrıca sorulmaz', () => {
  const item = BOOT(`Evasion Rating: 200\nRunic Ward: 85\n--------\nItem Level: 82\n--------\n${MOVE}\n{ Prefix Modifier "x" }\n27% increased Runic Ward`), rows = marketRows(ds, item), ward = rows.find((r) => r.id === 'ward')!
  assert.deepEqual([ward.path, ward.value], [['equipment_filters', 'ward'], 85]); assert.equal(valueIn({ ilvl: 80, sockets: 0, props: ['Runic Ward: 90'], mods: [] }, ward), 90)
  const e = wide(rows); assert.equal(e.ward!.on, true); assert.ok(!chosenRows(rows, e).some((x) => /increased Runic Ward/.test(x.row.label)))
})
test('arama: açılmamış mod ve Hinekora\'s Lock; düğmeler itemde varsa anlamlıdır', () => {
  const hidden = BOOT(`Item Level: 82\n--------\n${MOVE}\n{ Unrevealed Desecrated Suffix Modifier }\nUnrevealed Desecrated Suffix Modifier`), forge = BOOT(`Item Level: 82\n--------\n${MOVE}\n{ Forgemark Suffix Modifier }\nForgemark of Something`), lock = BOOT(`Item Level: 82\n--------\n${MOVE}\n--------\nForeseeing`)
  assert.deepEqual([hidden, forge, lock, read(S.RING_UNREVEALED)].map(hasHidden), [true, false, false, true]); assert.deepEqual([marksOf(hidden, true).unrevealed, marksOf(hidden, false).unrevealed, marksOf(lock, true).foreseeing, marksOf(hidden, true).foreseeing], [true, null, true, null])
  assert.deepEqual(send(hidden, { unrevealed: true, foreseeing: false }).q.misc_filters!.filters, { veiled: { option: 'true' }, foreseeing: { option: 'false' }, corrupted: { option: 'false' } })
})
test('Barya, Ultimatum ve Logbook: bölge seviyesi okunur ve aranır', () => {
  const p = parseItem(ds, 'Item Class: Trial Coins\nRarity: Currency\nDjinn Barya\n--------\nArea Level: 75\nNumber of Trials: 4\n--------\nItem Level: 75'); assert.ok(!p.ok); assert.deepEqual([p.area, p.names, p.level], [75, ['Djinn Barya'], undefined])
  const ask = (area: Edit | null) => (plainQuery({ type: 'Djinn Barya', area }) as { query: { filters?: object } }).query.filters
  assert.deepEqual(ask({ on: true, min: '75', max: '' }), { misc_filters: { filters: { area_level: { min: 75 } } } }); assert.equal(ask({ on: false, min: '75', max: '' }), undefined); assert.equal(ask(null), undefined)
})

test('arama birebir başlar: rarity itemdeki gibi, değerler düşürülmez; +2 level arayan +1 bulmaz', () => {
  const of = (rarity: string, base = 'Solar Amulet', cls = 'Amulets') => read([`Item Class: ${cls}`, `Rarity: ${rarity}`, ...(rarity === 'Magic' ? [`Hoarder's ${base} of the Fletcher`] : rarity === 'Normal' ? [base] : ['Doom Shell', base]), '--------', 'Item Level: 81', ...(rarity === 'Normal' ? [] : ['--------', '{ Prefix Modifier "Hoarder\'s" (Tier: 1) }', '17(15-18)% increased Rarity of Items found', '{ Suffix Modifier "of the Fletcher" (Tier: 2) }', '+2 to Level of all Projectile Skills'])].join('\n'))
  const start = (item: ReturnType<typeof read>, margin = 0, only = false) => { const rows = marketRows(ds, item), p = firstWay(item, margin), q = (buildQuery(item, rows, presetEdits(rows, p, margin || 10, () => 2), { league: 'Standard', ...formOf(item, p, only) }) as any).query; return { p, type: q.type, rarity: q.filters.type_filters.filters.rarity.option, ilvl: q.filters.type_filters.filters.ilvl?.min, mins: q.stats[0].filters.map((f: any) => f.value?.min) } }
  assert.deepEqual(start(of('Magic')), { p: 'quick', type: 'Solar Amulet', rarity: 'magic', ilvl: undefined, mins: [17, 2] })
  assert.deepEqual(start(of('Rare')), { p: 'quick', type: undefined, rarity: 'rare', ilvl: undefined, mins: [17, 2] })
  assert.deepEqual(start(of('Normal')), { p: 'base', type: 'Solar Amulet', rarity: 'normal', ilvl: 81, mins: [] }, 'beyaz itemin değeri tabanı ve item level')
  assert.deepEqual([start(of('Magic'), 10), start(of('Normal'), 50).p], [{ p: 'wide', type: undefined, rarity: 'magic', ilvl: undefined, mins: [16, 2] }, 'base'], 'ayardan düşük başlatılırsa da rarity seçili')
  assert.deepEqual([start(of('Magic'), 0, true).type, start(of('Magic'), 0, true).rarity], [undefined, 'magic'], 'tek modun aramasında taban fark etmez')
  const u = read(S.UNIQUE), hidden = read(['Item Class: Rings', 'Rarity: Rare', 'Gold Ring', '--------', 'Item Level: 80', '--------', 'Unidentified'].join('\n')); assert.deepEqual([formOf(u, 'quick').rarity, formOf(u, 'wide').rarity, formOf(hidden, 'wide').rarity, formOf(hidden, 'wide').scope], ['any', 'any', 'rare', 'type'])
})
