import { everyChoice } from '../data/trade-choices.ts'
import { supportGems } from './gem-line.ts'
import { BY_NAME, CLASSES, hasCategory } from './market.ts'
import type { BaseDef, Dataset, Item, Wanted } from './types.ts'

/** Everything that can be named: the classes first, then the Uniques, then the bases. */
export function everyWanted(ds: Dataset): Wanted[] {
  const classes = new Map<string, Wanted>(), bases: Wanted[] = [], sold = (b: BaseDef) => hasCategory({ baseDef: b }) || BY_NAME.has(b.k)
  for (const [base, b] of Object.entries(ds.bases)) {
    if (!b.p) continue // the game has no mods for it, so nobody can have one
    if (!sold(b)) continue
    bases.push({ name: base, what: 'base', base })
    if (hasCategory({ baseDef: b }) && !/^(?:Time-Lost|Golden) /.test(base)) classes.set(b.c, classes.get(b.c) ?? { name: b.c, what: 'class', base })
  }
  const uniques = Object.entries(ds.uniques ?? {}).flatMap(([base, names]) => (ds.bases[base] ? names.map((name): Wanted => ({ name, what: 'unique', base })) : []))
  const at = (w: Wanted) => CLASSES.indexOf(ds.bases[w.base]!.k)
  return [...[...classes.values()].sort((a, b) => at(a) - at(b)), ...uniques, ...bases]
}

/** Something that is sold but has no mods: it opens the page such things have. */
export interface Sold { name: string; what: 'gem' | 'support' | 'key' | 'other' }
/** The keys of trials: what they are worth depends on the level of their areas. */
const KEY = /\bBarya$|^Inscribed Ultimatum$|^Expedition Logbook$/
/** Everything else that can be named: gems, the keys of trials, and what has a known price. */
export function everySold(ds: Dataset, priced: string[]): Sold[] {
  const levelled = new Set(everyChoice('explicit').flatMap((l) => /^¤ to level of all (.+) skills$/.exec(l)?.[1] ?? [])), out = new Map<string, Sold>(), add = (name: string, what: Sold['what']) => { if (!out.has(name) && !ds.bases[name]) out.set(name, { name, what }) }
  for (const n of Object.keys(ds.skillArt)) if (levelled.has(n.toLowerCase())) add(n, 'gem') // the names the site has a level for; the game data also has skills nobody can own
  for (const n of Object.keys(ds.others ?? {})) if (KEY.test(n)) add(n, 'key')
  for (const n of priced) add(n, 'other')
  for (const n of supportGems(ds.others)) add(n, 'support')
  return [...out.values()]
}

/** The named thing as an item without any mods, for the price page. It has no text of its own, because the game never copied it. */
export function typedItem(ds: Dataset, w: Wanted): Item | null {
  const def = ds.bases[w.base]
  if (!def) return null
  return {
    cls: def.c, rarity: w.what === 'unique' ? 'Unique' : 'Rare', name: w.name, base: w.base, baseDef: def, ilvl: 0, corrupted: false, sanctified: false, mirrored: false, unidentified: false,
    sockets: 0, runes: [], quality: null, props: [], extras: [], detailed: false, mods: [], typed: w,
  }
}
