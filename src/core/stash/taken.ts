/** What a click in the game means for the prices that stand on a stash tab. Nothing is sent to the game: this only follows where the player clicked. */

/** A place in the game, in game heights from its top left corner. */
export interface Spot { x: number; y: number; w: number; h: number }

/** The open inventory, at the right edge of the game: how far it reaches from there, and where its grid is. */
export const BAG = { wide: 0.62, top: 0.535, bottom: 0.8 }
/** A click there is still one on the inventory. */
const EDGE = 0.03
/** What still stands next to the right things. gone: the prices at these places of the list go; old: one side holds something else now, so the next press of the key reads it anew. 'gone': nothing holds; null: everything does. */
export type After = { gone: number[]; old: boolean } | 'gone' | null
const inBag = (x: number, y: number, wide: number) => x >= wide - BAG.wide && x <= wide && y >= BAG.top - EDGE && y <= BAG.bottom + EDGE
const sides = (wide: number, spots: readonly Spot[]) => { const bag: number[] = [], tab: number[] = []; spots.forEach((s, i) => (inBag(s.x + s.w / 2, s.y + s.h / 2, wide) ? bag : tab).push(i)); return { bag, tab } }
/** The tab may show something else now (another tab, a button, a closed window). The inventory doesn't change with it. */
export function afterTab(wide: number, spots: readonly Spot[]): After {
  const { bag, tab } = sides(wide, spots)
  return !bag.length ? 'gone' : tab.length ? { gone: tab, old: true } : null
}
/** x, y: where the click was, in game heights; wide: the width of the game; ctrl: it was held, which sends an item to the other side, also onto a stack whose price is on the screen. */
export function afterClick(x: number, y: number, wide: number, spots: readonly Spot[], ctrl = false): After {
  if (!spots.length) return 'gone' // the list of an Expedition, or only a message
  const { bag, tab } = sides(wide, spots), at = spots.findIndex((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h), here = at < 0 ? [] : [at]
  if (inBag(x, y, wide)) {
    if (ctrl) return { gone: [...here, ...tab], old: tab.length > 0 } // it went into the tab
    return at < 0 ? { gone: bag, old: bag.length > 0 } : { gone: here, old: false } // something was put down: the total of the inventory isn't right anymore
  }
  if (at >= 0) return ctrl ? { gone: [...here, ...bag], old: bag.length > 0 } : { gone: here, old: false }
  return bag.length && x >= wide - BAG.wide ? null : afterTab(wide, spots) // what the character wears is no part of either
}
/** The wheel turns the pages of the stash, with Ctrl from anywhere. Over the inventory it does nothing. */
export const afterWheel = (x: number, wide: number, spots: readonly Spot[], ctrl: boolean): After => (!spots.length ? 'gone' : ctrl || x < BAG.wide ? afterTab(wide, spots) : null)
/** The places the page sent with its labels; anything that isn't a place is left out. */
export const spotsOf = (raw: unknown): Spot[] => (Array.isArray(raw) ? (raw as Spot[]).slice(0, 2000).map((s) => ({ x: Number(s?.x), y: Number(s?.y), w: Number(s?.w), h: Number(s?.h) })) : [])
