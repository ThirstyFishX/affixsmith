import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { estimate, type Asked } from '../src/core/estimate.ts'
import { buildQuery, marketRows, plainQuery, presetEdits, type Form, type Row } from '../src/core/market.ts'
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
const FORM: Form = { league: 'Standard', scope: 'class', rarity: 'any', status: 'securable', corrupted: 'any', currency: '', priceMin: '', priceMax: '', listed: '', anyKind: true }
const ring = ['Item Class: Rings', 'Rarity: Rare', 'Dusk Loop', 'Gold Ring', '--------', 'Item Level: 80', '--------', '{ Prefix Modifier "Robust" (Tier: 5) — Life }', '+52(40-59) to maximum Life', '{ Suffix Modifier "of the Drake" (Tier: 3) — Elemental, Fire, Resistance }', '+33(31-35)% to Fire Resistance', '{ Suffix Modifier "of the Cloud" (Tier: 7) — Elemental, Lightning, Resistance }', '+12(11-15)% to Lightning Resistance'].join('\n')
const item = () => { const p = parseItem(ds, ring); assert.ok(p.ok); return p.item }
const groups = (q: object) => (q as { query: { stats: { type: string; filters: { id: string }[] }[] } }).query.stats
test('hazır filtre: tek tek dirençler yerine toplamı aranır; hızlı tam değeri, geniş düşüğünü ister', () => {
  const rows = marketRows(ds, item()), res = rows.find((r) => r.id === 'res')!, on = (e: ReturnType<typeof presetEdits>) => rows.filter((r) => e[r.id]!.on).map((r) => r.id)
  assert.equal(res.value, 45); assert.equal(res.parts!.length, 2)
  const quick = presetEdits(rows, 'quick', 10, () => 2), wide = presetEdits(rows, 'wide', 10, () => 2), base = presetEdits(rows, 'base', 10, () => 2)
  assert.deepEqual(on(quick), on(wide)); assert.ok(on(wide).includes('res')); assert.ok(rows.every((r) => !/% to (Fire|Lightning) Resistance/.test(r.label) || !wide[r.id]!.on))
  assert.deepEqual([quick.res!.min, wide.res!.min], ['45', '41']); assert.deepEqual(on(base), ['ilvl'])
})
test('girişsiz arama: site tek mod grubu tanır; tür genişletme ve çift anlamlı satır yalnızca sitede açılan aramaya girer', () => {
  const it = item(), rows: Row[] = [...marketRows(ds, it), { id: 'u', kind: 'mod', label: 'çift', side: null, ids: ['explicit.stat_1', 'explicit.stat_2'], any: ['explicit.stat_1', 'explicit.stat_2'], value: 5, flip: false }]
  const all = Object.fromEntries(rows.map((r) => [r.id, { on: true, min: String(r.value ?? ''), max: '' }])), guest = groups(buildQuery(it, rows, all, FORM, true)), full = groups(buildQuery(it, rows, all, FORM))
  assert.deepEqual(guest.map((g) => g.type), ['and']); assert.ok(guest[0]!.filters.length >= 4 && !JSON.stringify(guest).includes('stat_2"')); assert.ok(full.length > 2)
})
test('craftlanmayan eşya araması: ad, taban, gem seviyesi ve seçili süzgeçler', () => {
  const f = { status: 'securable', currency: '', listed: '' } as const
  assert.deepEqual(plainQuery({ type: 'Heavy Belt', name: 'Headhunter' }, f), { query: { status: { option: 'securable' }, name: 'Headhunter', type: 'Heavy Belt', stats: [{ type: 'and', filters: [] }] }, sort: { price: 'asc' } })
  const q = JSON.parse(JSON.stringify(plainQuery({ type: 'Uncut Skill Gem', level: 19 }, { ...f, currency: 'divine', listed: '1day' }))).query
  assert.deepEqual(q.filters, { trade_filters: { filters: { price: { option: 'divine' }, indexed: { option: '1day' } } }, misc_filters: { filters: { gem_level: { min: 19 } } } })
})
