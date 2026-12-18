import type { Quote } from './scout.ts'
import type { Dataset } from './types.ts'

/**
 * An unidentified Unique doesn't say which one it is: the game only writes its base, "Stellar Amulet". Several Uniques can share a base
 * and their prices can be far apart, so the app lists all of them.
 */
const bare = (base: string) => base.replace(/^(?:(?:Superior|Exceptional|Vestigial|Runemastered|Runeforged)\s+)+/, '').replace('Precursor ', '')
/**
 * Every Unique known for this base. The game data has them all, also the ones nobody sells; the price source adds brand-new ones and, for
 * a few, the base they used to have. One too many does no harm, a missing one could be the expensive one.
 */
export function familyOf(ds: Pick<Dataset, 'uniques'>, base: string, quotes: Pick<Quote, 'n' | 'k' | 'b'>[]): string[] {
  const want = bare(base)
  return [...new Set([...Object.entries(ds.uniques ?? {}).flatMap(([b, names]) => (bare(b) === want ? names : [])), ...quotes.flatMap((q) => (q.k === 'Unique' && q.b && bare(q.b) === want && q.n !== 'INCOMPLETE' ? [q.n] : []))])] // INCOMPLETE: a leftover of the game's makers
}
