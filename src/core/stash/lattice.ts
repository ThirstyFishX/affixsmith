import type { Picture } from '../plates.ts'

/**
 * Finds a window that shows its items on a grid of 12 by 12 cells, wherever it stands: War Spoils, for example. Its title says too little, since it is written in the language of the game, but the thin light lines between the cells are the same
 * everywhere: nothing else on the screen has thirteen of them side by side and thirteen on top of each other.
 */
export const CELLS = { across: 12, down: 12 }
/** How much lighter than both of its sides a line has to be, and how far from it that is looked at, in cells. */
const LIGHTER = 4, SIDE = 1 / 22
/** Share of the lines that has to be there. Items cover a part of them. The inventory has only five rows and gets to 0.45 at most. */
const ENOUGH = 0.5
/** How many cells the first look can be off, and how much more of the lines the outer cells need than what is next to them. Measured on War Spoils: 0.44, and below 0.1 one cell further. */
const OFF = 2, CLEAR = 0.2

/** Where its cells start, in pixels: the top left corner. null: there is no such window. step: from one cell to the next. */
export function latticeAt(img: Picture, step: number): { x: number; y: number } | null {
  const { data, width: W, height: H } = img, wide = step * CELLS.across, tall = step * CELLS.down, d = Math.max(2, Math.round(step * SIDE))
  if (W < wide + 2 || H < tall + 2) return null
  const light = new Uint8Array(W * H)
  for (let i = 0, o = 0; i < light.length; i++, o += 4) light[i] = (77 * data[o]! + 151 * data[o + 1]! + 28 * data[o + 2]!) >> 8
  // How many pixels of a line there are above this one in its column, and left of this one in its row
  const down = new Uint16Array(W * (H + 1)), right = new Uint16Array((W + 1) * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const at = y * W + x, l = light[at]! - LIGHTER
    down[at + W] = down[at]! + (x >= d && x < W - d && l > light[at - d]! && l > light[at + d]! ? 1 : 0)
    right[at + y + 1] = right[at + y]! + (y >= d && y < H - d && l > light[at - d * W]! && l > light[at + d * W]! ? 1 : 0)
  }
  const columns = Array.from({ length: CELLS.across + 1 }, (_, i) => Math.round(i * step)), rows = Array.from({ length: CELLS.down + 1 }, (_, i) => Math.round(i * step)), w = Math.round(wide), h = Math.round(tall), all = columns.length * h + rows.length * w
  let best = { x: 0, y: 0, share: 0 }
  for (let y = 0; y + h < H; y++) for (let x = 0; x + w < W; x++) {
    let sum = 0
    // Four lines each tell whether the rest is worth it
    for (let i = 0; i < 13; i += 4) { const c = x + columns[i]!, r = (y + rows[i]!) * (W + 1) + x; sum += down[(y + h) * W + c]! - down[y * W + c]! + right[r + w]! - right[r]! }
    if (sum < best.share * all * 0.2) continue
    for (let i = 0; i < 13; i++) if (i % 4) { const c = x + columns[i]!, r = (y + rows[i]!) * (W + 1) + x; sum += down[(y + h) * W + c]! - down[y * W + c]! + right[r + w]! - right[r]! }
    if (sum > best.share * all) best = { x, y, share: sum / all }
  }
  if (best.share < ENOUGH) return null
  // Items hide the lines at the edge they lie at, and the frame of the window can look like one more: the lines end where the cells end, so the row or column next to the right place has none
  const s = Math.round(step), lines = (x: number, y: number, w: number, h: number): number => { // of the cells in this part
    const l = Math.max(0, x), r = Math.min(W, x + w), t = Math.max(0, y), b = Math.min(H, y + h)
    let sum = 0
    if (r <= l || b <= t) return 0
    if (h > w) for (const j of rows) { const at = (Math.min(H - 1, Math.max(0, y + j))) * (W + 1); sum += right[at + r]! - right[at + l]! } else for (const i of columns) { const c = Math.min(W - 1, Math.max(0, x + i)); sum += down[b * W + c]! - down[t * W + c]! }
    return sum / (13 * step)
  }
  /** The first and the last row and column, against what is next to them. */
  const ends = (x: number, y: number): number => Math.min(lines(x, y, s, h), lines(x + w - s, y, s, h), lines(x, y, w, s), lines(x, y + h - s, w, s)) - Math.max(lines(x - s, y, s, h), lines(x + w, y, s, h), lines(x, y - s, w, s), lines(x, y + h, w, s))
  let at = { x: 0, y: 0, clear: 0 }
  for (let j = -OFF; j <= OFF; j++) for (let i = -OFF; i <= OFF; i++) { const x = best.x + Math.round(i * step), y = best.y + Math.round(j * step), clear = ends(x, y); if (clear > at.clear) at = { x, y, clear } }
  return at.clear >= CLEAR ? { x: at.x, y: at.y } : null
}
