import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { estimate, type Asked } from '../src/core/estimate.ts'
import { kindsOnSite } from '../src/data/trade-kinds.ts'
import * as S from './samples.ts'
import { buildQuery, marketRows, gemForm, plainQuery, presetEdits, type Form, type Row } from '../src/core/market.ts'
import { parseItem } from '../src/core/parse.ts'
import type { Dataset } from '../src/core/types.ts'

const rate = (c: string) => ({ exalted: 1, divine: 250 })[c] ?? null
const ask = (amounts: number[], over: Partial<Asked> = {}): Asked[] => amounts.map((amount, i) => ({ amount, currency: 'exalted', seller: `s${i}`, gone: false, ...over }))
test('tahmin: satıcı başına en ucuz ilan, satılan ve çevrilemeyen para birimi sayılmaz', () => {
  assert.equal(estimate([], rate), null); assert.equal(estimate(ask([5], { currency: 'mirror' }), rate), null); assert.equal(estimate(ask([5, 6], { gone: true }), rate), null)
  const one = estimate(ask([10, 20, 30], { seller: 'aynı' }), rate)!; assert.deepEqual([one.n, one.value, one.sure], [1, 10, 0])
  const mix = estimate([...ask([100, 200]), { amount: 1, currency: 'divine', seller: 'd', gone: false }], rate)!; assert.deepEqual([mix.low, mix.value, mix.high, mix.n], [100, 200, 250, 3])
})
test('tahmin: baştaki yem ilan fiyatı düşürmez; güven ilan sayısı ve yakınlıkla artar, hiçbir zaman yüksek olmaz', () => {
  const bait = estimate(ask([1, 100, 110, 120, 130]), rate)!; assert.deepEqual([bait.low, bait.n], [100, 4])
  assert.equal(estimate(ask([100, 102, 104, 106, 108, 110, 112, 114]), rate)!.sure, 2); assert.equal(estimate(ask([100, 110, 120, 130]), rate)!.sure, 1)
  assert.equal(estimate(ask([100, 110]), rate)!.sure, 0); assert.equal(estimate(ask([10, 12, 90, 400, 900]), rate)!.sure, 0)
})

const ds = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')) as Dataset
const FORM: Form = { league: 'Standard', scope: 'class', rarity: 'any', corrupted: false }
const ring = ['Item Class: Rings', 'Rarity: Rare', 'Dusk Loop', 'Gold Ring', '--------', 'Item Level: 80', '--------', '{ Prefix Modifier "Robust" (Tier: 5) — Life }', '+52(40-59) to maximum Life', '{ Suffix Modifier "of the Drake" (Tier: 3) — Elemental, Fire, Resistance }', '+33(31-35)% to Fire Resistance', '{ Suffix Modifier "of the Cloud" (Tier: 7) — Elemental, Lightning, Resistance }', '+12(11-15)% to Lightning Resistance'].join('\n')
const item = () => { const p = parseItem(ds, ring); assert.ok(p.ok); return p.item }
const groups = (q: object) => (q as { query: { stats: { type: string; value?: object; filters: { id: string }[] }[] } }).query.stats
test('hazır filtre: tek tek dirençler yerine toplamı aranır; hızlı tam değeri, geniş düşüğünü ister', () => {
  const rows = marketRows(ds, item()), res = rows.find((r) => r.id === 'res')!, on = (e: ReturnType<typeof presetEdits>) => rows.filter((r) => e[r.id]!.on).map((r) => r.id)
  assert.equal(res.value, 45); assert.equal(res.parts!.length, 2)
  const quick = presetEdits(rows, 'quick', 10, () => 2), wide = presetEdits(rows, 'wide', 10, () => 2), base = presetEdits(rows, 'base', 10, () => 2)
  assert.deepEqual(on(quick), [...on(wide), 'ilvl'], 'birebir aramada item level de işaretli, ring\'de socket ve quality yok'); assert.ok(on(wide).includes('res')); assert.ok(rows.every((r) => !/% to (Fire|Lightning) Resistance/.test(r.label) || !wide[r.id]!.on))
  assert.deepEqual([quick.res!.min, wide.res!.min], ['45', '41']); assert.deepEqual(on(base), ['ilvl'])
  // "Fire and Chaos": ateşi toplama girer, ama kaosu toplamda olmadığı için satırı kendi başına da kalır
  const p = parseItem(ds, `${ring}\n{ Suffix Modifier "of Test" (Tier: 1) — Elemental, Chaos, Resistance }\n+15(13-17)% to Fire and Chaos Resistances`); assert.ok(p.ok)
  const both = marketRows(ds, p.item).find((r) => r.id === 'res')!; assert.equal(both.value, 60); assert.equal(both.parts!.length, 2)
})
test('arama, mod türü "itemdeki gibi": çift anlamlı satır varsa hepsi tek grupta, satır sayısı kadar eşleşmeyle; hiçbiri düşmez', () => {
  const it = item(), rows: Row[] = [...marketRows(ds, it), { id: 'u', kind: 'mod', label: 'çift', side: null, ids: ['explicit.stat_1', 'explicit.stat_2'], any: ['explicit.stat_1', 'explicit.stat_2'], value: 5, flip: false }]
  const all = Object.fromEntries(rows.map((r) => [r.id, { on: true, min: String(r.value ?? ''), max: '' }])), g = groups(buildQuery(it, rows, all, FORM))
  const rowsIn = rows.filter((r) => !r.path).length; assert.deepEqual(g.map((x) => [x.type, x.value, x.filters.length]), [['count', { min: rowsIn }, rowsIn + 1]]); for (const id of ['explicit.stat_1', 'explicit.stat_2']) assert.ok(g[0]!.filters.some((f) => f.id === id))
})
const BIG = [ring, S.WAND_REAL, S.RING_RARE, S.UNIQUE].map((t) => { const p = parseItem(ds, t); assert.ok(p.ok); return p.item })
test('arama, fractured ve desecrated dahil: her item için tek bir grup, her modun her türü, en az satır sayısı kadar eşleşme', () => {
  for (const it of BIG) {
    const rows = marketRows(ds, it), all = Object.fromEntries(rows.map((r) => [r.id, { on: true, min: String(r.value ?? ''), max: '' }])), g = groups(buildQuery(it, rows, all, FORM)), any = g.find((x) => x.type === 'count')
    assert.equal(g.length, 1, it.base)
    const asked = new Set(g.flatMap((x) => x.filters.map((f) => f.id))), wide = rows.filter((r) => r.kind === 'mod' && r.any.length > 1 && r.any.every((id) => asked.has(id)))
    if (any) assert.deepEqual([any.value, any.filters.length], [{ min: rows.filter((r) => !r.path).length }, rows.filter((r) => !r.path).reduce((n, r) => n + (wide.includes(r) ? r.any.length : 1), 0)], it.base)
    for (const id of asked) { const m = /^(explicit|fractured|desecrated)\.stat_(\d+)$/.exec(id); if (m && kindsOnSite(Number(m[2])).length) assert.ok(kindsOnSite(Number(m[2])).includes(m[1]!), `site ${id} tanımıyor`) }
  }
})
test('toplam süzgeci: yalnızca direnç ve statlarda, o da itemde tek kaynak varsa; life ve mana hiç çevrilmez', () => {
  const ask = (t: string, fractured = false) => { const p = parseItem(ds, t); assert.ok(p.ok); const rows = marketRows(ds, p.item), g = groups(buildQuery(p.item, rows, Object.fromEntries(rows.map((r) => [r.id, { on: r.kind === 'mod', min: String(r.value ?? ''), max: '' }])), { ...FORM, ...(fractured ? { fractured } : {}) })); return g.flatMap((x) => x.filters) as { id: string; value?: object }[] }
  const one = ask(ring); assert.ok(one.some((f) => f.id === 'explicit.stat_3299347043'), 'life olduğu gibi')
  const fire = one.filter((f) => /3372524247|total_fire/.test(f.id)); assert.equal(fire.length, 1); assert.match(fire[0]!.id, /^pseudo\.pseudo_total_fire_resistance$/)
  const two = ask(ring.replace('of the Cloud" (Tier: 7) — Elemental, Lightning, Resistance }\n+12(11-15)% to Lightning', 'of the Cloud" (Tier: 7) — Elemental, Lightning, Resistance }\n+12(11-15)% to all Elemental')); assert.ok(two.some((f) => f.id === 'explicit.stat_3372524247') && !two.some((f) => /total_fire/.test(f.id)), 'ikinci kaynak varsa modun kendisi aranır')
})
test('craftlanmayan eşya araması: ad, taban, gem seviyesi', () => {
  assert.deepEqual(plainQuery({ type: 'Heavy Belt', name: 'Headhunter' }), { query: { status: { option: 'securable' }, name: 'Headhunter', type: 'Heavy Belt', stats: [{ type: 'and', filters: [] }] }, sort: { price: 'asc' } })
  const q = JSON.parse(JSON.stringify(plainQuery({ type: 'Uncut Skill Gem', gem: gemForm(19) }))).query
  assert.deepEqual(q.filters, { misc_filters: { filters: { gem_level: { min: 19 } } } })
  const gem = gemForm(20, { quality: 20, sockets: 4, corrupted: false }), ask = (g: typeof gem) => JSON.parse(JSON.stringify(plainQuery({ type: 'Spark', gem: g }))).query.filters
  assert.deepEqual(ask(gem), { misc_filters: { filters: { gem_level: { min: 20 }, corrupted: { option: 'false' } } } }, 'kalite ve soket seçilmeden aranmaz')
  assert.deepEqual(ask({ level: { on: true, min: '19', max: '20' }, quality: { ...gem.quality, on: true }, sockets: { ...gem.sockets, on: true, max: '5' }, corrupted: null }), { misc_filters: { filters: { gem_level: { min: 19, max: 20 }, gem_sockets: { min: 4, max: 5 } } }, type_filters: { filters: { quality: { min: 20 } } } })
})
