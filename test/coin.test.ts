import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { buildActions } from '../src/core/actions.ts'
import { rateItem } from '../src/core/advice.ts'
import { canBeRare, canCraft, slots, tiersOf } from '../src/core/engine.ts'
import { createReader, type GameTurkish } from '../src/core/from-turkish.ts'
import { buildQuery, marketRows, presetEdits, type Form } from '../src/core/market.ts'
import { parseItem, template } from '../src/core/parse.ts'
import { findable, ranking } from '../src/core/sift.ts'
import type { Dataset, Item } from '../src/core/types.ts'

/** Prospero's Coin: craft'ı yok, yalnızca fiyatına bakılır. Metinler oyunun yazdığı biçimde, burada kuruldu. */
const ds: Dataset = JSON.parse(fs.readFileSync('data/craft-data.json', 'utf8')), NAME = "Prospero's Coin", FORM: Form = { league: 'Standard', scope: 'type', rarity: 'any', corrupted: true }
const read = (title: string, mods: string[]): Item => { const p = parseItem(ds, `Item Class: Coin\nRarity: Magic\n${title}\n--------\nItem Level: 71\n--------\n${mods.join('\n')}\n--------\nCorrupted\n`.replace(/\n/g, '\r\n')); assert.ok(p.ok, title); return p.item }
const ids = (i: Item) => i.mods.map((m) => m.def?.id)
/** Fiyat tuşunun yaptığı arama. */
const asked = (i: Item) => { const rows = marketRows(ds, i), worth = ranking(ds, i, rateItem(ds, i)); return { rows, body: buildQuery(i, rows, findable(ds, i, rows, presetEdits(rows, 'wide', 10, worth), worth), FORM) as { query: { type?: string; filters?: Record<string, { filters: Record<string, unknown> }>; stats: { filters: { id: string; value?: { min?: number }; disabled?: boolean }[] }[] } } } }
const TWO = ['{ Prefix Modifier "" (Tier: 2) — Defences }', '13(10-16)% increased Global Armour, Evasion and Energy Shield', '{ Suffix Modifier "- Called Shots" (Tier: 1) — Curse }', '38(35-40)% increased Effect of your Mark Skills']

test('coin: iki modu, kademeleri ve boş yerleri okunur; Rare olamaz, normal craft işlemez', () => {
  const i = read(` ${NAME} - Called Shots`, TWO), tiers = tiersOf(ds, i)
  assert.deepEqual([i.base, i.baseDef!.k, i.corrupted, i.detailed], [NAME, 'Coin', true, true])
  assert.deepEqual(i.mods.map((m) => [m.affix, tiers.get(m.def!)?.tier]), [['p', 2], ['s', 1]])
  assert.deepEqual([canCraft(i), canBeRare(i), slots(i).p.max, slots(i).s.max], [false, false, 1, 1])
  assert.deepEqual(buildActions(ds).filter((a) => { const r = a.run(i); return !r.blocked && !r.irrelevant }).map((a) => a.name).sort(), ["Architect's Orb", 'Mirror of Kalandra'])
})

test('coin: fiyat tuşu adıyla ve iki moduyla, değerlerin biraz altından arar', () => {
  const { rows, body: { query } } = asked(read(` ${NAME} - Called Shots`, TWO)), on = query.stats.flatMap((s) => s.filters).filter((f) => !f.disabled)
  assert.equal(query.type, NAME); assert.ok(!JSON.stringify(query.filters).includes('category'))
  assert.deepEqual(on.map((f) => [f.id, f.value?.min]), rows.filter((r) => r.kind === 'mod').map((r) => [r.ids[0], r.value === 13 ? 12 : 35]))
})

test('coin: iki satıra bölünen mod tek moddur; başlıksız kopya ve yama öncesinin değeri de tanınır', () => {
  const cut = read(` ${NAME} - Watch How I Do It`, ['{ Suffix Modifier "- Watch How I Do It" (Tier: 1) — Attack }', 'Allies in your Presence gain added Attack Damage equal', "to 11(10-12)% of your main hand Weapon's damage"])
  assert.equal(cut.mods.length, 1); assert.ok(cut.mods[0]!.def); assert.equal(marketRows(ds, cut).filter((r) => r.kind === 'mod').length, 1)
  assert.deepEqual(ids(read(` ${NAME} - Called Shots`, TWO.filter((l) => !l.startsWith('{')).map((l) => l.replace(/\(\d+-\d+\)/, '')))), ids(read(` ${NAME} - Called Shots`, TWO)))
  const old = read(` ${NAME} - Back Stabs`, ['{ Suffix Modifier "- Back Stabs" (Tier: 1) }', 'Hits have 36(35-50)% chance to ignore Enemy Monster Physical Damage Reduction']), { rows } = asked(old)
  assert.ok(old.mods[0]!.def); assert.equal(rows.find((r) => r.kind === 'mod')?.value, 36)
})

test("coin: her modu tanınır, sitede filtresi vardır ve iki halinden değeri yüksek olan Tier 1'dir", () => {
  const pool = ds.pools[ds.bases[NAME]!.p]!.normal.map(([i]) => ds.mods[i]!), tiers = tiersOf(ds, read(NAME, ['12% increased Global Armour, Evasion and Energy Shield'])), top = (id: string) => Math.max(0, ...ds.mods.find((m) => m.id === id)!.s.map((s) => Math.abs(s[2])))
  assert.ok(pool.length > 300, `${pool.length}`)
  assert.deepEqual(pool.filter((m) => !m.h?.length || m.h.includes(0)).map((m) => m.x), [])
  const pairs = new Map<string, string[]>(); for (const m of pool) { const k = `${m.t}|${m.g.join()}|${template(m.x)}`; pairs.set(k, [...pairs.get(k) ?? [], m.id]) }
  for (const two of pairs.values()) if (two.length === 2) { const [a, b] = two.map((id) => ({ t: tiers.get(ds.mods.find((m) => m.id === id)!)?.tier, v: top(id) })); if (a!.v !== b!.v) assert.equal(a!.t! < b!.t!, a!.v > b!.v, two.join()) }
})

test("coin: Türkçe oyunun kopyasından da okunur, adı başta da sonda da olsa", () => {
  const { english } = createReader(JSON.parse(fs.readFileSync('data/game-turkish.json', 'utf8')) as GameTurkish)
  for (const title of ["Prospero'nun Sikkesi - Ateş Büyücülüğü Ahdi", "- Ateş Büyücülüğü Ahdi Prospero'nun Sikkesi", "Prospero'nun Sikkesi"]) {
    const e = english(`Eşya Sınıfı: Sikke\nNadirlik: Büyülü\n${title}\n--------\nEşya Seviyesi: 71\n--------\n{ Ön Ek "" (Kademe: 2) — Savunma }\n%12(10—16) küresel zırh, kaçınma ve Enerji Kalkanı artışı\n--------\nBozulmuş\n`), p = parseItem(ds, e.text)
    assert.ok(p.ok, title); assert.deepEqual([p.item.base, p.item.corrupted, e.unknown, !!p.item.mods[0]?.def], [NAME, true, 0, true])
  }
})
