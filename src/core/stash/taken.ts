/** What a click in the game means for the prices that stand on a stash tab. Nothing is sent to the game: this only follows where the player clicked. */

/** A place in the game, in game heights from its top left corner. */
export interface Spot { x: number; y: number; w: number; h: number }

/** The grid of the open inventory, at the right edge of the game: an item put down there leaves the tab as it is. */
const BAG = { wide: 0.62, top: 0.5, bottom: 0.83 }
/**
 * x, y: where the click was, in game heights; wide: the width of the game; ctrl: it was held, which sends an item from the inventory into the tab, also onto a stack whose price is on the screen. A number: the item at that place in the list was taken, only its price
 * goes. 'keep': the tab still shows the same items. 'gone': it may show something else now (another tab, a button, a closed window).
 */
export function afterClick(x: number, y: number, wide: number, spots: readonly Spot[], ctrl = false): number | 'keep' | 'gone' {
  if (!spots.length) return 'gone' // the list of an Expedition, or only a message
  const at = spots.findIndex((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h)
  if (at >= 0) return at
  return !ctrl && x >= wide - BAG.wide && x <= wide && y >= BAG.top && y <= BAG.bottom ? 'keep' : 'gone'
}
/** The places the page sent with its labels; anything that isn't a place is left out. */
export const spotsOf = (raw: unknown): Spot[] => (Array.isArray(raw) ? (raw as Spot[]).slice(0, 2000).map((s) => ({ x: Number(s?.x), y: Number(s?.y), w: Number(s?.w), h: Number(s?.h) })) : [])
