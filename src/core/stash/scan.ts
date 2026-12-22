import type { Picture } from '../plates.ts'
import { findItems, NAVY, panelRect, type Box } from './cells.ts'
import { calibrate, sameColors, type Calibration } from './colors.ts'
import { readCountByTemplates } from './count.ts'
import { DIGITS } from './digit-shapes.ts'
import { createGreyed } from './grey.ts'
import { identify, type IconGroup } from './icons.ts'
import { coarse, distance, FINE, signature } from './image.ts'
import { readAmount, shapesFor } from './number.ts'
import { createProof, createShapes } from './shape.ts'
import { TemplateReader } from './shapes.ts'
import { byTier, tierMarks } from './tier.ts'
import { BAG, type Spot } from './taken.ts'

/** Reads an open stash tab, or the Favours window of a Ritual, and the open inventory from a single picture: which item is in which cell and how many there are. Works out everything from the picture, no item is hovered or copied. */

/** An item in the tab or the inventory. The place is in picture heights; names: usually one, several if they share their icon. */
export interface Seen { x: number; y: number; w: number; h: number; names: string[]; count: number; /** Both readers saw the same amount, or it is something that never stacks. */ sure: boolean; /** It is in the inventory. */ bag?: true }
/** The right side of the same picture, and where it starts, in picture heights. */
export interface Bag { picture: Picture; x: number }
export interface StashReading { items: Seen[]; /** Cells with an item that isn't one of the known icons (gear, uniques), in picture heights. */ other: (Spot & { bag?: true })[]; /** Side of a cell, in picture heights. */ cell: number; /** How the colors of the picture were handled, for the log. */ note: string }

/** Pixels per cell in the item pictures, and the empty margin around some of them. */
const CELL_PX = 104, MARGIN_PX = 4
/** Icons closer than this are the same picture. */
const SAME = 4
/** A quick first look at two icons: the same picture never differs more than this in total. */
const NEAR_SUM = 2 * SAME * 16 * 16 * 3
/** Brightness levels tried for the white of digits and tier marks: thin strokes are grey on small screens. */
const LEVELS = [1, 0.8, 0.65, 0.5]
/** Never stacks, so there is no number in the cell. Everything else shows one even for a single piece. */
const SINGLE = /\bKey$|\bLogbook\b|^Uncut /
/** The background of an item, but not the thin lines between the cells of the Favours window. */
const NO_LINES = { ...NAVY, rg: 9 }
/** The Favours window offers these one at a time. */
const ONE = /^Omen of |^An Audience with /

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

/** early: gets the tab as soon as it is read, so its prices don't wait for the inventory. */
export function readStash(img: Picture, icons: IconGroup[], bag?: Bag, early?: (tab: StashReading) => void): StashReading {
  const area = panelRect(img.width, img.height), left = calibrate(img, icons), cal = left.cells.items.length ? left : calibrate(img, icons, { ...area, w: img.width }), tab = readCells(cal, icons, { ...area, w: img.width - area.x })
  // Dark blue spots of the game's world, with no window in front of them
  const open = tab.items.length > 0 || cal === left, first: StashReading = open ? { ...tab, note: cal.note } : { items: [], other: [], cell: 0, note: cal.note }
  if (!bag) return first
  if (first.items.length) early?.(first)
  const { picture, x } = bag, H = picture.height, y = Math.round(BAG.top * H), grid = { x: 0, y, w: picture.width, h: Math.round(BAG.bottom * H) - y }
  const found = readCells(tab.items.length ? sameColors(cal, picture, grid) : calibrate(picture, icons, grid), icons, grid)
  if (!found.items.length) return first // closed, or only gear in it
  const there = <A extends Spot>(s: A) => ({ ...s, x: s.x + x, bag: true as const })
  return { ...first, items: [...first.items, ...found.items.map(there)], other: [...first.other, ...found.other.map(there)], cell: first.cell || found.cell }
}

/** The items in one window. whole: where to look for items that hide the lines between them. */
function readCells(cal: Calibration, icons: IconGroup[], whole: Box): Omit<StashReading, 'note'> {
  const H = cal.img.height, { items, cell } = cal.cells, out: Seen[] = []
  if (!items.length) return { items: [], other: [], cell: 0 }
  const reader = new TemplateReader(DIGITS, H), shapes = shapesFor(DIGITS, cell), byShape = createShapes(cal.icons), real = createProof(icons, cal.icons), greyed = createGreyed(icons), /** The digits are as tall as their shapes. */ native = Math.abs(H / DIGITS.height - 1) < 0.02
  const amount = (box: Box, names: string[]): { count: number; sure: boolean } => {
    let a = { count: 1, sure: false }, seen = false
    for (const k of LEVELS) {
      const r = readCountByTemplates(cal.img, box, reader, cal.white * k)
      if (!r.found.glyphs.length || (seen && !r.sure)) continue
      seen = true; a = r
      if (r.sure) break
    }
    const b = readAmount(cal.img, box, cell, shapes)
    if (!seen && !b.low) return { count: 1, sure: names.every((n) => SINGLE.test(n)) }
    const clear = b.low >= 0.85 && b.gap >= 0.1 && (!seen || b.count >= a.count), same = seen && b.low > 0 && a.count === b.count && (native || !b.four)
    if (clear || same) return { count: b.count, sure: true }
    return { count: b.low >= 0.7 || b.count > a.count * 5 || !seen ? b.count : a.count, sure: false }
  }
  const marks = (at: Box): number => { for (const k of LEVELS) { const n = tierMarks(cal.img, at, cal.white * k); if (n) return n } return 0 }
  const look = (box: Box, side = cell) => {
    const { group, nearest, at } = identify(cal.picture, box, side, cal.icons), like = byShape(cal.picture, at, nearest) ?? group, byColor = like && real(cal.picture, at, like) ? like : null
    const grey = box.w < cell * 1.5 && box.h < cell * 1.5 ? greyed(cal.img, at, byColor) : null
    return { box, at, group: byColor, ...grey, grey: !!grey?.group }
  }
  const put = (f: { group: IconGroup; at: Box; box: Box; grey: boolean }) => { const { group, at, box, grey } = f, names = byTier(group.names, group.names.length > 1 && !grey ? marks(at) : 0); out.push({ x: box.x / H, y: box.y / H, w: box.w / H, h: box.h / H, names, ...(grey ? { count: 1, sure: names.every((n) => ONE.test(n) || SINGLE.test(n)) } : amount(box, group.names)) }) }
  const found = items.map((b) => look(b)), good = found.filter((f) => f.group).map((f) => f.box)
  // An icon that leaves little of the background free can put its box half a cell off: try the rows and columns of the cells around it
  const near = (v: number, all: number[]) => [v, ...new Set(all.filter((x) => x !== v && Math.abs(x - v) < cell * 0.6))], free = (b: Box) => !good.some((g) => Math.abs(g.x - b.x) < cell * 0.7 && Math.abs(g.y - b.y) < cell * 0.7)
  const unknown: Box[] = []
  for (const f of found) {
    let { group, at, box, grey } = f
    if (!group && box.w < cell * 1.5 && box.h < cell * 1.5) search: for (const y of near(box.y, good.map((g) => g.y))) for (const x of near(box.x, good.map((g) => g.x))) {
      const again = { x, y, w: cell, h: cell }, r = free(again) && (x !== box.x || y !== box.y) ? look(again) : null
      if (r?.group) { ({ group, at, box, grey } = r); good.push(box); break search }
    }
    if (group) put({ group, at, box, grey }); else unknown.push(box)
  }
  const taken = (b: Box) => out.some((o) => Math.abs(o.x * H - b.x) < cell * 0.7 && Math.abs(o.y * H - b.y) < cell * 0.7)
  // The Favours window draws the lines of its grid on top of the items, hardly brighter than what's behind them, so neighbors can look like
  // one wide item; and it may stand further right than a stash. Whatever is found this way only counts if it's a known item.
  for (const box of findItems(cal.img, whole, NO_LINES).items) {
    if (Math.abs(box.w - cell) > cell * 0.2 || Math.abs(box.h - cell) > cell * 0.2 || taken(box)) continue
    const f = look(box)
    if (f.group) put({ ...f, group: f.group })
  }
  // On small screens the line between two neighbors can blur away, and they look like one wide item: try its cells one by one. The blur also makes
  // a single cell look a pixel or two smaller than it is, and side by side they show their real size.
  for (const b of unknown) {
    const across = Math.round(b.w / cell), down = Math.round(b.h / cell)
    if (across * down < 2) continue
    const side = Math.max(cell, Math.round(b.w / across), Math.round(b.h / down))
    for (let k = 0; k < across * down; k++) {
      const box = { x: Math.round(b.x + (k % across) * b.w / across), y: Math.round(b.y + Math.floor(k / across) * b.h / down), w: side, h: side }, f = taken(box) ? null : look(box, side)
      if (f?.group) put({ ...f, group: f.group })
    }
  }
  const other = unknown.filter((b) => !out.some((o) => { const x = (o.x + o.w / 2) * H, y = (o.y + o.h / 2) * H; return x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h })).map((b) => ({ x: b.x / H, y: b.y / H, w: b.w / H, h: b.h / H }))
  return { items: out, other, cell: cell / H }
}
