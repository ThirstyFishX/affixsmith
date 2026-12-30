import type { Picture } from '../plates.ts'
import type { Box } from './cells.ts'
import { shapesFor } from './number.ts'

/**
 * The level of an uncut gem. All levels of one kind have the same picture; the game writes the level into the bottom right corner of the cell, as a
 * Roman numeral. The three letters are laid over that corner from right to left, and how alike they are is measured the same way as with the digits
 * of the stack sizes (number.ts), whatever the brightness.
 */

/** Per pixel how much it is stroke and how much outline, from 0 to z. X and V at a game height of 1080, I at 1440, as the game drew them. */
const X = [1, 10, 13, '000000000000000000000ryy000yy000zzj0jzj000jzz0zw00000yzyz0000000zzj0000000yzq000000yyzz00000jz0uzu0000zs00zz000vz000pzz00000000000', '00000000000zzzz0zzz00811zzz1100z00gzg0g00zg00z03zz0zz1010zz000zz00gzzz00zz109z0z0zz1100zzz0zg0z505z00z07zz00z0040zzza0000zzz0zzzz0'] as const
const V = [2, 12, 13, '0000000000000000000000000zzr0000wym00jzz0000pz0000zz0000zy0000uzs000zj00000zz00ty000000zz00yp000000rzujy00000000yzyu00000000yyz000000000jzz00000000000000000', '0000000000000zzzz00zzzz00008z00z31d00g00z00za0z0zz00zz0z01z00z507zzz0gz00zz00zz61zz000z00zz1az0000z805g1zz0000zz1015z000000z110zz000000zg00z0000000zzzzz0000'] as const
const I = [0, 4, 16, '00000zz00zz00zz00zz00zz00zz00zz00zz00zz00zz00zz00zz00zz00zz00000', 'zzzzz00zz00zz00zz00zz00zz00zz00zz00zz00zz00zz00zz00zz00zz00zzzzz'] as const
const LETTERS = ['I', 'X', 'V'] as const
/** How far it is from the start of each letter to the start of the next one, in cells, and the outline before its stroke. */
const STEP = [3.75 / 51.75, 8 / 51.75, 9.4 / 51.75] as const, EDGE = [1 / 69, 1 / 51.75, 1 / 51.75] as const
/** The space before the stroke of each letter. */
const BEFORE = [1.1 / 51.75, 0, 0] as const
/** Where the last letter ends and where all of them start, in cells, and how far off that can be. */
const END = 0.905, TOP = 0.66, OFF = { x: 0.075, y: 0.06 }
/** How alike every letter has to be, and how much better the numeral has to be than another one that isn't a part of it. */
const LETTER = 0.62, AHEAD = 0.05
/** How far the brightness in a letter has to spread, as a share of the brightest spot. */
const FAINT = 0.13
/** With this much of a longer one there, a letter may only be hard to see. */
const HALF = 0.5
/** Cells smaller than this, in pixels, are enlarged first. */
const SMALL = 64

const roman = (n: number): string => 'X'.repeat(Math.floor(n / 10)) + ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][n % 10]!
/** Every numeral up to 20, from its last letter to its first. */
const NUMERALS = Array.from({ length: 20 }, (_, i) => ({ n: i + 1, text: roman(i + 1), letters: [...roman(i + 1)].reverse().map((c) => LETTERS.indexOf(c as 'I')) }))
const values = (s: string): number[] => [...s].map((c) => parseInt(c, 36) / 35)
const sets = [[1440, [I]], [1080, [X, V]]] as const
const made = new Map<number, ReturnType<typeof shapesFor>>()
const shapesOf = (cell: number) => { let s = made.get(cell); if (!s) made.set(cell, s = sets.flatMap(([height, list]) => shapesFor({ height, templates: list.map(([digit, w, h, ink, ring]) => ({ digit, w, h, ink: values(ink), ring: values(ring) })) }, cell))); return s }

/** The letters as they are measured with, for the test that writes them. */
export const MARKS = Object.fromEntries(LETTERS.map((c, k) => { const [height, [, w, h, ink, ring]] = k ? [1080, k === 1 ? X : V] as const : [1440, I] as const; return [c, { height, w, h, ink: values(ink), ring: values(ring), step: STEP[k]!, before: BEFORE[k]!, edge: EDGE[k]! }] }))

/** The level written in this cell, or null if it can't be told for certain. among: the levels there are. */
export function levelIn(img: Picture, box: Box, side: number, among: readonly number[], say?: (all: { n: number; text: string; best: number; low: number }[]) => void): number | null {
  // On a small screen a stroke is hardly wider than a pixel and lies between two of them, so there the corner is looked at enlarged
  const zoom = side < SMALL ? 2 : 1, cell = side * zoom, shapes = shapesOf(cell), x0 = Math.round(box.x + 0.2 * side), y0 = Math.round(box.y + (TOP - OFF.y) * side) - 2, W = Math.round(0.85 * cell), H = Math.round((0.24 + 2 * OFF.y) * cell) + 4, g = new Float32Array(W * H)
  /** The darkest channel: only white is bright in it. */
  const dark = (x: number, y: number): number => { const o = (Math.min(img.height - 1, Math.max(0, y)) * img.width + Math.min(img.width - 1, Math.max(0, x))) * 4; return Math.min(img.data[o]!, img.data[o + 1]!, img.data[o + 2]!) }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (x + 0.5) / zoom - 0.5, b = (y + 0.5) / zoom - 0.5, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j; g[y * W + x] = (dark(x0 + i, y0 + j) * (1 - u) + dark(x0 + i + 1, y0 + j) * u) * (1 - v) + (dark(x0 + i, y0 + j + 1) * (1 - u) + dark(x0 + i + 1, y0 + j + 1) * u) * v }
  // The letters are about as bright as the brightest spot there. The line between two cells is a stroke too, but a dark one
  const faint = Math.max(60, (g.reduce((a, b) => Math.max(a, b), 0) * FAINT) ** 2)
  const rows = Math.max(1, Math.round(2 * OFF.y * cell) + 2)
  /** By letter, row and column of its first pixel: how alike it is at its best size. */
  const like = LETTERS.map(() => new Float32Array(rows * W))
  for (const t of shapes) for (let y = 0; y < rows && y + t.h <= H; y++) for (let x = 0; x + t.w <= W; x++) {
    let s = 0, ss = 0, c = 0
    for (let j = 0, q = 0; j < t.h; j++) for (let i = 0, p = (y + j) * W + x; i < t.w; i++, p++, q++) { const m = t.m[q]!; if (m) { const v = g[p]!; s += m * v; ss += m * v * v; c += t.z[q]! * v } }
    const spread = ss - s * s / t.sum, now = spread > t.sum * faint ? c / Math.sqrt(spread * t.spread) : 0, at = y * W + x
    if (now > like[t.digit]![at]!) like[t.digit]![at] = now
  }
  /** The best place of this letter in this row, about there. */
  const near = (k: number, y: number, at: number, off: number): { s: number; x: number } => { let s = 0, x = -1; for (let i = Math.max(0, Math.ceil(at - off)); i <= Math.min(W - 1, at + off); i++) { const v = like[k]![y * W + i]!; if (v > s) { s = v; x = i } } return { s, x } }
  const end = (box.x - x0) * zoom + END * cell, slack = Math.max(1, 0.022 * cell)
  const all = NUMERALS.map(({ n, text, letters }) => {
    let best = 0, low = 0
    for (let y = 0; y < rows; y++) for (let start = end - OFF.x * cell; start <= end + OFF.x * cell; start++) {
      let left = start, sum = 0, least = 1
      for (const k of letters) { const at = left - STEP[k]! * cell, hit = near(k, y, at + (BEFORE[k]! - EDGE[k]!) * cell, slack); if (hit.s < 0.3) { least = 0; break } sum += hit.s; least = Math.min(least, hit.s); left = hit.x - (BEFORE[k]! - EDGE[k]!) * cell }
      if (least > 0 && sum / letters.length > best) { best = sum / letters.length; low = least }
    }
    return { n, text, best, low }
  })
  if (say) say(all)
  const fits = all.filter((x) => x.low >= LETTER && among.includes(x.n))
  // X is a part of XX, and VI of VII: the longest one that fits is meant, since nothing else in the corner looks like a letter
  const top = fits.sort((a, b) => b.text.length - a.text.length || b.best - a.best)[0]
  if (!top) return null
  return all.every((x) => x === top || top.text.includes(x.text) || (x.text.includes(top.text) ? x.low < HALF : x.low < LETTER || top.best - x.best > AHEAD)) ? top.n : null
}
/** Of items that share a picture and differ only in their level, the one with the level that is written there. All of them if they aren't such items or it can't be read. */
export function byLevel(names: string[], read: (among: number[]) => number | null): string[] {
  const levels = names.map((n) => Number(/^Uncut .+ \(Level (\d+)\)$/.exec(n)?.[1]))
  if (names.length < 2 || !levels.every((n) => n > 0)) return names
  const n = read(levels), one = n === null ? undefined : names[levels.indexOf(n)]
  return one ? [one] : names
}
