import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { interactions, vaalChecklist } from '../src/core/abyss.ts'
import { buildActions } from '../src/core/actions.ts'
import { propose, rateItem } from '../src/core/advice.ts'
import { OUT_OF_SCOPE } from '../src/core/coverage.ts'
import { checkTargets, nextSteps } from '../src/core/goal.ts'
import { cardOf, type Event } from '../src/core/guide.ts'
import { EMPTY, record, trailOf } from '../src/core/heroes.ts'
import { clues } from '../src/core/howto.ts'
import { capital, either, language, locale, percent, s, setLanguage, T, termsFrom } from '../src/core/lang.ts'
import { parseItem } from '../src/core/parse.ts'
import { SNAPSHOT } from '../src/core/price-snapshot.ts'
import { reachAll } from '../src/core/reach.ts'
import { recipeStates, recipes } from '../src/core/recipes.ts'
import { tryAction } from '../src/core/simulate.ts'
import { sourcesOf } from '../src/core/sources.ts'
import type { Dataset, Item } from '../src/core/types.ts'
import * as S from './samples.ts'

/* Runs in English, the default. Everything the core can say about many items must be English. */
const ds: Dataset = JSON.parse(fs.readFileSync(new URL('../data/craft-data.json', import.meta.url), 'utf8'))
const TURKISH = /[ğşıİĞŞçöüÇÖÜ]|(?<!['’])\b(ve|veya|icin|ile|bir|bu|yok|var|gibi|itemin?e?|itemi|mod(u|un|lar)|yeni|eski|hedef|fiyat|adet|tane(si)?|olmaz|gelir|seviye|dolu|saat|dakika|saniye|kalite|rastgele|normalde)\b/i
/** Words from the game's own data that have such letters ("Mjölner"); they are taken out before a text is checked. */
const GAME = new Set(JSON.stringify(ds).match(/[\p{L}']*[ğşıİĞŞçöüÇÖÜ][\p{L}']*/gu) ?? [])
const bare = (t: string) => t.replace(/[\p{L}']*[ğşıİĞŞçöüÇÖÜ][\p{L}']*/gu, (w) => (GAME.has(w) ? '' : w))
const texts = (x: unknown, seen = new Set<unknown>()): string[] => {
  if (typeof x === 'string') return [x]
  if (!x || typeof x !== 'object' || seen.has(x) || x instanceof RegExp) return []
  seen.add(x)
  return (x instanceof Map || x instanceof Set ? [...x].flat() : Object.values(x)).flatMap((v) => texts(v, seen))
}
const english = (what: string, x: unknown) => { for (const t of texts(x)) assert.doesNotMatch(bare(t), TURKISH, what) }

test('English is the default, and both languages follow their own rules', () => {
  assert.equal(language(), 'en'); assert.equal(T('yes', 'evet'), 'yes'); assert.equal(percent(12), '12%'); assert.equal(`1 mod${s(1)}, 2 mod${s(2)}`, '1 mod, 2 mods')
  assert.equal(either(['a', 'b', 'c']), 'a, b or c'); assert.equal((1234.5).toLocaleString(locale()), '1,234.5')
  setLanguage('tr')
  assert.equal(T('yes', 'evet'), 'evet'); assert.equal(percent(12), '%12'); assert.equal(capital('iki'), 'İki'); assert.equal(either(['a', 'b']), 'a veya b'); assert.equal((1234.5).toLocaleString(locale()), '1.234,5')
  setLanguage('en'); assert.equal(capital('item'), 'Item')
})

test('the terms of the game follow the app until the player picks a language for them', () => {
  assert.equal(termsFrom({}), null); assert.equal(termsFrom({ turkish: true }), null) // what 0.19.0 saved for everybody, English players too
  assert.equal(termsFrom({ turkish: false }), 'en') // the switch that left them English in a Turkish app
  assert.equal(termsFrom({ terms: 'tr', turkish: false }), 'tr'); assert.equal(termsFrom({ terms: 'en' }), 'en'); assert.equal(termsFrom({ terms: 'de' }), null)
})

test('the crafting core speaks English about every kind of item', () => {
  const actions = buildActions(ds), price = (n: string) => SNAPSHOT[n] ?? null
  english('actions', actions); english('out of scope', OUT_OF_SCOPE.map((o) => o.why))
  const items: Item[] = []
  for (const [k, t] of Object.entries(S)) if (typeof t === 'string' && k !== 'TURKISH') { const r = parseItem(ds, t); if (r.ok) items.push(r.item) }
  assert.ok(items.length > 8)
  const kinds = new Set(items.map((i) => i.baseDef!.k))
  for (const [n, b] of Object.entries(ds.bases)) if (!kinds.has(b.k)) {
    const r = parseItem(ds, `Item Class: X\r\nRarity: Rare\r\nTest Thing\r\n${n}\r\n--------\r\nItem Level: 82`)
    if (r.ok) { kinds.add(b.k); items.push(r.item, { ...r.item, rarity: 'Normal' }, { ...r.item, rarity: 'Magic' }, { ...r.item, corrupted: true }) }
  }
  assert.ok(kinds.size > 20, String(kinds.size))
  for (const item of items) {
    const what = `${item.rarity} ${item.base}`
    const rating = rateItem(ds, item), reach = reachAll(ds, item, actions)
    english(`${what}: rating`, rating?.mods.map((m) => [m.why, m.worth.why])); english(`${what}: rating text`, (rating as { text?: string } | null)?.text)
    english(`${what}: reach`, reach.map((r) => [r.why, r.worth.why, [...r.ways.values()].flat().map((w) => w.need)]))
    english(`${what}: recipes`, recipes(ds, item)); english(`${what}: recipe states`, recipeStates(ds, item, actions).map((r) => r.blocked))
    english(`${what}: sources`, sourcesOf(ds, item).map((x) => Object.values(x).filter((v) => typeof v === 'string')))
    english(`${what}: clues`, clues(item)); english(`${what}: vaal`, vaalChecklist(item))
    for (const side of ['p', 's', null] as const) for (const echoes of [true, false]) english(`${what}: abyss`, interactions(item, { side, lord: 'Amanamu', echoes, putrefaction: echoes }))
    english(`${what}: blocked`, actions.map((a) => { const r = tryAction(ds, item, a, new Set(a.omens.slice(0, 1)), () => 0.4); return typeof r === 'string' ? r : r.text }))
    if (rating) {
      const plans = propose(ds, item, actions, price, rating.theme); english(`${what}: proposals`, plans.map((p) => [p.name, p.about]))
      const targets = plans.at(-1)?.targets ?? []; const c = checkTargets(item, targets, ds)
      english(`${what}: targets`, [c.problems, c.statuses.map((x) => x.why), nextSteps(item, targets, actions).map((x) => Object.values(x).filter((v) => typeof v === 'string'))])
    }
  }
})

test('the campaign guide speaks English in every area', () => {
  const g = ds.guide!, none = new Set<string>(), all = g.areas.map((a): Event => ['1', a.id])
  for (const a of g.areas) for (const before of [[], all]) { const c = cardOf(g, trailOf(g, record(g, EMPTY, [...before, ['2', a.id]], '').heroes.at(-1)), none, new Set()); if (c) english(a.n, [c.why, c.steps.map((x) => [x.text, x.perm, x.loot ?? ''])]) }
})
test('every text in the source has both languages', () => {
  const files = fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/lang\.ts$/.test(f))
  for (const f of files) {
    const code = fs.readFileSync(path.join('src', f), 'utf8')
    if (/guide-text\.ts$|core.(?:from-turkish|turkish|turkish-names|game-names|rewards|stash-search)\.ts$/.test(f)) continue // they read Turkish or hold both languages side by side; what they say is checked on its own
    if (/[ğşıİĞŞ]/.test(code)) assert.match(code, /\bT\(/, `${f} has Turkish text but never asks for the language`)
    // Main keeps running when the language changes: a text worked out once at the start would stay in the old language
    if (/^main/.test(f)) for (const l of code.split('\n')) assert.doesNotMatch(l, /^(export )?const \w+(: [^=]+)? = (T\(|\[?\{?[^=>]*\bT\()(?!.*=>)/, `${f}: ${l.slice(0, 120)}`)
  }
})
