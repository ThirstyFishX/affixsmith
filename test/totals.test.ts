import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import type { Listing } from '../src/core/listings.ts'
import { addable, addableTotals, buildQuery, marketRows, presetEdits, valueIn, type Form, type Row } from '../src/core/market.ts'
import { spanIn } from '../src/core/origin.ts'
import { parseItem } from '../src/core/parse.ts'
import { askOf, passes } from '../src/core/sift.ts'
import { TOTALS, siteId, totalFor } from '../src/core/totals.ts'
import type { Dataset } from '../src/core/types.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset
const FORM: Form = { league: 'Standard', scope: 'class', rarity: 'any', corrupted: false }
const read = (cls: string, base: string, mods: string[]) => { const p = parseItem(ds, [`Item Class: ${cls}`, 'Rarity: Rare', 'Test Item', base, '--------', 'Item Level: 82', '--------', ...mods.map((m) => `{ ${/Movement|Life|Mana|Energy/.test(m) ? 'Prefix' : 'Suffix'} Modifier "x" (Tier: 2) }\n${m}`)].join('\n')); assert.ok(p.ok); return p.item }
const sums = (rows: Row[]) => Object.fromEntries(rows.filter((r) => r.kind === 'sum').map((r) => [r.id, r.value]))
const asked = (item: ReturnType<typeof read>, rows: Row[], id: string, min: string) => (buildQuery(item, rows, { [id]: { on: true, min, max: '' } }, FORM) as { query: { stats: { filters: { id: string; value?: object }[] }[] } }).query.stats[0]!.filters

test('toplam attribute: tek bir Intelligence modu da toplamdır; seçilince sitenin toplamı aranır, kendiliğinden seçilmez', () => {
  const boots = read('Boots', 'Rawhide Boots', ['30% increased Movement Speed', '+33 to Intelligence']), rows = marketRows(ds, boots)
  assert.deepEqual(sums(rows), { attributes: 33 }); assert.deepEqual(asked(boots, rows, 'attributes', '30'), [{ id: 'pseudo.pseudo_total_attributes', value: { min: 30 } }].map((f) => ({ ...asked(boots, rows, 'attributes', '30')[0], ...f })))
  for (const p of ['quick', 'wide', 'base'] as const) assert.equal(presetEdits(rows, p, 10, () => 2).attributes!.on, false, p)
})
test('toplamlar: her satır kaç kez sayılıyorsa o kadar; tek kaynağı olan toplam ayrıca yazmaz', () => {
  const ring = read('Rings', 'Gold Ring', ['+50 to maximum Life', '+20 to maximum Mana', '+10 to Strength', '+7 to all Attributes', '+23% to Chaos Resistance', '+11% to all Elemental Resistances'])
  // 3×7+10 attribute; Strength 17, life 50+2×17, mana 20+2×7; resistance 33 elemental + 23
  assert.deepEqual(sums(marketRows(ds, ring)), { attributes: 31, strength: 17, life: 84, mana: 34, all_res: 56, res: 33 })
  assert.deepEqual(sums(marketRows(ds, read('Rings', 'Gold Ring', ['+10 to Strength', '+12 to Strength']))), { attributes: 22, strength: 22 }, 'life modu yoksa toplam life sorulmaz')
  assert.deepEqual(sums(marketRows(ds, read('Rings', 'Gold Ring', ['+15% to Fire and Chaos Resistances', '+20% to Fire Resistance']))), { fire_res: 35, all_res: 50, res: 35 })
  assert.deepEqual(sums(marketRows(ds, read('Rings', 'Gold Ring', ['+20% to Chaos Resistance', '+5% to Chaos Resistance']))), { chaos_res: 25 }, 'yalnız Chaos varsa ikinci bir toplam yazmaz')
  assert.deepEqual(sums(marketRows(ds, read('Body Armours', 'Vile Robe', ['+90 to maximum Energy Shield', '+30 to maximum Energy Shield']))), {}, 'zırhta itemin kendi savunması aranır')
})
test('toplamlar: ilandan da aynı sayı okunur, eldeki ilanlar yeni arama olmadan ayıklanır', () => {
  const boots = read('Boots', 'Rawhide Boots', ['+33 to Intelligence']), rows = marketRows(ds, boots), r = rows.find((x) => x.id === 'attributes')!
  const l = (...lines: string[]): Listing => ({ id: 'a', amount: 1, currency: 'exalted', at: null, seller: 'x', state: 'online', instant: true, gone: false, name: 'N', base: 'Rawhide Boots', rarity: 'Rare', ilvl: 80, quality: 0, sockets: 0, runes: [], props: [], flags: [], mods: lines.map((text) => ({ text, kind: 'explicit' as const, tier: null, stat: null })) })
  assert.deepEqual([valueIn(l('+20 to Strength', '+15 to Dexterity'), r), valueIn(l('+5 to all Attributes'), r), valueIn(l('+80 to maximum Life'), r)], [35, 15, null])
  const none = askOf(rows, {}, FORM), want = askOf(rows, { attributes: { on: true, min: '30', max: '' } }, FORM)
  assert.deepEqual([l('+20 to Strength', '+15 to Dexterity'), l('+29 to Strength'), l('+80 to maximum Life')].map((x) => passes(x, boots, rows, want, none)), [true, false, false])
})
test('toplamlar: itemde olmayanı da elle eklenir; yalnız o iteme gelebilenler, her biri bir kez', () => {
  const boots = read('Boots', 'Rawhide Boots', ['+110 to maximum Life']), rows = marketRows(ds, boots), more = addableTotals(boots, rows, addable(ds, boots, true)), by = (id: string) => more.find((r) => r.ids[0] === `pseudo.pseudo_${id}`)
  assert.deepEqual([by('total_attributes')?.value, by('total_attributes')?.absent, by('total_life')?.value, by('total_life')?.absent], [0, true, 110, undefined]); assert.ok(more.every((r) => r.id.startsWith('t+') && totalFor(r)))
  assert.equal(by('total_energy_shield'), undefined); assert.ok(by('total_resistance')); assert.equal(by('total_elemental_resistance')?.value, 0)
  const own = marketRows(ds, read('Boots', 'Rawhide Boots', ['+33 to Intelligence'])); assert.ok(!addableTotals(boots, own, addable(ds, boots, true)).some((r) => r.ids[0] === 'pseudo.pseudo_total_attributes'), 'satırı varsa bir daha önerilmez')
  assert.equal(new Set(TOTALS.map(siteId)).size, TOTALS.length); assert.equal(new Set(TOTALS.map((t) => t.id)).size, TOTALS.length); assert.ok(TOTALS.every((t) => !t.id.startsWith('t')), "t ile başlayan satır elle eklenmiş sayılır")
})
test('basit görünümün çubuğu: tek sayılı satırın aralığı okunur; aralık yoksa, değer değişmişse ya da iki sayı varsa çubuk yoktur', () => {
  assert.deepEqual(['+110(100-114) to maximum Life', '37(38-33)% reduced Attribute Requirements', '-12(-15--10)% to Fire Resistance', '1.5(1.2-1.8)% of Damage Leeched'].map(spanIn), [[100, 114], [33, 38], [-15, -10], [1.2, 1.8]])
  assert.deepEqual(['+110 to maximum Life', '39(50-50)% increased Spirit', 'Adds 5(4-6) to 10(9-12) Fire Damage', '10(5-15)% chance to gain 3 Charges', ''].map(spanIn), [null, null, null, null, null])
})
