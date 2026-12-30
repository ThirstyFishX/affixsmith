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

/** The named thing as an item without any mods, for the price page. It has no text of its own, because the game never copied it. */
export function typedItem(ds: Dataset, w: Wanted): Item | null {
  const def = ds.bases[w.base]
  if (!def) return null
  return {
    cls: def.c, rarity: w.what === 'unique' ? 'Unique' : 'Rare', name: w.name, base: w.base, baseDef: def, ilvl: 0, corrupted: false, sanctified: false, mirrored: false, unidentified: false,
    sockets: 0, runes: [], quality: null, props: [], extras: [], detailed: false, mods: [], typed: w,
  }
}
