import type { Quote } from './scout.ts'
import type { Dataset } from './types.ts'

/**
 * An unidentified Unique doesn't say which one it is: the game only writes its base, "Stellar Amulet". Several Uniques can share a base
 * and their prices can be far apart, so the app lists all of them.
 */
const bare = (base: string) => base.replace(/^(?:(?:Superior|Exceptional|Vestigial|Runemastered|Runeforged)\s+)+/, '').replace('Precursor ', '')
/** Every Unique that drops on this base. The game data knows them all, also the ones nobody sells; a brand-new one may only be known by its price. */
export function familyOf(ds: Pick<Dataset, 'uniques'>, base: string, quotes: Pick<Quote, 'n' | 'k' | 'b'>[]): string[] {
  const want = bare(base), known = ds.uniques ?? {}, named = new Set(Object.values(known).flat())
  return [...new Set([...Object.entries(known).flatMap(([b, names]) => (bare(b) === want ? names : [])), ...quotes.flatMap((q) => (q.k === 'Unique' && q.b && bare(q.b) === want && !named.has(q.n) && q.n !== 'INCOMPLETE' ? [q.n] : []))])] // INCOMPLETE: a leftover of the game's makers
}
/** The base a Unique has today. The price source still has the old one for some. */
export const baseOf = (ds: Pick<Dataset, 'uniques'>, name: string): string | undefined => Object.entries(ds.uniques ?? {}).find(([, names]) => names.includes(name))?.[0]
