import './tr.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { addable, addableUnique, buildQuery, formOf, marketRows, presetEdits, type Row } from '../src/core/market.ts'
import { everyWanted, typedItem } from '../src/core/typed.ts'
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
  const c = ask('Bows'); assert.deepEqual([c.name, c.type, c.filters.type_filters?.filters.category?.option], [undefined, undefined, 'weapon.bow'])
})
test('kopyalamadan arama: Unique\'e sitenin bildiği her satır eklenebilir, seçenekli olanlar seçeneğiyle gider', () => {
  const i = named('Prism of Belief'), rows = addableUnique(ds, i), of = (l: string) => rows.find((r) => r.label === l)
  assert.ok(rows.length > 3000); assert.equal(new Set(rows.map((r) => r.id)).size, rows.length); assert.ok(rows.every((r) => r.ids.length && !r.label.includes('¤')))
  assert.deepEqual([of('+# to Level of all Eviscerate Skills')?.ids, of('+# to Level of all Convalescence Skills')?.ids], [['explicit.stat_448592698|261'], ['explicit.stat_448592698|202']])
  assert.deepEqual(ask('Prism of Belief', of('+# to Level of all Eviscerate Skills')).stats[0]!.filters, [{ id: 'explicit.stat_448592698|261', value: { min: 3 } }])
})
test('kopyalamadan arama: base\'e ona gelebilen modlar, silaha hasar ve zırha savunma süzgeci çıkar', () => {
  const i = named('Sapphire Ring'); assert.ok(addable(ds, i, false).some((r) => /maximum Life$/.test(r.label)))
  const ids = (n: string) => marketRows(ds, named(n)).map((r) => r.id); assert.ok(ids('Bows').includes('dps')); assert.ok(ids('Boots').includes('ev') && !ids('Boots').includes('dps')); assert.ok(!ids('Rings').includes('dps'))
})
