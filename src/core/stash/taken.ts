/** What a click in the game means for the prices that stand on a stash tab. Nothing is sent to the game: this only follows where the player clicked. */

/** A place in the game, in game heights from its top left corner. */
export interface Spot { x: number; y: number; w: number; h: number }

/** The open inventory, at the right edge of the game: how far it reaches from there, and where its grid is. */
export const BAG = { wide: 0.62, top: 0.535, bottom: 0.8 }
/** A click there is still one on the inventory. */
const EDGE = 0.03
/**
 * x, y: where the click was, in game heights; wide: the width of the game; ctrl: it was held, which sends an item to the other side, also onto a stack whose price is on the screen. A list: the prices of the items at these places go, the others
 * still stand next to the right things. 'gone': the tab may show something else now (another tab, a button, a closed window).
 */
export function afterClick(x: number, y: number, wide: number, spots: readonly Spot[], ctrl = false): number[] | 'gone' {
  if (!spots.length) return 'gone' // the list of an Expedition, or only a message
  const inBag = (x: number, y: number) => x >= wide - BAG.wide && x <= wide && y >= BAG.top - EDGE && y <= BAG.bottom + EDGE, bag = spots.flatMap((s, i) => (inBag(s.x + s.w / 2, s.y + s.h / 2) ? [i] : []))
  const at = spots.findIndex((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h), here = at < 0 ? [] : [at]
  if (inBag(x, y)) {
    if (ctrl) return bag.length < spots.length ? 'gone' : here // it went into the tab
    return at < 0 ? bag : here // something was put down: the total of the inventory isn't right anymore
  }
  return at < 0 ? 'gone' : ctrl ? [...here, ...bag] : here
}
/** The places the page sent with its labels; anything that isn't a place is left out. */
export const spotsOf = (raw: unknown): Spot[] => (Array.isArray(raw) ? (raw as Spot[]).slice(0, 2000).map((s) => ({ x: Number(s?.x), y: Number(s?.y), w: Number(s?.w), h: Number(s?.h) })) : [])
