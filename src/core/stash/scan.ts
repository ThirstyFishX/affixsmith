import type { Picture } from '../plates.ts'
import { CELL, findItems, NAVY, panelRect, type Box } from './cells.ts'
import { asDrawn, calibrate, hdrColors, sameColors, trueColors, type Calibration } from './colors.ts'
import { readCountByTemplates } from './count.ts'
import { DIGITS } from './digit-shapes.ts'
import { favoursAt, WINDOW } from './favours.ts'
import { createGreyed } from './grey.ts'
import { CLOSE, FAR, HDR, identify, type IconGroup } from './icons.ts'
import { coarse, distance, FINE, signature } from './image.ts'
import { latticeAt, type Lattice } from './lattice.ts'
import { readAmount, shapesFor } from './number.ts'
import { createProof, createShapes } from './shape.ts'
import { TemplateReader } from './shapes.ts'
import { byLevel, levelIn } from './numeral.ts'
import { byTier, byTierCovered, tierBars, tierMarks } from './tier.ts'
import { BAG, type Spot } from './taken.ts'

/** Reads an open stash tab, the Favours window of a Ritual or another window with cells like War Spoils, and the open inventory from a single picture: which item is in which cell and how many there are. Works out everything from the picture, no item is hovered or copied. */

/** An item in the tab or the inventory. The place is in picture heights; names: usually one, several if they share their icon. */
export interface Seen { x: number; y: number; w: number; h: number; names: string[]; count: number; /** Both readers saw the same amount, or it is something that never stacks. */ sure: boolean; /** It is in the inventory. */ bag?: true; /** A unique, recognised by its picture (gear.ts). */ unique?: true }
/** Another part of the same picture, and where it starts, in picture heights: the right side with the inventory, or the middle. */
export interface Bag { picture: Picture; x: number }
export interface StashReading { items: Seen[]; /** Cells with an item that isn't one of the known icons (gear, uniques), in picture heights. */ other: (Spot & { bag?: true })[]; /** Side of a cell, in picture heights. */ cell: number; /** It is the Favours window of a Ritual, not a stash tab. */ favours?: true; /** It is another window with cells, like War Spoils (lattice.ts), and this is how many it has. */ window?: Pick<Lattice, 'across' | 'down'>; /** Where the cells of that window start, in picture heights; for the Favours only if its top can be seen. */ start?: { x: number; y: number }; /** How the colors of the picture were handled, for the log. */ note: string }

/** Pixels per cell in the item pictures, and the empty margin around some of them. */
const CELL_PX = 104, MARGIN_PX = 4
/** Icons closer than this are the same picture. */
const SAME = 4
/** A quick first look at two icons: the same picture never differs more than this in total. */
const NEAR_SUM = 2 * SAME * 16 * 16 * 3
/** Brightness levels tried for the white of digits and tier marks: thin strokes are grey on small screens. */
const LEVELS = [1, 0.8, 0.65, 0.5]
/** Never stacks, so there is no number in the cell: above all what opens the way to a boss. Everything else shows one even for a single piece. From the game's data; what has a stack size there, like Call of the Shadows, a Logbook or Yriel's Key, isn't in here. */
export const SINGLE = new RegExp([/\bReliquary Key\b/, /^Cryptic Key$/, /^Uncut /, /\bWombgift$/, /\b(Crisis|Calamity) Fragment$/, /^(Cowardly|Deadly|Victorious) Fate$/, /\bStarlit Ore$/, /^Origin (Spark|Cradle|Core)$/, /^Sevira's \w+ Signet$/, /^(An Audience with the King|Head of the King|Breachstone|Breachlord Sac|Simulacrum|Raven's Reflection|Kulemak's Invitation|The Triskelion Reforged|Shattered Triskelion|Sacred Bloom|Mark of Silas)$/].map((r) => r.source).join('|'))
/** The background of an item, but not the thin lines between the cells of the Favours window. */
const NO_LINES = { ...NAVY, rg: 9 }
/** The Favours window offers these one at a time. */
const ONE = /^Omen of |^An Audience with /
/** The Favours window puts an orange ornament into the top left and the bottom right corner of the gear the player can afford, and a gray one into those of the rest. In every picture so far a stack has none; if one had, it could cover the start of
 *  the number and a part of the tier mark. Its corners in cells, the share of orange that shows it (other: in the opposite corner, since an icon can be orange in one of them), and where a number starts at the latest; left: the share that is still seen in the top left corner when a number covers some of it (at most 0.12 with the most orange icon of a stash tab); a 4 without its left half looks like a 1. */
const ORNAMENT = { side: 0.18, share: 0.45, other: 0.25, start: 0.175, one: 0.13, left: 0.2 }
/** This share of the items has to look like an offer of the Favours window. */
const MOST = 0.6
/** The cells of the inventory, in picture heights: always 12 by 5 and in the same place, counted from the right edge of the game. Measured in pictures of the game. */
export const GRID = { right: 0.6, top: 0.5475, step: 0.0487, across: 12, down: 5 }
/** The cells of a normal stash tab, in picture heights from the top left corner of the game: 12 by 12, or twice as many of half the size. One row more, for a tab inside a folder, which stands lower. */
export const TAB = { left: 0.0153, top: 0.1174, across: 12, down: 13 }
/** A cell with nothing in it is one dark color. This many of them mean that the inventory is open, even if no item in it shows its background. */
const FLAT = 16, FREE = 12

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
export function readStash(img: Picture, icons: IconGroup[], bag?: Bag, early?: (tab: StashReading) => void, mid?: Bag): StashReading {
  const area = panelRect(img.width, img.height), left = calibrate(img, icons), cal = left.cells.items.length ? left : calibrate(img, icons, { ...area, w: img.width }), whole = { ...area, w: img.width - area.x }, side = Math.round(CELL * img.height), start = favoursAt(img, GRID.step * img.height, cal.cells.items)
  // The frame around the gray items of the Favours window makes their cells look smaller. With more of them than others the size comes out wrong, and what the player can afford fits no icon
  const wrong = Math.abs(cal.cells.cell - side) > 1, sized = wrong ? { ...cal, cells: { ...cal.cells, cell: side } } : cal, seen = readCells(start ? sized : cal, icons, whole, start)
  const tab = wrong && !start && seen.favours ? readCells(sized, icons, whole) : seen
  // A window in the middle reaches into the left side as well, so its stacks can look like a tab. Its lines tell. Without any window, what was found are dark blue spots of the game's world
  const open = tab.items.length > 0 || cal === left, other = start || tab.favours || !mid ? null : readWindow(mid, icons, bag), first: StashReading = other ? { ...other, note: cal.note } : start ? { ...tab, favours: true, start: { x: start.x / img.height, y: start.y / img.height }, note: cal.note } : open ? { ...tab, note: cal.note } : { items: [], other: [], cell: 0, note: cal.note }
  if (!bag) return first
  if (first.items.length) early?.(first)
  const { picture, x } = bag, H = picture.height, y = Math.round(BAG.top * H), grid = { x: 0, y, w: picture.width, h: Math.round(BAG.bottom * H) - y }
  const found = tab.items.length ? readGrid(sameColors(cal, picture, grid), icons) : readAlone(picture, icons, grid)
  if (!found.items.length) return first // closed, or only gear in it
  const there = <A extends Spot>(s: A) => ({ ...s, x: s.x + x, bag: true as const })
  return { ...first, items: [...first.items, ...found.items.map(there)], other: [...first.other, ...found.other.map(there)], cell: first.cell || found.cell }
}

type Read = Omit<StashReading, 'note'>
const NOTHING: Read = { items: [], other: [], cell: 0 }

/** Looks at single cells of a picture whose colors are known, and keeps what it finds. */
function createLooks(cal: Calibration, icons: IconGroup[], cell: number, /** It is known to be the inventory or the Favours window. */ window = false) {
  const H = cal.img.height, out: Seen[] = []
  const reader = new TemplateReader(DIGITS, H), shapes = shapesFor(DIGITS, cell), byShape = createShapes(cal.icons), real = createProof(icons, cal.icons), greyed = createGreyed(icons), /** The digits are as tall as their shapes. */ native = Math.abs(H / DIGITS.height - 1) < 0.02
  const amount = (box: Box, names: string[]): { count: number; sure: boolean; /** There's no number in the cell. */ none?: true } => {
    let a = { count: 1, sure: false }, seen = false
    for (const k of LEVELS) {
      const r = readCountByTemplates(cal.img, box, reader, cal.white * k)
      if (!r.found.glyphs.length || (seen && !r.sure)) continue
      seen = true; a = r
      if (r.sure) break
    }
    const b = readAmount(cal.img, box, cell, shapes)
    if (!seen && !b.low) return { count: 1, sure: names.every((n) => SINGLE.test(n)), none: true }
    const cut = b.from > (String(b.count).startsWith('1') ? ORNAMENT.one : ORNAMENT.start) && ornate(box, 0)
    const clear = b.low >= 0.85 && b.gap >= 0.1 && (!seen || b.count >= a.count), same = seen && b.low > 0 && a.count === b.count && (native || !b.four)
    if (clear || same) return { count: b.count, sure: !cut }
    return { count: b.low >= 0.7 || b.count > a.count * 5 || !seen ? b.count : a.count, sure: false }
  }
  /** The share of orange in this corner of the cell. 0: top left, 1: bottom right */
  const orange = (box: Box, corner: 0 | 1): number => {
    const n = Math.max(3, Math.round(cell * ORNAMENT.side)), x0 = corner ? box.x + box.w - n : box.x, y0 = corner ? box.y + box.h - n : box.y, { data, width, height } = cal.img
    let some = 0
    for (let y = Math.max(0, y0); y < Math.min(height, y0 + n); y++) for (let x = Math.max(0, x0); x < Math.min(width, x0 + n); x++) { const o = (y * width + x) * 4, r = data[o]!; if (r > 50 && r > data[o + 2]! * 1.5 && r > data[o + 1]! * 1.2) some++ }
    return some / (n * n)
  }
  /** Is there an ornament over this corner? */
  const ornate = (box: Box, corner: 0 | 1): boolean => orange(box, corner) > ORNAMENT.share && orange(box, corner ? 0 : 1) > ORNAMENT.other
  /** Has it got the ornaments of what the player can afford in the Favours window? */
  const offered = (box: Box): boolean => orange(box, 0) > ORNAMENT.left && orange(box, 1) > ORNAMENT.other
  let offers = 0
  /** Is there no color in it, and nothing bright, but something? The navy behind the item doesn't count. */
  const dim = (b: Box): boolean => {
    let some = 0, all = 0, most = 0
    for (let y = b.y + 3; y < Math.min(H, b.y + b.h - 3); y += 2) for (let x = b.x + 3; x < Math.min(cal.img.width, b.x + b.w - 3); x += 2) { const o = (y * cal.img.width + x) * 4, r = cal.img.data[o]!, g = cal.img.data[o + 1]!, l = cal.img.data[o + 2]!; all++; most = Math.max(most, g); if (Math.abs(r - g) > 12 || r - l > 10 || l - r > 40) some++ }
    return all > 0 && some <= all * 0.05 && most > 25 && most < 170
  }
  const bars = (at: Box): number => Math.max(...LEVELS.map((k) => tierBars(cal.img, at, cal.white * k)))
  const marks = (at: Box): number => { for (const k of LEVELS) { const n = tierMarks(cal.img, at, cal.white * k); if (n) return n } return 0 }
  const look = (box: Box, side = cell, /** Items in the inventory are never greyed out. */ favours = true, exact = false) => {
    const { group, nearest, at, best, apart } = identify(cal.picture, box, side, cal.icons, exact), like = byShape(cal.picture, at, nearest) ?? group, byColor = like && real(cal.picture, at, like) ? like : null
    const grey = favours && box.w < cell * 1.5 && box.h < cell * 1.5 ? greyed(cal.img, at, byColor) : null
    return { box, at, loose: best > (cal.icons[0]?.gain ? HDR.near : CLOSE.distance) && apart < FAR.apart, group: byColor, ...grey, grey: !!grey?.group }
  }
  const put = (f: { group: IconGroup; at: Box; box: Box; grey: boolean }) => { const { group, at, box, grey } = f; if (grey || offered(box)) offers++; const names = byLevel(group.names.length > 1 && !grey && ornate(box, 1) ? byTierCovered(group.names, bars(at)) : byTier(group.names, group.names.length > 1 && !grey ? marks(at) : 0), (among) => levelIn(cal.img, box, cell, among)); out.push({ x: box.x / H, y: box.y / H, w: box.w / H, h: box.h / H, names, ...(grey ? { count: 1, sure: names.every((n) => ONE.test(n) || SINGLE.test(n)) } : count(box, group.names)) }) }
  /** Is it a cell of a normal tab? The other tabs have places of their own for some items. */
  const plain = (b: Box): boolean => { const step = GRID.step * H / (cell < CELL * H * 0.7 ? 2 : 1), off = (v: number) => Math.abs(v - Math.round(v)) < 0.1; return off((b.x - TAB.left * H) / step) && off((b.y - TAB.top * H) / step) }
  /** What never stacks has a number only in the tabs with a place of its own for it. Anywhere else a bright part of its icon can look like one, and a key would be worth nine times as much. */
  const count = (box: Box, names: string[]) => { const a = amount(box, names), one = names.every((n) => SINGLE.test(n)), here = one && (window || plain(box)); return { count: here || (one && !a.sure) ? 1 : a.count, sure: a.sure || here } }
  const taken = (b: Box) => out.some((o) => Math.abs(o.x * H - b.x) < cell * 0.7 && Math.abs(o.y * H - b.y) < cell * 0.7)
  /** The boxes that don't have a known item in them. */
  const others = (boxes: Box[]): Spot[] => boxes.filter((b) => !out.some((o) => { const x = (o.x + o.w / 2) * H, y = (o.y + o.h / 2) * H; return x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h })).map((b) => ({ x: b.x / H, y: b.y / H, w: b.w / H, h: b.h / H }))
  /** Stacks show their number even for a single piece. A piece of gear that looks a little like one has none. */
  const doubtful = (f: { box: Box; loose: boolean; group: IconGroup | null }) => f.loose && !!f.group && !f.group.names.every((n) => SINGLE.test(n)) && !!amount(f.box, f.group.names).none
  /** For when something covers the top of the Favours window (favours.ts), so only what lies in it can tell: ornaments, or gray because the player can't afford it. Nothing in a stash tab has them. It misses a window with an Omen the player can afford and hardly anything else. Gear is only asked if nothing else is known; the lines of that window can cut it into cells, and then one of them has the first ornament and another one the second. One or two gray boxes say nothing: there is gear without any color, alone in a tab. */
  const favours = (unknown: Box[]): boolean => (out.length ? offers >= out.length * MOST : unknown.length > 0 && (([0, 1] as const).every((c) => unknown.some((b) => orange(b, c) > ORNAMENT.share)) || (unknown.length > 2 && unknown.filter(dim).length >= unknown.length * MOST)))
  return { out, look, put, taken, others, doubtful, favours, plain }
}

/** An icon between two ornaments can cut the background of its cell in two, and each half looks like an item. Two boxes that fit into one cell together are that cell, or it would be counted twice. */
function oneEach(boxes: Box[], cell: number): Box[] {
  const out: Box[] = []
  for (const b of boxes) {
    const i = out.findIndex((o) => Math.max(o.x + o.w, b.x + b.w) - Math.min(o.x, b.x) <= cell + 3 && Math.max(o.y + o.h, b.y + b.h) - Math.min(o.y, b.y) <= cell + 3), o = out[i]
    if (!o) { out.push(b); continue }
    const x = Math.min(o.x, b.x), y = Math.min(o.y, b.y)
    out[i] = { x, y, w: Math.max(o.x + o.w, b.x + b.w) - x, h: Math.max(o.y + o.h, b.y + b.h) - y }
  }
  return out
}
/** Where else a cell can be: in the rows and columns of the cells that are known, or one step further along a row. */
function besides(known: Box[], cell: number): Box[] {
  const lines = (all: number[]): number[] => { const out: number[] = []; for (const v of all.sort((a, b) => a - b)) if (!out.length || v - out[out.length - 1]! > cell * 0.12) out.push(v); return out }
  const rows = lines(known.map((b) => b.y)), across = known.map((b) => b.x)
  for (const a of known) for (const b of known) { const step = b.x - a.x; if (Math.abs(a.y - b.y) <= cell * 0.12 && step > cell * 0.9 && step < cell * 1.5) across.push(a.x - step, b.x + step) }
  return rows.flatMap((y) => lines(across).filter((x) => x >= 0).map((x) => ({ x, y, w: cell, h: cell })))
}
/** Is there some of an item's background in this cell, even with the golden light of the Currency tab over it? The carvings of a tab have none. */
function backed(img: Picture, b: Box): boolean {
  let some = 0, all = 0; const step = Math.max(2, Math.round(b.w / 17))
  for (let y = b.y + 2; y < b.y + b.h - 2; y += step) for (let x = b.x + 2; x < b.x + b.w - 2; x += step) { const o = (y * img.width + x) * 4, l = img.data[o + 2]!; all++; if (l >= 16 && l <= 60 && l - img.data[o + 1]! >= 6 && img.data[o]! <= 40) some++ }
  return some > all * 0.1
}
/** The items in one window. whole: where to look for items that hide the lines between them; start: the first cell, if it is known to be the Favours window. */
function readCells(cal: Calibration, icons: IconGroup[], whole: Box, start: { x: number; y: number } | null = null): Read {
  const H = cal.img.height, { cell } = cal.cells, offers = !!start, items = oneEach(cal.cells.items, cell)
  if (!items.length) return NOTHING
  const { out, look, put, taken, others, doubtful, favours, plain } = createLooks(cal, icons, cell, offers)
  const isFavours = (unknown: Box[]) => offers || favours(unknown), found = items.map((b) => look(b)), good = found.filter((f) => f.group).map((f) => f.box)
  // An icon that leaves little of the background free can put its box half a cell off: try the rows and columns of the cells around it
  const near = (v: number, all: number[]) => [v, ...new Set(all.filter((x) => x !== v && Math.abs(x - v) < cell * 0.6))], free = (b: Box) => !good.some((g) => Math.abs(g.x - b.x) < cell * 0.7 && Math.abs(g.y - b.y) < cell * 0.7)
  const unknown: Box[] = []
  for (const f of found) {
    let { group, at, box, grey } = f
    // There are only a few icons of several cells, so any gear is a little like one of them; what is left unsure here gets a closer look with the uniques (gear.ts)
    if (f.loose && (box.w > cell * 1.5 || box.h > cell * 1.5)) group = null
    if (!group && box.w < cell * 1.5 && box.h < cell * 1.5) search: for (const y of near(box.y, good.map((g) => g.y))) for (const x of near(box.x, good.map((g) => g.x))) {
      const again = { x, y, w: cell, h: cell }, r = free(again) && (x !== box.x || y !== box.y) ? look(again) : null
      if (r?.group) { ({ group, at, box, grey } = r); good.push(box); break search }
    }
    if (group) put({ group, at, box, grey }); else unknown.push(box)
  }
  // The Favours window draws the lines of its grid on top of the items, hardly brighter than what's behind them, so neighbors can look like
  // one wide item; and it may stand further right than a stash. Whatever is found this way only counts if it's a known item.
  for (const box of findItems(cal.img, whole, NO_LINES).items) {
    if (Math.abs(box.w - cell) > cell * 0.2 || Math.abs(box.h - cell) > cell * 0.2 || taken(box)) continue
    const f = look(box)
    if (f.group) put({ ...f, group: f.group })
  }
  // The Currency tab gives its better orbs a golden frame and a reddish background (since 1.0.1), so nothing shows where their cells are. Whatever is found this way needs its number too
  if (out.length > 3 && !isFavours(unknown)) {
    const large = unknown.filter((b) => b.w > cell * 1.5 || b.h > cell * 1.5), looked = (b: Box) => items.some((o) => Math.abs(o.x - b.x) <= 2 && Math.abs(o.y - b.y) <= 2)
    for (const box of besides(out.map((o) => ({ x: Math.round(o.x * H), y: Math.round(o.y * H), w: cell, h: cell })), cell)) {
      if (box.x + cell > cal.img.width || box.y + cell > H || taken(box) || looked(box) || large.some((o) => box.x < o.x + o.w && box.x + cell > o.x && box.y < o.y + o.h && box.y + cell > o.y)) continue
      // Where the cells are is known in a normal tab, so there an icon may hide all of its background
      const sure = backed(cal.picture, box)
      if (!sure && !plain(box)) continue
      const s = signature(cal.picture, box.x, box.y, cell, cell), f = Math.max(...s) - Math.min(...s) > FLAT ? look(box, cell, false) : null
      if (!f?.group || doubtful(f) || (!sure && f.loose)) continue
      put({ ...f, group: f.group })
      const half = unknown.findIndex((o) => Math.abs(o.x - box.x) < cell * 0.8 && Math.abs(o.y - box.y) < cell * 0.8) // what was seen of this cell before
      if (half >= 0) unknown.splice(half, 1)
    }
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
  // Where the cells of the Favours window are is known as well: whatever covers the background of its own cell is found there
  if (start) for (let k = 0; k < WINDOW.across * WINDOW.down; k++) {
    const step = GRID.step * H, box = { x: Math.round(start.x + (k % WINDOW.across) * step), y: Math.round(start.y + Math.floor(k / WINDOW.across) * step), w: cell, h: cell }
    if (box.x + cell > cal.img.width || box.y + cell > H || out.some((o) => box.x + cell / 2 > o.x * H && box.x + cell / 2 < (o.x + o.w) * H && box.y + cell / 2 > o.y * H && box.y + cell / 2 < (o.y + o.h) * H)) continue
    const s = signature(cal.picture, box.x, box.y, cell, cell), f = Math.max(...s) - Math.min(...s) > FLAT ? look(box, cell, true, true) : null
    if (f?.group && !f.loose && !doubtful(f)) put({ ...f, group: f.group })
  }
  return { items: out, other: others(unknown), cell: cell / H, ...(isFavours(unknown) ? { favours: true } : {}) }
}

export const middle = (v: number[]): number => v.sort((a, b) => a - b)[v.length >> 1] ?? 0
/** The cells of the inventory in the right side of the picture. */
const bagAt = (img: Picture) => ({ x: img.width - GRID.right * img.height, y: GRID.top * img.height, across: GRID.across, down: GRID.down })
/**
 * The items in the open inventory, or in a window whose cells are known. An icon can hide so much of the background that its box is off or missing, above all with only a few of them
 * between gear. The cells of the inventory never move, so each one is looked at where it has to be.
 */
function readGrid(cal: Calibration, icons: IconGroup[], where = bagAt(cal.img), /** The cells worth a look; all of them without it. */ only?: ReadonlySet<number>): Read {
  const H = cal.img.height, side = Math.round(CELL * H), step = GRID.step * H, { x: x0, y: y0, across, down } = where, boxes = cal.cells.items
  const single = boxes.filter((b) => Math.abs(b.w - side) <= 3 && Math.abs(b.h - side) <= 3), off = (v: number, from: number) => { const n = (v - from) / step; return (n - Math.round(n)) * step }
  let dx = middle(single.map((b) => off(b.x, x0))), dy = middle(single.map((b) => off(b.y, y0)))
  const cells = Array.from({ length: across * down }, (_, k) => ({ x: x0 + (k % across) * step, y: y0 + Math.floor(k / across) * step })), at = (c: { x: number; y: number }): Box => ({ x: Math.round(c.x + dx), y: Math.round(c.y + dy), w: side, h: side })
  const full = cells.filter((c, k) => { if (only && !only.has(k)) return false; const b = at(c), s = signature(cal.picture, b.x, b.y, side, side); return Math.max(...s) - Math.min(...s) > FLAT })
  if (!boxes.length && cells.length - full.length < FREE) return NOTHING
  const { out, look, put, others, doubtful } = createLooks(cal, icons, side, true)
  for (const b of boxes) if (b.w > side * 1.5 || b.h > side * 1.5) { const f = look(b, side, false); if (f.group && !f.loose) put({ ...f, group: f.group }) }
  const large = [...out], inLarge = (b: Box) => large.some((o) => { const x = (b.x + b.w / 2) / H, y = (b.y + b.h / 2) / H; return x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h })
  const looked = full.filter((c) => !inLarge(at(c))).map((c) => ({ c, f: look(at(c), side, false) })), found = looked.filter(({ f }) => f.group)
  // The icons show to the pixel where the cells are, and the amounts are read from there
  const fix = { x: middle(found.map(({ f }) => f.at.x - f.box.x)), y: middle(found.map(({ f }) => f.at.y - f.box.y)) }
  dx += fix.x; dy += fix.y
  // Now that the place is known to the pixel, the icons that were nearly recognised get a closer look
  if (found.length) for (const { c, f } of looked) if (!f.group) { const again = look(at(c), side, false, true); if (again.group) found.push({ c, f: again }) }
  for (const { c, f } of found) { const now = { ...f, box: at(c), group: f.group! }; if (!doubtful(now)) put(now) }
  return { items: out, other: others(boxes), cell: side / H }
}
/** The inventory without a stash next to it that shows how this screen draws its colors. */
function readAlone(img: Picture, icons: IconGroup[], area: Box, at = bagAt(img), only?: ReadonlySet<number>): Read {
  const plain = trueColors(img, icons, findItems(img, area))
  if (plain) return readGrid(plain, icons, at, only)
  let best = NOTHING
  for (const cal of hdrColors(img, icons, area)) {
    const r = readGrid(cal, icons, at, only)
    if (r.items.length > best.items.length) best = r
    if (r.items.length > r.other.length * 4) break // nearly all of them, so this is how bright the screen is
  }
  return best.items.length ? best : readGrid(calibrate(img, icons, area, false), icons, at, only)
}
/** Which of its cells have a blue background, as every stack has, however bright the screen is. The others hold gear or nothing, and looking for a stack in each of them takes seconds. */
function blueCells(img: Picture, at: Lattice, step: number): Set<number> {
  const { data, width: W } = img, from = Math.round(step * 0.09), to = Math.round(step * 0.91)
  const out = new Set<number>()
  for (let j = 0; j < at.down; j++) for (let i = 0; i < at.across; i++) {
    const x = Math.round(at.x + i * step), y = Math.round(at.y + j * step)
    let blue = 0, all = 0
    for (let k = from; k < to; k++) for (const [a, b] of [[k, from], [k, to], [from, k], [to, k]] as const) { const o = ((y + b) * W + x + a) * 4, most = Math.max(data[o]!, data[o + 1]!); all++; if (data[o + 2]! >= 14 && data[o + 2]! > most * 1.4) blue++ }
    if (blue > all * 0.1) out.add(j * at.across + i)
  }
  return out
}
/** A window with cells that is neither a stash tab nor the Favours: its stacks. The uniques in it follow with those of the inventory (gear.ts). */
function readWindow({ picture, x }: Bag, icons: IconGroup[], /** The right side of the picture, where the inventory can be open. */ bag?: Bag): Read & Pick<StashReading, 'window' | 'start'> | null {
  const H = picture.height, step = GRID.step * H, own = bag && bagAt(bag.picture), at = latticeAt(picture, step, own && { ...own, x: own.x + (bag.x - x) * H })
  if (!at) return null
  const blue = blueCells(picture, at, step), area = { x: at.x, y: at.y, w: Math.round(at.across * step), h: Math.round(at.down * step) }
  // Most screens show the colors as they are, and a handful of stacks is too few to measure that. So that is tried first
  let r = blue.size ? readGrid(asDrawn(picture, icons, findItems(picture, area)), icons, at, blue) : NOTHING
  if (r.items.length * 2 < blue.size) { const again = readAlone(picture, icons, area, at, blue); if (again.items.length > r.items.length) r = again }
  const there = <A extends Spot>(s: A): A => ({ ...s, x: s.x + x })
  return { items: r.items.map(there), other: r.other.map(there), cell: CELL, window: { across: at.across, down: at.down }, start: { x: at.x / H + x, y: at.y / H } }
}
