import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { readListing } from '../src/core/listings.ts'
import { addable, buildQuery, marketRows, presetEdits, valueIn, type Edit, type Form, type Row } from '../src/core/market.ts'
import { usualOf } from '../src/core/origin.ts'
import { parseItem } from '../src/core/parse.ts'
import { DEAD, GRIP, dragged, gripSide, stepped, unitOf } from '../src/core/scrub.ts'
import type { Dataset } from '../src/core/types.ts'
import { askedKinds } from '../src/data/trade-kinds.ts'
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

test('Heart of the Well: her satırı aranır, sıradan bir modla aynı sözü taşıyanlar da', () => {
  const text = (head: string) => `Item Class: Jewels\nRarity: Unique\nHeart of the Well\nDiamond\n--------\nItem Level: 82\n--------\n${['Charms applied to you have 22(15-25)% increased Effect', 'Minions gain 10(10-15)% of their maximum Life as Extra maximum Energy Shield', 'Minions have 3(2-3)% increased Attack and Cast Speed', 'Minions have 12(6-12)% increased Critical Hit Chance'].map((l) => head + l).join('\n')}`
  for (const [what, data] of [['yeni veri', ds], ['eski veri', { ...ds, uniqueLines: {} }]] as const) for (const head of ['{ Unique Modifier }\n', '']) {
    const p = parseItem(data, text(head).replace(/\n/g, '\r\n')); assert.ok(p.ok)
    assert.deepEqual(marketRows(data, p.item).filter((r) => r.kind === 'mod').map((r) => [r.ids.join(), r.value]), [['explicit.stat_3480095574', 22], ['explicit.stat_943702197', 10], ['explicit.stat_3091578504', 3], ['explicit.stat_491450213', 12]].slice(what === 'eski veri' ? 2 : 0), `${what} ${head}`)
  }
})
const PALM = (head: string) => `Item Class: Sceptres\nRarity: Unique\nGuiding Palm of the Heart\nShrine Sceptre\n--------\nSpirit: 61 (augmented)\n--------\nItem Level: 82\n--------\nGrants Skill: Level 18 Purity of Fire\n--------\n${['39(50)% reduced Spirit', 'Gain 30(25)% of Damage as Extra Fire Damage', 'Allies in your Presence deal 16(15-23) to 24(28-35) added Attack Fire Damage', '57(50)% of your Base Life Regeneration is granted to Allies in your Presence', '+22(20-30) to Strength', '29(25)% increased Light Radius', 'Grants effect of Guided Meteoric Shrine'].map((l) => head + l).join('\n')}\n--------\nCorrupted`.replace(/\n/g, '\r\n')
test('değeri değişmiş Unique, "39(50)% reduced Spirit": her satırı seçilir ve itemdeki değeriyle aranır', () => {
  for (const head of ['{ Unique Modifier }\n', '']) {
    const p = parseItem(ds, PALM(head)); assert.ok(p.ok); const rows = marketRows(ds, p.item).filter((r) => r.mod?.kind === 'unique')
    assert.deepEqual(rows.map((r) => [r.label, r.value, !!r.changed]), [['39% reduced Spirit', 39, true], ['Gain 30% of Damage as Extra Fire Damage', 30, true], ['Allies in your Presence deal 16 to 24 added Attack Fire Damage', 20, false], ['57% of your Base Life Regeneration is granted to Allies in your Presence', 57, true], ['+22 to Strength', 22, false], ['29% increased Light Radius', 29, true], ['Grants effect of Guided Meteoric Shrine', null, false]], head)
    // Kendiliğinden yalnız aralığı olanlar açılır, değişmiş olanı oyuncu seçer; reduced Spirit azken iyidir, tavanı aranır
    const e = presetEdits(rows, 'wide', 10, () => 1); assert.deepEqual(rows.filter((r) => e[r.id]!.on).map((r) => r.value), [20, 22]); assert.deepEqual([e[rows[0]!.id], e[rows[1]!.id]], [{ on: false, min: '', max: '42' }, { on: false, min: '27', max: '' }])
    const ask = JSON.stringify(buildQuery(p.item, rows, { [rows[0]!.id]: { on: true, min: '', max: '42' }, [rows[1]!.id]: { on: true, min: '27', max: '' } }, { league: 'L', scope: 'type', rarity: 'any', corrupted: true } as Form)); assert.match(ask, /"explicit\.stat_3984865854","value":\{"min":-42\}/); assert.match(ask, /"explicit\.stat_3015669065","value":\{"min":27\}/)
    assert.deepEqual([usualOf([p.item.mods[0]!.lines[0]!]), usualOf(['16(15-23) to 24(28-35)']), usualOf(['25(25-25)%'])], [['50'], [], []])
  }
})
test('Unique kemerde tek charm slotu, Unique eldivende "Dazes on Hit": o item türünün filtresi seçilir', () => {
  const ids = (cls: string, base: string, line: string) => { const p = parseItem(ds, `Item Class: ${cls}\nRarity: Unique\nTest\n${base}\n--------\nItem Level: 80\n--------\n{ Unique Modifier }\n${line}`.replace(/\n/g, '\r\n')); assert.ok(p.ok); return marketRows(ds, p.item).filter((r) => r.kind === 'mod').flatMap((r) => r.ids) }
  const of = (k: string) => Object.entries(ds.bases).find(([, b]) => b.k === k)![0]
  assert.deepEqual(ids('Belts', of('Belt'), 'Has +1(0-2) Charm Slot'), ['explicit.stat_2582079000']); assert.deepEqual(ids('Belts', of('Belt'), 'Has +2(0-2) Charm Slots'), ['explicit.stat_2582079000'])
  assert.deepEqual(ids('Gloves', of('Gloves'), 'Dazes on Hit'), ['explicit.stat_3146310524']); assert.deepEqual(ids('Quarterstaves', of('Warstaff'), 'Dazes on Hit'), ['explicit.stat_2933846633'])
})
test('sitede olmayan tür sorulmaz: essence\'in üç savunmalı modu, corrupted Relic', () => {
  assert.deepEqual([askedKinds(3523867985, 'crafted'), askedKinds(1583320325, 'enchant'), askedKinds(3299347043, 'crafted')[0], askedKinds(3299347043, 'enchant')], [['explicit', 'fractured', 'desecrated'], [], 'crafted', ['enchant']])
})
test('"reduced" adlı filtreler: sitenin sözü yönünde sayılır', () => {
  const rows = (cls: string, base: string, body: string) => { const p = parseItem(ds, `Item Class: ${cls}\nRarity: Rare\nDoom Lash\n${base}\n--------\nItem Level: 80\n--------\n${body}`.replace(/\n/g, '\r\n')); assert.ok(p.ok); return marketRows(ds, p.item).filter((r) => /reduced/.test(r.label)).map((r) => [r.ids[0], r.value, r.flip]) }
  assert.deepEqual(rows('Belts', 'Mail Belt', '12% reduced Flask Charges used (implicit)'), [['implicit.stat_644456512', 12, false]])
  assert.deepEqual(rows('Belts', 'Ornate Belt', '13% reduced Charm Charges used (implicit)'), [['implicit.stat_1570770415', 13, false]])
})
