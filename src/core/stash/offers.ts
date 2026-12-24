/** The list under the total when the Favours window of a Ritual was read: what is worth the Tribute, the best first. */

/** An item with a price that is still in the window. */
export interface Priced { names: string[]; /** The cheapest of the names, whose price counts. */ name: string; count: number; /** The price of all of them together, in Exalted. */ total: number; /** Items with the same picture that cost more. */ more: boolean; sure: boolean; unique?: true | undefined }
/** A line of the list. */
export interface Offer { name: string; count: number; total: number; /** It can be one that costs more: the price is the least it can be. */ least: boolean; /** The amount or the rolls aren't certain. */ rough: boolean; unique: boolean }
/** This many lines fit next to the window; the rest is one line. */
export const LINES = 14

/** The same item twice becomes one line. rest: what the last line stands for, if there are more than fit. */
export function offersOf(items: readonly Priced[], lines = LINES): { list: Offer[]; rest: Pick<Offer, 'total' | 'least' | 'rough'> & { n: number } | null } {
  const by = new Map<string, Offer>()
  for (const i of items) {
    const key = `${i.names.join('|')}${i.unique ? '|unique' : ''}`, o = by.get(key)
    if (o) { o.count += i.count; o.total += i.total; o.rough ||= !i.sure } else by.set(key, { name: i.name, count: i.count, total: i.total, least: i.more, rough: !i.sure || !!i.unique, unique: !!i.unique })
  }
  const all = [...by.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)), fit = all.length > lines ? lines - 1 : lines, over = all.slice(fit)
  return { list: all.slice(0, fit), rest: over.length ? { n: over.length, total: over.reduce((a, o) => a + o.total, 0), least: over.some((o) => o.least), rough: over.some((o) => o.rough) } : null }
}
