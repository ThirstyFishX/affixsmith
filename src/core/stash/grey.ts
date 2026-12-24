import type { Picture } from '../plates.ts'
import type { Box } from './cells.ts'
import type { IconGroup } from './icons.ts'
import { FINE, SIG, signature } from './image.ts'

/**
 * Items in the Favours window of a Ritual that you don't have enough Tribute for. The game draws them grey and dim, with a thin frame around
 * the cell and a seal in its bottom right corner. By color they look like some other dark icon, so only the pattern of light and dark counts.
 */

/** The pixels of a signature with n by n of them that show the item: not the frame, the seal or the stack size. */
function insideOf(n: number): number[] {
  const out: number[] = [], edge = n / 16
  for (let j = edge; j < n - edge; j++) for (let i = edge; i < n - edge; i++) if (!(j < n * 0.4 && i < n * 0.4) && !(j >= n * 0.6 && i >= n * 0.6)) out.push(j * n + i)
  return out
}
const INSIDE = insideOf(FINE), FEW = insideOf(SIG)
/**
 * How alike the two patterns have to be (1 is the same), how close to it others may be that are then named too, and how many of those at
 * most. Measured: the right icon lies at 0.88 in a blurred picture from the web and above 0.9 otherwise, a ring or a jewel that no icon is
 * for at 0.83 at most.
 */
const ALIKE = 0.85, APART = 0.04, MOST = 4
/** A greyed item has little more than half the contrast of its icon, any other item has all of it. */
const DIM = 0.7
/** Shifts tried, as a part of the cell. */
const SHIFT = 0.06
/** Each icon gets a first look with fewer points, at every other shift. Below this it isn't looked at again: the right one gets 0.81 there at least, a piece of gray gear seldom more than 0.7, and most gray cells are pieces of gear. */
const WORTH = 0.65

interface Pattern { v: Float64Array; /** How strong it is. */ size: number }
function pattern(s: Uint8Array, inside = INSIDE): Pattern {
  const v = Float64Array.from(inside, (k) => 0.3 * s[k * 3]! + 0.59 * s[k * 3 + 1]! + 0.11 * s[k * 3 + 2]!), mean = v.reduce((a, b) => a + b, 0) / v.length
  let sum = 0
  for (let i = 0; i < v.length; i++) { v[i]! -= mean; sum += v[i]! ** 2 }
  const size = Math.sqrt(sum) || 1
  return { v: v.map((x) => x / size), size }
}
const alike = (a: Pattern, b: Pattern): number => { let sum = 0; for (let i = 0; i < a.v.length; i++) sum += a.v[i]! * b.v[i]!; return sum }
/** No color in it but the navy behind the item, nothing bright, and not empty. */
function isGrey(s: Uint8Array): boolean {
  let colored = 0, most = 0, least = 255
  for (const k of INSIDE) { const r = s[k * 3]!, g = s[k * 3 + 1]!, b = s[k * 3 + 2]!; if (Math.abs(r - g) > 10 || r - b > 8 || b - r > 36) colored++; most = Math.max(most, g); least = Math.min(least, g) }
  return colored <= INSIDE.length * 0.04 && most < 170 && most - least > 20
}

export interface Greyed { group: IconGroup | null; at: Box }
/** Looks at one cell again if there's no color in it. null: there is, or the item isn't greyed out, so what its colors say is right. */
export function createGreyed(icons: IconGroup[]): (img: Picture, at: Box, /** What it is by its colors. */ byColor: IconGroup | null) => Greyed | null {
  let known: { g: IconGroup; p: Pattern; few: Pattern }[] | null = null
  return (img, at, byColor) => {
    if (!isGrey(signature(img, at.x, at.y, at.w, at.h, FINE))) return null
    known ??= icons.filter((g) => g.w === 1 && g.h === 1).map((g) => ({ g, p: pattern(g.fine), few: pattern(g.sig, FEW) }))
    const most = Math.ceil(at.w * SHIFT), shifts = (by: number, look: (x: number, y: number) => void) => { for (let dy = -most; dy <= most; dy += by) for (let dx = -most; dx <= most; dx += by) look(at.x + dx, at.y + dy) }, worth = new Set<(typeof known)[number]>()
    shifts(2, (x, y) => { const s = pattern(signature(img, x, y, at.w, at.h), FEW); for (const k of known!) if (!worth.has(k) && alike(k.few, s) >= WORTH) worth.add(k) })
    const seen = [...worth].map(({ g, p }) => ({ g, p, like: -1, dim: 1, x: at.x, y: at.y }))
    if (seen.length) shifts(1, (x, y) => { const s = pattern(signature(img, x, y, at.w, at.h, FINE)); for (const k of seen) { const like = alike(k.p, s); if (like > k.like) Object.assign(k, { like, dim: like * s.size / k.p.size, x, y }) } })
    // An item that is grey by itself: its colors are right if the pattern agrees
    const own = byColor && seen.find((s) => s.g.names.some((n) => byColor.names.includes(n)))
    if (own && own.like >= ALIKE && own.dim >= DIM) return null
    const best = seen.sort((a, b) => b.like - a.like), top = best[0]
    if (!top || top.like < ALIKE || top.dim >= DIM) return { group: null, at }
    const same = best.filter((b) => top.like - b.like < APART)
    return { group: same.length > MOST ? null : { ...top.g, names: same.flatMap((b) => b.g.names) }, at: { ...at, x: top.x, y: top.y } }
  }
}
