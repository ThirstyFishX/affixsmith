import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { commonLines } from '../src/core/compare.ts'
import { adoptNames } from '../src/core/coverage.ts'
import { familyOf } from '../src/core/family.ts'
import type { ListingMod } from '../src/core/listings.ts'
import { buildQuery, familyQuery, marketRows, plainQuery, type Form } from '../src/core/market.ts'
import { parseItem } from '../src/core/parse.ts'
import { readScout, type Quote } from '../src/core/scout.ts'
import type { Dataset } from '../src/core/types.ts'
import { readUniques } from '../src/data/build.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset
const closed = (cls: string, base: string, more = '') => parseItem(ds, `Item Class: ${cls}\nRarity: Unique\n${base}\n--------\n${more}Item Level: 80\n--------\nUnidentified\n`)
const quote = (n: string, b: string): Quote => ({ n, k: 'Unique', p: 5, t: null, q: 1, d: null, b })
const form: Form = { scope: 'class', rarity: 'any', corrupted: false, anyKind: false, league: 'X' }

test('açılmamış unique: taban adı asla unique adı diye aranmaz', () => {
  for (const [cls, base] of [['Amulets', 'Stellar Amulet'], ['Staves', 'Roaring Staff'], ['Jewels', 'Diamond']] as const) {
    const r = closed(cls, base); assert.ok(r.ok && r.item.unidentified, base)
    const { query } = buildQuery(r.item, marketRows(ds, r.item), {}, form) as { query: Record<string, any> }
    assert.equal(query.name, undefined); assert.equal(query.type, base); assert.equal(query.filters.type_filters.filters.rarity.option, 'unique')
  }
  const open = parseItem(ds, 'Item Class: Amulets\nRarity: Unique\nAstramentis\nStellar Amulet\n--------\nItem Level: 80\n--------\n{ Unique Modifier — Attribute }\n+100(80-120) to all Attributes\n'); assert.ok(open.ok)
  assert.equal((buildQuery(open.item, marketRows(ds, open.item), {}, form) as { query: { name?: string } }).query.name, 'Astramentis')
  const plain = (o: Parameters<typeof plainQuery>[0]) => (plainQuery(o) as { query: { name?: string; type?: string } }).query, { name, type } = plain({ type: null, name: 'Beetlebite' })
  assert.deepEqual([name, type], ['Beetlebite', undefined], 'listeden açılan unique yalnızca adıyla aranır'); assert.equal(plain({ type: 'Uncut Skill Gem' }).type, 'Uncut Skill Gem')
  assert.ok(!('name' in (familyQuery('Ring') as { query: object }).query))
})
test('aynı tabandaki bütün uniqueler bulunur: fiyatı olmayan, tabanı yeniden adlandırılan ve yeni çıkan da', () => {
  assert.deepEqual(familyOf(ds, 'Stellar Amulet', []).sort(), ['Astramentis', 'Fellflight', 'Fixation of Yix', "Hinekora's Sight", "Hinekora's Will", 'Strugglescream'])
  // Fiyat kaynağı eski taban adını söylese de oyundaki taban geçerli
  assert.ok(familyOf(ds, 'Plumed Cap', [quote("Alpha's Howl", 'Armoured Cap')]).includes("Alpha's Howl"))
  // Fazla aday zararsız, eksik aday değil: iki tabanı bilinen ikisinde de çıkar
  for (const b of ['Threaded Shoes', 'Velour Shoes']) assert.equal(familyOf(ds, b, [quote('Beetlebite', 'Velour Shoes')]).filter((n) => n === 'Beetlebite').length, 1, b)
  for (const b of ['Ruby', 'Emerald', 'Sapphire']) assert.ok(familyOf(ds, b, []).includes('Grand Spectrum'), b)
  assert.ok(familyOf(ds, 'Stellar Amulet', [quote('Yepyeni', 'Stellar Amulet'), quote('INCOMPLETE', 'Stellar Amulet')]).includes('Yepyeni')); assert.ok(!familyOf(ds, 'Dull Hatchet', [quote('INCOMPLETE', 'Dull Hatchet')]).includes('INCOMPLETE'))
  assert.deepEqual(familyOf(ds, 'Abyss Tablet', [quote('X', 'Abyss Precursor Tablet')]).includes('X'), true); assert.deepEqual(familyOf({}, 'Ring', [quote('Y', 'Ring')]), ['Y'], 'eski veriyle fiyat kaynağına bakılır')
  assert.deepEqual(familyOf(ds, 'Superior Stellar Amulet', []).length, 6)
})
test('veri: her uniquein tabanı oyunda var; tabanı craft edilemeyen de tanınır', () => {
  const all = Object.entries(ds.uniques!); assert.ok(all.flatMap(([, n]) => n).length > 450)
  assert.deepEqual(all.map(([b]) => b).filter((b) => !ds.bases[b]), ['Timeless Jewel'])
  const r = closed('Jewels', 'Timeless Jewel'); assert.ok(!r.ok); assert.equal(r.unknown, 'Timeless Jewel'); assert.equal(familyOf(ds, r.unknown!, []).length, 2)
  const gem = parseItem(ds, 'Item Class: Skill Gems\nRarity: Gem\nX\n--------\nLevel: 1\n'); assert.ok(!gem.ok); assert.equal(gem.unknown, undefined)
})
test('unique listesi: sayfadan okunur; sayfa bozuksa alan hiç yazılmaz, eski veriye uygulamanınki eklenir', () => {
  const row = (n: string, b: string) => `<a href="x"><span class="uniqueName">${n}</span> <span class="uniqueTypeLine">${b}</span></a>`, many = Array.from({ length: 301 }, (_, i) => row(`U${i}`, 'Ring')).join('')
  const { uniques } = readUniques(many + row('Alpha&#39;s Howl', 'Plumed Cap') + row('Grand Spectrum', 'Ruby') + row('U1', 'Ring'))
  assert.deepEqual([uniques!['Plumed Cap'], uniques!.Emerald, uniques!.Ring!.length], [["Alpha's Howl"], ['Grand Spectrum'], 301])
  assert.deepEqual(readUniques('<html>'), {}); assert.deepEqual(readUniques(row('A', 'B')), {})
  const { uniques: _, ...old } = ds; assert.deepEqual((JSON.parse(adoptNames(ds, JSON.stringify(old))) as Dataset).uniques, ds.uniques)
})
test('piyasa: unique resminin yolu adresinden okunur, tuhaf adres yok sayılır', () => {
  const url = (f: string) => `https://web.poecdn.com/gen/image/${Buffer.from(JSON.stringify([25, 14, { f, w: 1 }])).toString('base64url')}/ab/x.png`, item = (i: number, IconUrl: unknown) => ({ ItemId: i, CategoryApiId: 'map', Name: `T${i}`, Type: 'Tablet', CurrentPrice: 1, IconUrl })
  const b = readScout('x', [item(1, url('2DItems/Currency/PrecursorTablets/Unique1')), item(2, url('../../gizli')), item(3, 'https://x/y.png'), item(4, null), ...Array.from({ length: 50 }, (_, i) => item(10 + i, undefined))], { ItemHistories: [] }, Date.now())
  assert.deepEqual(b.quotes.slice(0, 4).map((q) => q.a), ['Currency/PrecursorTablets/Unique1', undefined, undefined, undefined])
})

const mod = (text: string, kind: ListingMod['kind'] = 'explicit', range?: string[]): ListingMod => ({ text, kind, tier: null, stat: null, ...(range ? { range } : {}) })
const listing = (...m: ListingMod[]) => ({ name: 'Screamcatcher', rarity: 'Unique' as const, mods: m })
test('ilanda ortak satır: yalnızca hepsinde ve seninkinde birebir aynı olan gizlenir', () => {
  const fixed = mod('Deal no Elemental Damage'), a = listing(fixed, mod('90% more Spell Damage')), b = listing(fixed, mod('80% more Spell Damage')), c = listing(fixed, mod('90% more Spell Damage'))
  assert.deepEqual([...commonLines([a, b, c])], [fixed.text]); assert.deepEqual([...commonLines([a, c, c])], [fixed.text, '90% more Spell Damage'])
  // Seninkinde başka türlüyse ya da gelebileceği aralık biliniyorsa satır görünür kalır
  assert.deepEqual([...commonLines([a, c, c], { mods: [fixed, mod('97% more Spell Damage')] })], [fixed.text]); assert.deepEqual([...commonLines([a, c, c], { mods: [fixed, mod('90% more Spell Damage', 'explicit', ['80–100'])] })], [fixed.text])
  assert.equal(commonLines([a, b, c], { mods: [] }).size, 0)
  // Az ilanda, farklı itemlerde ve Rare'de hiçbir şey gizlenmez; açılmamış ilan sayılmaz
  assert.equal(commonLines([a, b]).size, 0); assert.equal(commonLines([a, b, listing()]).size, 0); assert.equal(commonLines([a, b, c, listing()]).size, 1)
  assert.equal(commonLines([a, b, { ...c, rarity: 'Rare' as const }]).size, 0); assert.equal(commonLines([a, b, { ...c, name: 'Başka' }]).size, 0)
  assert.equal(commonLines([1, 2, 3].map(() => listing(mod('x', 'rune'), mod('y', 'skill'), mod('z', 'implicit')))).size, 0, 'rün, skill ve implicit gizlenmez')
})
