import type { Edit } from './market.ts'

/** The results of the last few things searched for, the newest first. In memory only: they survive a change of page, and are gone when the app closes. */
export function createRecent<S extends { /** What it was searched for: an item, or a thing that only has a price. */ of: object; league: string }>(most = 6) {
  let kept: S[] = []
  /** The text an item was read from. The same item copied again is another object, but it has the same text. */
  const texts = new WeakMap<object, string>(), textOf = (of: object): string | null => texts.get(of) ?? null
  /** What makes two of them the same: the text of an item; of an orb or a gem what it is, however many there are. null: a trial, which can't be called back. */
  const sameOf = (of: object): string | null => ('names' in of ? JSON.stringify({ ...of, stack: 0, auto: 0, from: null }) : textOf(of))
  return {
    tell: (of: object, text: string): void => { texts.set(of, text) },
    textOf,
    of: (of: object): S | null => kept.find((k) => k.of === of) ?? null,
    /** New results for something that is in the list stay where they are, so the row doesn't move under the mouse. */
    keep(s: S): void {
      const id = sameOf(s.of)
      kept = kept.some((k) => k.of === s.of) ? kept.map((k) => (k.of === s.of ? s : k)) : [s, ...kept.filter((k) => id === null || sameOf(k.of) !== id)].slice(0, most)
    },
    /** The ones that can be brought back, for this league: a price from another league is none here. */
    list: (league: string): S[] => kept.filter((k) => k.league === league && sameOf(k.of) !== null),
    /** New craft data: the items were read with the old one. */
    forget: (): void => { kept = [] },
  }
}
/** The values a filter lets through. */
export const span = (e: Pick<Edit, 'min' | 'max'>): string => (e.min && e.max ? (e.min === e.max ? e.min : `${e.min}–${e.max}`) : e.min ? `≥ ${e.min}` : e.max ? `≤ ${e.max}` : '✓')
