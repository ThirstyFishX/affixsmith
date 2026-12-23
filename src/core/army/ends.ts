import { spotsOf, type Spot } from '../stash/taken.ts'

/** What closes a screen of the game, so that what is drawn over it has to go too: a click on one of these places, or one outside of this part of the screen. walks: it closes when the character walks away, which with the keyboard needs no click. */
export interface Ends { at: Spot[]; within: Spot | null; walks?: boolean }

const on = (x: number, y: number, s: Spot): boolean => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h
/** Did a click here close it? */
export const isEnd = (x: number, y: number, e: Ends): boolean => e.at.some((s) => on(x, y, s)) || (!!e.within && !on(x, y, e.within))
/** What the page sent; anything that isn't a place is left out. */
export function endsOf(raw: unknown): Ends {
  const e = raw as Partial<Ends> | null | undefined, good = (s: Spot) => [s.x, s.y, s.w, s.h].every(Number.isFinite)
  return { at: spotsOf(e?.at).filter(good), within: spotsOf([e?.within]).filter(good)[0] ?? null, ...(e?.walks === true ? { walks: true } : {}) }
}
