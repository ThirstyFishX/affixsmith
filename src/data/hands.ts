import { buildActions } from '../core/actions.ts'
import { unknownItems } from '../core/coverage.ts'
import { type GameTurkish } from '../core/from-turkish.ts'
import { BY_NAME, hasCategory } from '../core/market.ts'
import { template } from '../core/parse.ts'
import type { Dataset, Item } from '../core/types.ts'
import { onSite } from './build.ts'
import { newKinds, noNumbers } from './temple.ts'
import { lineStats } from './trade-lines.ts'

/**
 * The data follows the game by itself, but some things ship with the app and are kept by hand: the steps of the campaign guide, the crafting methods, the
 * filters and categories of the trade site. This says what a patch brought that they don't cover yet. The app leaves such a thing
 * out and never guesses, and the data workflow tells the owner once (scripts/publish-data.mjs).
 */
export function handsNeeded(prev: Dataset, next: Dataset, /** Troops the app knows by sight (data/troop-looks.json). */ seen: readonly string[] = [], /** The data that ships with the app: whatever is missing there has been looked at. */ shipped?: Dataset): string[] {
  const about: Record<string, (d: Dataset) => string[]> = {
    'campaign guide, src/data/guide-text.ts': (d) => d.guide?.gaps ?? [],
    'no crafting method yet, src/core/actions.ts': (d) => unknownItems(d, buildActions(d)),
    'no picture of the troop yet, npm run troops': (d) => (seen.length ? (d.troops ?? []).filter((t) => !seen.includes(t.id)).map((t) => t.n) : []),
    'a troop does something new, src/core/army/troops.ts': (d) => (d.troops ?? []).flatMap((t) => (t.odd ?? []).map((x) => `${t.n}: ${x}`)),
    'a temple room the app does not know, src/core/temple/rooms.ts': (d) => newKinds(d.temple),
    'a temple room lost its number on poe2db, src/data/temple.ts': (d) => noNumbers(d.temple),
    'no category on the trade site, src/core/market.ts': (d) => Object.values(d.bases).filter((b) => !BY_NAME.has(b.k) && !hasCategory({ baseDef: b } as Item)).map((b) => b.k),
    'no filter on the trade site, scripts/site-lines.mjs': (d) => [
      ...d.mods.filter((m) => !onSite(m)).map((m) => m.x), ...d.augments.flatMap((a) => a.fx.flatMap((f) => f.x)).filter((x) => !lineStats(template(x), 'rune').length),
    ],
  }
  const out = Object.entries(about).flatMap(([what, of]) => { const had = new Set([prev, ...(shipped ? [shipped] : [])].flatMap(of)), now = [...new Set(of(next))].filter((x) => !had.has(x)).map((x) => x.replace(/\s+/g, ' ')); return now.length ? [`${what}: ${now.slice(0, 8).join(', ')}${now.length > 8 ? ` and ${now.length - 8} more` : ''}`] : [] })
  // The same item, but it does something else: the method that uses it may be wrong now
  const was = new Map(Object.values(prev.currencies).map((c) => [c.id, c.d.replace(/\s+/g, ' ').trim()])), used = new Set(buildActions(next).flatMap((a) => [a.name, ...a.omens]))
  const other = Object.entries(next.currencies).filter(([n, c]) => used.has(n) && was.has(c.id) && was.get(c.id) !== c.d.replace(/\s+/g, ' ').trim()).map(([n, c]) => `${n} ("${c.d}")`)
  return [...out, ...(prev.temple && !next.temple ? ['no temple rooms were read, the app goes on with its own table, src/data/temple.ts'] : []), ...(other.length ? [`works differently now, src/core/actions.ts: ${other.join(', ')}`] : [])]
}

/** New names the table of a Turkish game doesn't have. Only for the log: many are written the same in both languages, and an unknown one is simply left as it is. */
export function untranslated(prev: Dataset, next: Dataset, tr: Pick<GameTurkish, 'names' | 'uniques'>): string[] {
  const names = (d: Dataset) => [...Object.keys(d.currencies), ...Object.keys(d.bases), ...d.augments.map((a) => a.n), ...Object.values(d.uniques ?? {}).flat(), ...Object.keys(d.skillArt)].filter((n) => !/DNT|UNUSED/.test(n))
  const known = new Set([...Object.values(tr.names), ...Object.values(tr.uniques), ...names(prev)])
  return [...new Set(names(next))].filter((n) => !known.has(n))
}
