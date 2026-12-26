import type { Picture } from '../plates.ts'

/**
 * Finds a window that shows its items on a grid of cells, wherever it stands and however many cells it has: War Spoils, for example, comes with 12 by 12 and with 8 by 5. Its title says too little, since it is written in the language of the game,
 * but the thin light lines between the cells are the same everywhere, and nothing else on the screen has so many of them at the same distance.
 */
export interface Lattice { /** Where the cells start, in pixels: the top left corner. */ x: number; y: number; /** How many cells there are. */ across: number; down: number }
/** How much lighter than both of its sides a line has to be, and how far from it that is looked at, in cells. */
const LIGHTER = 3, SIDE = 1 / 22
/** From this share of its pixels on, a piece of line between two cells counts when the place is looked for. */
const PIECE = 0.5
/** What a piece has to reach on average for its row or column to belong to the window. Items cover a part of them, but the lines shine through a little. */
const SHOWS = 0.3
/** Share of all the lines between the cells that has to be there in the end. */
const ENOUGH = 0.5
/** The smallest window, in cells. Less could be anything. */
const LEAST = { across: 4, down: 3 }

/**
 * null: there is no such window. step: from one cell to the next. not: the cells of the inventory; it has the same lines and is no such window.
 * A grid that reaches the edge of the picture isn't one either: that is the part of a stash tab that stands in it.
 */
export function latticeAt(img: Picture, step: number, not?: Lattice): Lattice | null {
  const { data, width: W, height: H } = img, s = Math.round(step), d = Math.max(2, Math.round(step * SIDE)), nx = Math.floor(W / step), ny = Math.floor(H / step)
  if (nx < LEAST.across || ny < LEAST.down) return null
  const light = new Uint8Array(W * H), up = new Uint8Array(W * H), flat = new Uint8Array(W * H)
  for (let i = 0, o = 0; i < light.length; i++, o += 4) light[i] = (77 * data[o]! + 151 * data[o + 1]! + 28 * data[o + 2]!) >> 8
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const at = y * W + x, l = light[at]! - LIGHTER
    if (x >= d && x < W - d && l > light[at - d]! && l > light[at + d]!) up[at] = 1
    if (y >= d && y < H - d && l > light[at - d * W]! && l > light[at + d * W]!) flat[at] = 1
  }
  /** How many pixels of a line there are above this one in its column, and left of this one in its row. */
  const down = new Uint16Array(W * (H + 1)), right = new Uint16Array((W + 1) * H)
  const count = () => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const at = y * W + x; down[at + W] = down[at]! + up[at]!; right[at + y + 1] = right[at + y]! + flat[at]! } }
  count()
  /** The line on the left of the cell that starts here, and the one above it: the share that is there. */
  const left = (x: number, y: number) => (x >= 0 && x < W && y + s <= H ? (down[(y + s) * W + x]! - down[y * W + x]!) / s : 0), above = (x: number, y: number) => (y >= 0 && y < H && x + s <= W ? (right[y * (W + 1) + x + s]! - right[y * (W + 1) + x]!) / s : 0)
  const col = Array.from({ length: nx + 1 }, (_, i) => i * step), row = Array.from({ length: ny + 1 }, (_, i) => i * step)

  const look = (): Lattice | null => {
    let best = { x: 0, y: 0, sum: 0 }
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      let sum = 0
      for (const r of row) { const b = Math.round(y + r); if (b >= H) break; for (const c of col) { const a = Math.round(x + c); if (a >= W) break; const v = left(a, b), h = above(a, b); if (v > PIECE) sum += v; if (h > PIECE) sum += h } }
      if (sum > best.sum) best = { x, y, sum }
    }
    // Which of these cells belong together: the rectangle with the most lines between its cells. The ones around it don't help, the frame can hide them or look like one
    const v = new Float64Array((nx + 2) * (ny + 2)), h = new Float64Array((nx + 2) * (ny + 2)), N = nx + 2
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = Math.round(best.x + col[i]!), y = Math.round(best.y + row[j]!), k = (j + 1) * N + i + 1, sum = (m: Float64Array) => m[k - 1]! + m[k - N]! - m[k - N - 1]!
      // The distance between the lines is no whole number, so one can be a pixel further
      v[k] = sum(v) + Math.max(left(x - 1, y), left(x, y), left(x + 1, y)) - SHOWS; h[k] = sum(h) + Math.max(above(x, y - 1), above(x, y), above(x, y + 1)) - SHOWS
    }
    const part = (m: Float64Array, i0: number, j0: number, i1: number, j1: number) => m[j1 * N + i1]! - m[j0 * N + i1]! - m[j1 * N + i0]! + m[j0 * N + i0]!
    let most = 0, found: readonly [number, number, number, number] | null = null
    for (let j0 = 0; j0 <= ny; j0++) for (let j1 = j0 + LEAST.down; j1 <= ny + 1; j1++) for (let i0 = 0; i0 <= nx; i0++) for (let i1 = i0 + LEAST.across; i1 <= nx + 1; i1++) {
      const sum = part(v, i0 + 1, j0, i1, j1) + part(h, i0, j0 + 1, i1, j1)
      if (sum > most) { most = sum; found = [i0, j0, i1, j1] }
    }
    if (!found) return null
    // The line around the window brought one more row or column with it. That one has no lines of its own, across the first
    let [i0, j0, i1, j1] = found
    for (let more = true; more && i1 - i0 >= LEAST.across && j1 - j0 >= LEAST.down;) {
      more = true
      if (part(v, i0 + 1, j0, i1, j0 + 1) < 0) j0++; else if (part(v, i0 + 1, j1 - 1, i1, j1) < 0) j1--; else if (part(h, i0, j0 + 1, i0 + 1, j1) < 0) i0++; else if (part(h, i1 - 1, j0 + 1, i1, j1) < 0) i1--; else more = false
    }
    if (i1 - i0 < LEAST.across || j1 - j0 < LEAST.down) return null
    let at: Lattice = { x: Math.round(best.x + col[i0]!), y: Math.round(best.y + row[j0]!), across: i1 - i0, down: j1 - j0 }
    // The same once more to the pixel, from its own corner
    const { x, y, across, down: tall } = at, all = (across - 1) * tall + (tall - 1) * across
    let share = 0
    for (let b = Math.max(0, y - 2); b <= y + 2; b++) for (let a = Math.max(0, x - 2); a <= x + 2; a++) {
      let sum = 0
      for (let j = 0; j < tall; j++) for (let i = 0; i < across; i++) { const p = Math.round(a + i * step), q = Math.round(b + j * step); sum += (i ? left(p, q) : 0) + (j ? above(p, q) : 0) }
      if (sum / all > share) { share = sum / all; at = { x: a, y: b, across, down: tall } }
    }
    return share >= ENOUGH ? at : null
  }
  // What was found can be only a part of the inventory: gear can hide the lines of its first columns. So its middle is asked, and whether its cells lie on those of the inventory
  const beside = (a: number, b: number) => { const n = (a - b) / step; return Math.abs(n - Math.round(n)) * step }, inBag = (at: Lattice) => {
    if (!not || beside(at.x, not.x) > d + 1 || beside(at.y, not.y) > d + 1) return false
    const i = (at.x - not.x) / step + at.across / 2, j = (at.y - not.y) / step + at.down / 2
    return i > 0 && i < not.across && j > 0 && j < not.down
  }
  let at = look()
  if (at && not && inBag(at)) { // the inventory is open: the same without it
    const from = Math.max(0, Math.round(not.x) - s), to = Math.min(W, Math.round(not.x + not.across * step) + s), top = Math.max(0, Math.round(not.y) - s), end = Math.min(H, Math.round(not.y + not.down * step) + s)
    for (let y = top; y < end; y++) for (let x = from; x < to; x++) up[y * W + x] = flat[y * W + x] = 0
    count(); at = look()
    if (at && inBag(at)) at = null
  }
  return at && at.x >= step && at.x + (at.across + 1) * step <= W ? at : null
}
