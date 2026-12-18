import type { Picture } from '../plates.ts'
import type { Box } from './cells.ts'
import { calibrate } from './colors.ts'
import { readCountByTemplates } from './count.ts'
import { DIGITS } from './digit-shapes.ts'
import { identify, type IconGroup } from './icons.ts'
import { coarse, distance, FINE, signature } from './image.ts'
import { readAmount, shapesFor } from './number.ts'
import { createShapes } from './shape.ts'
import { TemplateReader } from './shapes.ts'
import { byTier, tierMarks } from './tier.ts'

/** Reads an open stash tab from a single picture: which item is in which cell and how many there are. Works out everything from the picture, no item is hovered or copied. */

/** An item in the tab. The place is in picture heights; names: usually one, several if they share their icon. */
export interface Seen { x: number; y: number; w: number; h: number; names: string[]; count: number; /** Both readers saw the same amount. */ sure: boolean; /** There was a number in the cell. Things that stack always show one, even for a single piece. */ read: boolean }
export interface StashReading { items: Seen[]; /** Cells with an item that isn't one of the known icons (gear, uniques). */ other: number; /** Side of a cell, in picture heights. */ cell: number; /** How the colors of the picture were handled, for the log. */ note: string }

/** Pixels per cell in the item pictures, and the empty margin around some of them. */
const CELL_PX = 104, MARGIN_PX = 4
/** Icons closer than this are the same picture. */
const SAME = 4
/** A quick first look at two icons: the same picture never differs more than this in total. */
const NEAR_SUM = 2 * SAME * 16 * 16 * 3
/** Brightness levels tried for the white of digits and tier marks: thin strokes are grey on small screens. */
const LEVELS = [1, 0.8, 0.65, 0.5]

export function iconOf(pic: Picture, names: string[]): IconGroup {
  const margin = (n: number) => n > CELL_PX && (n - MARGIN_PX) % CELL_PX === 0, cells = (n: number) => Math.max(1, Math.round(n / CELL_PX))
  const fine = margin(pic.width) && margin(pic.height) ? signature(pic, 1, 1, pic.width - 3, pic.height - 3, FINE) : signature(pic, 0, 0, pic.width, pic.height, FINE)
  return { names, w: cells(pic.width), h: cells(pic.height), fine, sig: coarse(fine) }
}
/** Different files that look the same become one icon: nothing can tell them apart. */
export function mergeSame(icons: IconGroup[]): IconGroup[] {
  const out: IconGroup[] = [], sums: number[] = [], sumOf = (s: Uint8Array) => s.reduce((a, b) => a + b, 0)
  for (const g of icons) {
    const sum = sumOf(g.sig), same = out.find((m, i) => m.w === g.w && m.h === g.h && Math.abs(sums[i]! - sum) < NEAR_SUM && distance(m.sig, g.sig) < SAME)
    if (same) same.names = [...same.names, ...g.names].sort()
    else { out.push({ ...g }); sums.push(sum) }
  }
  return out
}

export function readStash(img: Picture, icons: IconGroup[]): StashReading {
  const cal = calibrate(img, icons), { items, cell } = cal.cells, H = img.height, out: Seen[] = []
  if (!items.length) return { items: [], other: 0, cell: 0, note: cal.note }
  const reader = new TemplateReader(DIGITS, H), shapes = shapesFor(DIGITS, cell), byShape = createShapes(cal.icons), /** The digits are as tall as their shapes. */ native = Math.abs(H / DIGITS.height - 1) < 0.02
  const amount = (box: Box): { count: number; sure: boolean; read: boolean } => {
    let a = { count: 1, sure: false }, seen = false
    for (const k of LEVELS) {
      const r = readCountByTemplates(cal.img, box, reader, cal.white * k)
      if (!r.found.glyphs.length || (seen && !r.sure)) continue
      seen = true; a = r
      if (r.sure) break
    }
    const b = readAmount(cal.img, box, cell, shapes)
    if (!seen && !b.low) return { count: 1, sure: true, read: false }
    const clear = b.low >= 0.85 && b.gap >= 0.1 && (!seen || b.count >= a.count), same = seen && b.low > 0 && a.count === b.count && (native || !b.four)
    if (clear || same) return { count: b.count, sure: true, read: true }
    return { count: b.low >= 0.7 || b.count > a.count * 5 || !seen ? b.count : a.count, sure: false, read: true }
  }
  const marks = (at: Box): number => { for (const k of LEVELS) { const n = tierMarks(cal.img, at, cal.white * k); if (n) return n } return 0 }
  for (const box of items) {
    const { group: byColor, nearest, at } = identify(cal.picture, box, cell, cal.icons), group = byShape(cal.picture, at, nearest) ?? byColor
    if (group) out.push({ x: box.x / H, y: box.y / H, w: box.w / H, h: box.h / H, names: byTier(group.names, group.names.length > 1 ? marks(at) : 0), ...amount(box) })
  }
  return { items: out, other: items.length - out.length, cell: cell / H, note: cal.note }
}
