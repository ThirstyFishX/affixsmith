import type { Picture } from '../plates.ts'
import type { Box } from './cells.ts'

/**
 * Finds the Favours window of a Ritual by the strip right above its cells: the box with the Tribute, between the button for new offers and the one for keeping an offer. What lies in the window says too little:
 * only gear has ornaments in its corners, and an Omen the player can afford looks the same as in a stash tab.
 */

/** That strip, as wide as the twelve cells and a cell and a half high: how bright each quarter of a cell is, in steps of 4, as a digit of base 36. '.': the number, which changes. The golden title above it is no help, the stash has one as well. Measured in pictures of the game. */
export const STRIP = [
  '0125bbcb46998776788abaaaaaaaaa9877889a95bdeb4211',
  '01266jm669d11111124522222222211111111ca77sq56211',
  '1225ivwh6690000..................00008657nn75211',
  '1224dqpb7450000..................00006449vyj7111',
  '222399996340000..................0000433adec6112',
  '223344433233333333444443344444443333322343433211',
]
/** Points across a cell, and the cells of the window. */
const PER = 4
export const WINDOW = { across: 12, down: 10 }
/**
 * How alike the strip has to be to be sure of it, and how alike if the items lie on the cells below it as well: the description of an item can cover a part of it. Measured: above 0.99 in pictures of the window, 0.91 with something over
 * its middle or a button that is only half as bright, about 0.7 with a third of it covered, and at most 0.58 on 80 other screens of the game.
 */
const SURE = 0.85, LIKELY = 0.65
/** So many of the items have to lie on those cells, and none outside; how far off one may be, in cells. The boxes around what covers its cell aren't exact. */
const ON = 1 / 3, OFF = 0.12
/** Where the cells can start, in picture heights from its top. The steps of the search, in cells: a rough one and a closer one, before it goes by the pixel; below least the closer ones aren't worth it. */
const FROM = 0.12, TO = 0.4, ROUGH = 0.15, CLOSER = 0.05, LEAST = 0.35

/** The points that count, with an average of 0 and a length of 1. */
const WANT = (() => {
  const all = STRIP.flatMap((row, j) => [...row].flatMap((c, i) => (c === '.' ? [] : [{ i, j, v: parseInt(c, 36) }]))), mean = all.reduce((a, p) => a + p.v, 0) / all.length, size = Math.sqrt(all.reduce((a, p) => a + (p.v - mean) ** 2, 0))
  return all.map((p) => ({ i: p.i, j: p.j, v: (p.v - mean) / size }))
})()

/** Do the items lie on the cells of a window at this place? */
function fits(at: { x: number; y: number }, step: number, items: readonly Box[]): boolean {
  const near = (v: number) => Math.abs(v - Math.round(v)) < OFF, all = items.map((b) => ({ x: (b.x - at.x) / step, y: (b.y - at.y) / step, w: b.w / step, h: b.h / step }))
  return all.length > 0 && all.every((b) => b.x > -OFF && b.y > -OFF && b.x + b.w < WINDOW.across + OFF && b.y + b.h < WINDOW.down + OFF) && all.filter((b) => near(b.x) && near(b.y)).length >= all.length * ON
}
/** Where its cells start, in pixels: the top left corner. null: the window isn't open, or something covers most of the strip. step: from one cell to the next; items: what was seen of the items. Neither brightness nor HDR matter, only what is lighter than the rest. */
export function favoursAt(img: Picture, step: number, items: readonly Box[]): { x: number; y: number } | null {
  const { data, width: W, height: H } = img, side = step / PER, up = STRIP.length * side, y0 = Math.max(0, Math.floor(FROM * H - up - step)), y1 = Math.min(H, Math.ceil(TO * H + step)), wide = W + 1
  // The sum of everything above and to the left of a pixel: the average of any rectangle takes four looks
  const sums = new Uint32Array(wide * (y1 - y0 + 1))
  for (let y = y0; y < y1; y++) for (let x = 0, row = 0, at = (y - y0 + 1) * wide; x < W; x++) { const o = (y * W + x) * 4; row += (77 * data[o]! + 151 * data[o + 1]! + 28 * data[o + 2]!) >> 8; sums[at + x + 1] = sums[at + x + 1 - wide]! + row }
  const v = new Float64Array(WANT.length)
  const alike = (x: number, y: number): number => {
    if (x < 0 || y - up < y0 || x + WINDOW.across * step > W || y > y1) return -1
    let sum = 0, squares = 0, both = 0
    WANT.forEach((p, k) => {
      const l = Math.round(x + p.i * side), r = Math.round(x + (p.i + 1) * side), t = (Math.round(y - up + p.j * side) - y0) * wide, b = (Math.round(y - up + (p.j + 1) * side) - y0) * wide
      const light = (sums[b + r]! - sums[t + r]! - sums[b + l]! + sums[t + l]!) / ((r - l) * (b - t) / wide)
      v[k] = light; sum += light; both += light * p.v
    })
    for (const light of v) squares += (light - sum / v.length) ** 2
    return squares > v.length ? both / Math.sqrt(squares) : 0
  }
  let best = { x: 0, y: 0, alike: -1 }
  const search = (l: number, r: number, t: number, b: number, by: number) => { for (let y = t; y <= b; y += by) for (let x = l; x <= r; x += by) { const a = alike(x, y); if (a > best.alike) best = { x, y, alike: a } } }
  search(0, W - WINDOW.across * step, FROM * H, TO * H, ROUGH * step)
  if (best.alike < LEAST) return null
  for (const [far, by] of [[ROUGH * step, CLOSER * step], [CLOSER * step, 1]] as const) { const { x, y } = best; search(x - far, x + far, y - far, y + far, by) }
  return best.alike >= SURE || (best.alike >= LIKELY && fits(best, step, items)) ? { x: best.x, y: best.y } : null
}
