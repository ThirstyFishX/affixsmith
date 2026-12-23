import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { readListing } from '../src/core/listings.ts'
import { addable, buildQuery, marketRows, presetEdits, valueIn, type Edit, type Form, type Row } from '../src/core/market.ts'
import { parseItem } from '../src/core/parse.ts'
import { DEAD, GRIP, dragged, gripSide, stepped, unitOf } from '../src/core/scrub.ts'
import type { Dataset } from '../src/core/types.ts'
import { skillStats } from '../src/data/trade-lines.ts'
import * as S from './samples.ts'

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset
const read = (t: string) => { const p = parseItem(ds, t); assert.ok(p.ok); return p.item }
const FORM: Form = { league: 'Standard', scope: 'class', rarity: 'any', corrupted: false }
interface Q { query: { stats: { type: string; value?: { min: number }; filters: { id: string; value?: { min?: number; max?: number } }[] }[]; filters: Record<string, { filters: Record<string, unknown> }> } }
const ask = (t: string, rows: Row[], e: Record<string, Partial<Edit>>) => (JSON.parse(JSON.stringify(buildQuery(read(t), rows, Object.fromEntries(rows.map((r) => [r.id, { on: false, min: '', max: '', ...e[r.id] }])), FORM))) as Q).query
const staff = (skill: string) => ['Item Class: Staves', 'Rarity: Rare', 'Gale Spell', 'Ashen Staff', '--------', 'Item Level: 80', '--------', skill, '--------', '{ Suffix Modifier "of Sortilege" (Tier: 4) }', '32(30-34)% increased Cast Speed'].join('\n')
const bow = (q: number, end = '') => ['Item Class: Bows', 'Rarity: Rare', 'Dusk Nock', 'Gemini Bow', '--------', ...(q ? [`Quality: +${q}% (augmented)`] : []), 'Physical Damage: 120-260 (augmented)', 'Fire Damage: 10-20 (augmented)', 'Critical Hit Chance: 5.00%', 'Attacks per Second: 1.30 (augmented)', '--------', 'Item Level: 80', '--------', '{ Prefix Modifier "Merciless" (Tier: 1) }', `155(150-169)% increased Physical Damage${end}`].join('\n')

test('verdiği skill: "(Max Level 20)" yazsa da seçilir ve aranır; ilandaki aynı skill onunla eşleşir', () => {
  for (const line of ['Grants Skill: Level 19 Shadow Illusion', 'Grants Skill: Level 19 Shadow Illusion (Max Level 20)']) {
    const t = staff(line), rows = marketRows(ds, read(t)), r = rows.find((x) => /Shadow Illusion/.test(x.label)); assert.ok(r, line)
    assert.deepEqual([r.label, r.value], ['Grants Skill: Level 19 Shadow Illusion', 19]); assert.deepEqual(r.ids, skillStats('Shadow Illusion'))
    assert.deepEqual(ask(t, rows, { [r.id]: { on: true, min: '19' } }).stats, [{ type: 'and', filters: [{ id: r.ids[0], value: { min: 19 } }] }])
    for (const [level, end] of [[17, ''], [20, ' (Max Level 20)']] as const) { const l = readListing({ id: 'a'.repeat(64), listing: { price: { amount: 1, currency: 'divine' }, account: { name: 'x' } }, item: { typeLine: 'Ashen Staff', baseType: 'Ashen Staff', rarity: 'Rare', ilvl: 80, grantedSkills: [{ name: 'Grants Skill', values: [[`Level ${level} Shadow Illusion${end}`, 25]] }] } })!; assert.equal(valueIn(l, r), level) }
  }
})
test('verdiği skill: sitede iki filtresi olan skill ikisiyle birden aranır', () => {
  for (const n of ['Blink', 'Decompose', 'Lightning Bolt', 'Storm Caster']) assert.equal(skillStats(n).length, 2, n)
  const t = staff('Grants Skill: Level 18 Lightning Bolt'), rows = marketRows(ds, read(t)), r = rows.find((x) => /Lightning Bolt/.test(x.label))!, ids = JSON.stringify(ask(t, rows, { [r.id]: { on: true, min: '18' } }).stats)
  for (const id of skillStats('Lightning Bolt')) assert.ok(ids.includes(`"${id}"`), id)
})
test('DPS ve savunma %20 quality ile aranır, şu anki değer de bilinir; corrupted item ve fazla quality olduğu gibi kalır', () => {
  const of = (t: string) => Object.fromEntries(marketRows(ds, read(t)).filter((r) => r.kind === 'stat').map((r) => [r.id, [r.value, r.now]]))
  assert.deepEqual([of(bow(0)).pdps, of(bow(0)).dps, of(bow(0)).edps], [[296, 247], [316, 267], [20, undefined]]); assert.deepEqual(of(bow(12)).pdps, [265, 247])
  for (const t of [bow(20), bow(28), bow(0, '\n--------\nCorrupted'), bow(0, '\n--------\nMirrored')]) assert.deepEqual(of(t).pdps, [247, undefined])
  const open = S.ROBE.replace(/\r?\n--------\r?\nCorrupted$/, '').replace('+20%', '+5%'); assert.deepEqual(of(open).es, [781, 683])
  // The site works it out too and rounds a little differently, so an exact search leaves it half a percent
  const rows = marketRows(ds, read(bow(0))), min = Number(presetEdits(rows, 'quick', 10, () => 1).pdps!.min); assert.ok(min < 296 && min >= 294, String(min))
})
test('ilan: DPS sitenin %20 quality için yazdığı sayıyla karşılaştırılır, yazmadıysa hesaplanır', () => {
  const r = marketRows(ds, read(bow(0))).find((x) => x.id === 'pdps')!, prop = (name: string, v: string) => ({ name, values: [[v, 1]], displayMode: 0 })
  const l = (extended: object, more: object[] = []) => readListing({ id: 'a'.repeat(64), listing: { price: { amount: 1, currency: 'divine' }, account: { name: 'x' } }, item: { typeLine: 'Gemini Bow', baseType: 'Gemini Bow', rarity: 'Rare', ilvl: 80, properties: [...more, prop('[Physical] Damage', '100-200'), prop('Attacks per Second', '1.50')], extended } })!
  assert.equal(valueIn(l({ pdps: 301.5 }), r), 302); assert.equal(Math.round(valueIn(l({}), r)!), 270); assert.equal(Math.round(valueIn(l({}, [prop('[Quality]', '+20%')]), r)!), 225)
})
test('başka mod aramak: tabanın her modu bir kez listelenir, sayı yazılmadan "olsun yeter", yazılınca o değerle aranır', () => {
  for (const t of [S.RING_RARE, S.ROBE, S.WAND_REAL, S.JEWEL]) {
    const it = read(t), base = addable(ds, it, false), all = addable(ds, it, true); assert.ok(base.length > 20 && all.length >= base.length, `${it.base} ${base.length} ${all.length}`)
    assert.equal(new Set(all.map((r) => r.id)).size, all.length); assert.equal(new Set(all.map((r) => `${r.label} ${r.ids}`)).size, all.length)
    for (const r of all) { assert.ok(r.ids.length && r.absent && r.id.startsWith('t+'), r.label); assert.doesNotMatch(r.label, /\(-?\d/, r.label); if (r.reach) assert.ok(r.reach[0] <= r.reach[1], r.label) }
  }
  const list = addable(ds, read(S.RING_RARE), false), life = list.find((r) => /to maximum Life$/.test(r.label))!; assert.equal(life.label, '+# to maximum Life'); assert.ok(life.reach![0] >= 1 && life.reach![1] > 100)
  assert.deepEqual(ask(S.RING_RARE, [life], { [life.id]: { on: true } }).stats, [{ type: 'and', filters: [{ id: life.ids[0] }] }])
  assert.deepEqual(ask(S.RING_RARE, [life], { [life.id]: { on: true, min: '80', max: '120' } }).stats, [{ type: 'and', filters: [{ id: life.ids[0], value: { min: 80, max: 120 } }] }])
})
test('sayıyı kaydırmak: sağa artar, sola azalır; küçük kıpırtı değiştirmez, öbür sınırı ve sıfırı geçmez', () => {
  const o = { size: 110, unit: 1 }
  assert.equal(dragged(100, DEAD, o), 100); assert.ok(dragged(100, 60, o) > 100 && dragged(100, -60, o) < 100); assert.equal(dragged(100, 60, o) - 100, 100 - dragged(100, -60, o))
  assert.equal(dragged(10, -500, o), 0); assert.equal(dragged(100, 500, { ...o, max: 120 }), 120); assert.equal(dragged(100, -500, { ...o, min: 90 }), 90)
  assert.ok(dragged(500, 60, { size: 500, unit: 1, slow: true }) - 500 < 12, 'Shift ile yavaş'); assert.ok(dragged(3, 12, { size: 3, unit: 1 }) <= 5, 'küçük sayı fırlamaz')
  assert.deepEqual([unitOf(110), unitOf(1.35), unitOf(247.3), unitOf(0)], [1, 0.01, 1, 1]); assert.equal(dragged(1.35, 26, { size: 1.35, unit: 0.01 }), 1.49)
})

test('sayı kutusu: sağ ucundaki ‹ › işareti tıklayınca birer birer değiştirir, karşı sınırı geçmez', () => {
  assert.deepEqual([gripSide(10, 50), gripSide(50 - GRIP - 1, 50), gripSide(50 - GRIP, 50), gripSide(50 - GRIP / 2 - 1, 50), gripSide(50 - GRIP / 2, 50), gripSide(49, 50)], [0, 0, -1, -1, 1, 1])
  assert.deepEqual([stepped(13, 1, { unit: 1 }), stepped(13, -1, { unit: 1 }), stepped(1.35, 1, { unit: 0.01 }), stepped(1.35, -1, { unit: 0.01 })], [14, 12, 1.36, 1.34])
  assert.deepEqual([stepped(0, -1, { unit: 1 }), stepped(-10, -1, { unit: 1 }), stepped(20, 1, { unit: 1, max: 20 }), stepped(5, -1, { unit: 1, min: 5 })], [0, -11, 20, 5])
})
