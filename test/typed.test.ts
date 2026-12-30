import './tr.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { SECTIONS, addable, addableBesides, addableUnique, buildQuery, formOf, marketRows, presetEdits, type Form, type Row } from '../src/core/market.ts'
import { askOf, covers, passes } from '../src/core/sift.ts'
import { everySold, everyWanted, typedItem } from '../src/core/typed.ts'
import type { Dataset } from '../src/core/types.ts'

const ds = JSON.parse(readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8')) as Dataset, all = everyWanted(ds)
const named = (name: string) => typedItem(ds, all.find((w) => w.name === name)!)!
/** Sitenin alacağı soru: seçilen mod en az 3, başka hiçbir şey açık değil. */
const ask = (name: string, r?: Row) => { const i = named(name), own = marketRows(ds, i), e = presetEdits(own, 'wide', 10, () => 0); assert.ok(own.every((x) => !e[x.id]!.on), `${name}: kendiliğinden süzgeç açılmaz`); return (buildQuery(i, r ? [r, ...own] : own, r ? { ...e, [r.id]: { on: true, min: '3', max: '' } } : e, { ...formOf(i, 'wide'), league: 'S' }).query) as { name?: string; type?: string; stats: { filters: object[] }[]; filters: { type_filters?: { filters: Record<string, { option: string }> } } } }

test('kopyalamadan arama: adı yazılabilen her şeyin base\'i vardır, aynı ad iki kez çıkmaz', () => {
  assert.equal(new Set(all.map((w) => `${w.what} ${w.name} ${w.base}`)).size, all.length); assert.ok(all.every((w) => typedItem(ds, w)))
  assert.deepEqual(all.slice(0, 3).map((w) => w.name), ['Amulets', 'Rings', 'Belts']); assert.equal(typedItem(ds, { name: 'x', what: 'base', base: 'yok' }), null)
})
test('kopyalamadan arama: Unique adıyla, base kendi adıyla, tür kategorisiyle sorulur', () => {
  const u = ask('Prism of Belief'); assert.deepEqual([u.name, u.type], ['Prism of Belief', 'Diamond'])
  const b = ask('Sapphire Ring'); assert.deepEqual([b.name, b.type, b.filters.type_filters?.filters.category], [undefined, 'Sapphire Ring', undefined])
  ask('Waystones'); ask('Tablet'); const c = ask('Bows'); assert.deepEqual([c.name, c.type, c.filters.type_filters?.filters.category?.option], [undefined, undefined, 'weapon.bow'])
})
test('kopyalamadan arama: Unique\'e sitenin bildiği her satır eklenebilir, seçenekli olanlar seçeneğiyle gider', () => {
  const i = named('Prism of Belief'), rows = addableUnique(ds, i), of = (l: string) => rows.find((r) => r.label === l)
  assert.ok(rows.length > 3000); assert.equal(new Set(rows.map((r) => r.id)).size, rows.length); assert.ok(rows.every((r) => r.ids.length && !r.label.includes('¤')))
  assert.deepEqual([of('+# to Level of all Eviscerate Skills')?.ids, of('+# to Level of all Convalescence Skills')?.ids], [['explicit.stat_448592698|261'], ['explicit.stat_448592698|202']])
  assert.deepEqual(ask('Prism of Belief', of('+# to Level of all Eviscerate Skills')).stats[0]!.filters, [{ id: 'explicit.stat_448592698|261', value: { min: 3 } }])
})
test('kopyalamadan arama: base\'e ona gelebilen modlar, oyunun Market penceresindeki bütün süzgeçler çıkar', () => {
  const i = named('Sapphire Ring'); assert.ok(addable(ds, i, false).some((r) => /maximum Life$/.test(r.label)))
  const ids = (n: string) => marketRows(ds, named(n)).map((r) => r.id); for (const n of ['Bows', 'Boots', 'Rings', 'Prism of Belief']) assert.ok(SECTIONS.every((s) => s.asks.every(([id]) => ids(n).includes(id))), n)
  assert.ok(ids('Bows').includes('empty_p') && !ids('Prism of Belief').includes('empty_p')); assert.ok(ids('Tablet').includes('uses') && !ids('Bows').includes('uses'))
})
/** Bu süzgeçlerle siteye giden soru. */
const sent = (name: string, on: Record<string, [min: string, max: string]>, more: Partial<Form> = {}) => { const i = named(name), rows = marketRows(ds, i), e = { ...presetEdits(rows, 'wide', 10, () => 0), ...Object.fromEntries(Object.entries(on).map(([id, [min, max]]) => [id, { on: true, min, max }])) }; return buildQuery(i, rows, e, { ...formOf(i, 'wide'), league: 'S', ...more }).query as { stats: { filters: object[] }[]; filters: Record<string, { filters: Record<string, unknown> } | undefined> } }
test('kopyalamadan arama: her bölümün sayısı kendi grubunda ve sitenin adıyla gider', () => {
  for (const s of SECTIONS) for (const [id, , , site] of s.asks) assert.deepEqual(sent('Bows', { [id]: ['5', '9'] }).filters[s.group]!.filters[site ?? id], { min: 5, max: 9 }, id)
  assert.ok(!marketRows(ds, named('Bows')).some((r) => r.id.startsWith('t')), 't ile başlayan satır eklenmiş mod sayılır')
  assert.deepEqual(sent('Bows', { lvl: ['', '40'] }).filters.req_filters!.filters, { lvl: { max: 40 } }); assert.equal(new Set(SECTIONS.flatMap((s) => s.asks.map(([id]) => id))).size, SECTIONS.flatMap((s) => s.asks).length)
  assert.deepEqual(sent('Bows', { empty_s: ['2', ''] }).stats[0]!.filters, [{ id: 'pseudo.pseudo_number_of_empty_suffix_mods', value: { min: 2 } }])
})
test('kopyalamadan arama: seçenekler sitenin beklediği gibi gider, dokunulmayan hiç gitmez', () => {
  const plain = sent('Bows', {}).filters; assert.deepEqual(plain, { type_filters: { filters: { category: { option: 'weapon.bow' }, rarity: { option: 'nonunique' } } }, misc_filters: { filters: { mirrored: { option: 'false' }, corrupted: { option: 'false' } } } })
  assert.deepEqual(sent('Bows', {}, { more: { rarity: '', currency: '', listed: '' } }).filters, plain, 'boş seçim hiç seçilmemiş gibidir')
  assert.deepEqual(sent('Bows', {}, { more: { rarity: 'any' } }).filters.type_filters!.filters, { category: { option: 'weapon.bow' } }); assert.deepEqual(sent('Bows', {}, { more: { rarity: 'unique' } }).filters.type_filters!.filters.rarity, { option: 'unique' })
  assert.equal(sent('Sapphire Ring', {}, { more: { rarity: 'any' } }).filters.type_filters, undefined, 'boş grup gitmez'); assert.deepEqual(sent('Prism of Belief', {}, { more: { rarity: 'uniquefoil' } }).filters.type_filters!.filters, { rarity: { option: 'uniquefoil' } })
  assert.deepEqual(sent('Bows', { price: ['1', '5'] }, { more: { currency: 'divine', listed: '1day', collapse: 'true' } }).filters.trade_filters!.filters, { price: { min: 1, max: 5, option: 'divine' }, indexed: { option: '1day' }, collapse: { option: 'true' } })
  const misc = (f: Partial<Form>) => sent('Bows', {}, f).filters.misc_filters?.filters
  assert.deepEqual(misc({ corrupted: null, mirrored: null }), undefined, 'fark etmeyen sorulmaz'); assert.deepEqual(misc({ corrupted: true, twice: true, mirrored: null, more: { identified: 'false', crafted: 'true' } }), { twice_corrupted: { option: 'true' }, corrupted: { option: 'true' }, identified: { option: 'false' }, crafted: { option: 'true' } })
})
test('kopyalamadan arama: implicit, enchant, rune ve skill satırları da türüyle eklenir', () => {
  const rows = addableBesides(ds, named('Sapphire Ring')); assert.equal(new Set(rows.map((r) => r.id)).size, rows.length); assert.ok(rows.every((r) => r.ids.length && !r.label.includes('¤')))
  for (const k of ['implicit', 'enchant', 'rune'] as const) { const own = rows.filter((r) => r.mark === k); assert.ok(own.length > 200, k); assert.ok(own.every((r) => r.ids.every((id) => id.startsWith(`${k}.stat_`))), k) }
  assert.ok(rows.filter((r) => r.mark === 'skill').every((r) => r.ids.every((id) => id.startsWith('skill.')))); assert.ok(rows.some((r) => r.mark === 'skill'))
})
test('kopyalamadan arama: ilanda yazmayan bir süzgeç ilanlara sorulmaz, siteye yeniden sorulur', () => {
  const i = named('Bows'), rows = marketRows(ds, i), none = presetEdits(rows, 'wide', 10, () => 0), form: Form = { ...formOf(i, 'wide'), league: 'S' }, on = (id: string, f = form) => askOf(rows, { ...none, [id]: { on: true, min: '5', max: '' } }, f), wide = askOf(rows, none, form)
  assert.ok(covers(wide, on('ilvl'), rows), 'item seviyesi ilanda yazar'); for (const id of ['lvl', 'fee', 'price', 'reload_time', 'area_level', 'empty_p']) assert.ok(!covers(wide, on(id), rows), id)
  assert.ok(!covers(wide, askOf(rows, none, { ...form, more: { listed: '1day' } }), rows)); assert.ok(covers(askOf(rows, none, { ...form, more: { listed: '1day', rarity: 'any' } }), askOf(rows, none, { ...form, more: { rarity: 'any', listed: '1day' } }), rows))
  assert.ok(passes({ base: 'x', rarity: 'Rare', props: ['Level: 3'], mods: [], flags: [] } as never, i, rows, on('lvl'), on('lvl')))
})
test('kopyalamadan arama: gem, trial anahtarı ve fiyatı olan her şey de adıyla bulunur', () => {
  const l = everySold(ds, ['Divine Orb', 'Djinn Barya']), of = (n: string) => l.filter((x) => x.name === n).map((x) => x.what)
  assert.deepEqual([of('Fireball'), of('Djinn Barya'), of('Inscribed Ultimatum'), of('Divine Orb')], [['gem'], ['key'], ['key'], ['other']]); assert.ok(l.filter((x) => x.what === 'gem').length > 250 && l.filter((x) => x.what === 'support').length > 500)
  assert.ok(!l.some((x) => /DNT|Playtest/.test(x.name))); assert.equal(new Set(l.map((x) => x.name)).size, l.length)
})
