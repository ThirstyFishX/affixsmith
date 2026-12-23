import type { Picture } from '../plates.ts'
import { ITEM_BG } from './image.ts'
import { GRID, middle, type Bag, type Seen, type StashReading } from './scan.ts'
import type { Spot } from './taken.ts'

/** Finds the uniques in the open inventory and in a stash tab by their pictures. Rare and magic gear has the picture of its base, which says nothing about what it's worth, so it is left alone. */

/** Bases, and a few runes, that look a little like a unique, or a part of them does. Their pictures are compared too, so that a plain Claymore doesn't get the price of a Shiversting. All flasks are among them. Measured over all item pictures. */
export const LOOKALIKES = ['Arched Greataxe', 'Sanctified Staff', 'Urn Relic', 'Lesser Life Flask', 'Medium Life Flask', 'Greater Life Flask', 'Grand Life Flask', 'Giant Life Flask', 'Colossal Life Flask', 'Gargantuan Life Flask', 'Transcendent Life Flask', 'Ultimate Life Flask', 'Lesser Mana Flask', 'Medium Mana Flask', 'Greater Mana Flask', 'Grand Mana Flask', 'Giant Mana Flask', 'Colossal Mana Flask', 'Gargantuan Mana Flask', 'Transcendent Mana Flask', 'Ultimate Mana Flask', 'Anemic Flask', 'Ceremonial Halberd', 'Warding Rune of Bodyguards', 'Warding Rune of Equinox', 'Warding Rune of Hollowing', 'Warding Rune of Obsession', 'Warding Rune of Salvaging', 'Amber Amulet', 'Amethyst Charm', 'Amethyst Ring', 'Arming Longsword', 'Aromatic Sceptre', 'Ashen Staff', 'Barbed Spear', 'Bastard Sword', 'Bladed Spear', 'Broad Spear', 'Broadsword', 'Chronal Sceptre', 'Claymore', 'Corroded Longsword', 'Dark Blade', 'Devotional Sceptre', 'Diamond', 'Dusk Amulet', 'Falchion', 'Feathered Targe', 'Felled Greatclub', 'Flourished Longsword', 'Forked Spear', 'Golden Hoop', 'Golden Obi', 'Gothic Sword', 'Grounding Charm', 'Hardwood Spear', 'Hefty Quarterstaff', 'Helix Spear', 'Hooded Mask', 'Hunting Spear', 'Iron Ring', 'Ironhead Spear', 'Jade Amulet', 'Kopis', 'Lament Amulet', 'Long Quarterstaff', 'Montante', 'Morning Star', 'Paralysing Staff', 'Pearlescent Amulet', 'Pelage Targe', 'Penumbra Amulet', 'Prismatic Ring', 'Regalia Longsword', 'Rending Halberd', 'Ringed Buckler', 'Rippled Longsword', 'Runic Shortsword', 'Sanctuary Sword', 'Sentinel Greathelm', 'Slaughter Blade', 'Slicing Quarterstaff', 'Smooth Quarterstaff', 'Spiritbone Crown', 'Stellar Amulet', 'Striking Spear', 'Thawing Charm', 'Torment Club', 'Twilight Longsword', 'Twisted Amulet', 'Vampiric Longsword', 'War Spear', 'Warrior Greathelm', 'Wayward Crest Shield', 'Winged Spear', 'Wrapped Quarterstaff']

/** Points across one cell: for the first look at every picture, and for the closer one. */
const ROUGH = 4, POINTS = 2 * ROUGH
/** How much the background around an item counts. Little, because it is another color for what the character can't use. */
const AROUND = 0.15
/** What is worth a closer look; what counts as found, stricter for the small ones (SMALL cells at most), since many things look like a ring; and how far behind every other picture has to be. */
const MAYBE = 0.4, FOUND = 0.9, FOUND_SMALL = 0.93, SMALL = 2, AHEAD = 0.05
/** Sockets are drawn over an item while Alt is held, and the key can be one with Alt. So a large item also counts as found if it fits this well without the part that fits worst, and nothing else does nearly as well. */
const COVERED = { part: 0.3, found: 0.945, ahead: 0.12, cells: 3, bands: [] }
/** A flask is drawn as full as it is, so the same goes for the part of it that is empty. Next to nothing else is one cell wide and two high. */
const DRUNK = { part: 0.4, found: 0.94, ahead: 0.15, bands: [[0.1, 0.35], [0.15, 0.55]] as const }
/** A cell with less contrast than this between its points has nothing in it. */
const FLAT = 40
/** How far the grid may be off, in points of the closer look. */
const SHIFTS = [0, -0.25, 0.25, -0.5, 0.5]
/** The Favours window of a Ritual draws gray and dim what the player can't afford, with a thin frame around it and a seal in its bottom right corner; what they can has an ornament there and in the top left one. dim: how much of the contrast is left; corner: points of the closer look those take; flat, small: FLAT and FOUND_SMALL for the gray ones, where a part of a claw can look like an idol; color: how far apart the colors of a gray point can be, and how many of them may be further. */
const OFFER = { dim: 0.42, corner: 3, flat: 14, small: 0.95, color: 9, share: 0.06 }
/** Pixels per cell in the item pictures, and the empty margin around them. */
const CELL_PX = 104, MARGIN_PX = 4

/** One picture of gear. w, h: its size in cells; rough, close: its colors and how much of each point is the item, red green blue and share. names: none for a picture that is no unique, it only keeps its base from being taken for one. */
export interface GearIcon { names: string[]; w: number; h: number; rough: Float32Array; close: Float32Array }
/** Where the inventory is in the picture, in its pixels: the top left corner, the side of a cell and the number of cells. */
export interface Grid { x: number; y: number; step: number; across: number; down: number }

/** The average color of each of n by m points of this part of the picture. */
function points(p: Picture, x0: number, y0: number, w: number, h: number, n: number, m: number, clear = false): Float32Array {
  const out = new Float32Array(n * m * 4), { data, width, height } = p
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const l = Math.max(0, Math.round(x0 + i * w / n)), r = Math.min(width, Math.max(l + 1, Math.round(x0 + (i + 1) * w / n))), t = Math.max(0, Math.round(y0 + j * h / m)), b = Math.min(height, Math.max(t + 1, Math.round(y0 + (j + 1) * h / m))), o = (j * n + i) * 4
    let a = 0, some = 0
    for (let y = t; y < b; y++) for (let x = l; x < r; x++) {
      const k = (y * width + x) * 4, share = clear ? data[k + 3]! / 255 : 1
      for (let c = 0; c < 3; c++) out[o + c]! += data[k + c]! * share + ITEM_BG[c]! * (1 - share)
      a += share; some++
    }
    if (some) { for (let c = 0; c < 3; c++) out[o + c]! /= some; out[o + 3] = a / some }
  }
  return out
}
/** The same with half as many points each way. */
function half(a: Float32Array, n: number, m: number): Float32Array {
  const out = new Float32Array(n * m)
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) out[((j >> 1) * (n >> 1) + (i >> 1)) * 4 + c]! += a[(j * n + i) * 4 + c]! / 4
  return out
}
/** What a picture of gear looks like when it is small. pic: with its transparent background. */
export function gearOf(pic: Picture, names: string[]): GearIcon {
  const cells = (n: number) => Math.max(1, Math.round((n - MARGIN_PX) / CELL_PX)), w = cells(pic.width), h = cells(pic.height), edge = pic.width > CELL_PX && (pic.width - MARGIN_PX) % CELL_PX === 0 ? MARGIN_PX / 2 : 0
  const close = points(pic, edge, edge, pic.width - 2 * edge, pic.height - 2 * edge, w * POINTS, h * POINTS, true)
  return { names, w, h, close, rough: half(close, w * POINTS, h * POINTS) }
}
/** How alike a part of the grid and a picture are: 1 is the same. A brighter or paler screen doesn't matter. without: leaves out this share of the item, where it fits worst. bands: rows, as shares of the height, that may be the part to leave out; the search for it starts at each of them as well. */
function alike(grid: Float32Array, wide: number, x: number, y: number, look: Float32Array, n: number, m: number, without = 0, bands: readonly (readonly [number, number])[] = [], /** The points that count, if not all of them do. */ only?: Uint8Array): number {
  const fit = (use?: Uint8Array) => {
    let sw = 0, sa = 0, sb = 0, ab = 0, aa = 0, bb = 0
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const at = j * n + i, g = ((y + j) * wide + x + i) * 4, k = at * 4, w = AROUND + look[k + 3]!
      if ((use && !use[at]) || (only && !only[at])) continue
      for (let c = 0; c < 3; c++) { const a = grid[g + c]!, b = look[k + c]!; sw += w; sa += w * a; sb += w * b; ab += w * a * b; aa += w * a * a; bb += w * b * b }
    }
    const va = aa - sa * sa / sw, vb = bb - sb * sb / sw, cov = ab - sa * sb / sw
    return { score: va > sw * 4 && vb > 0 ? cov / Math.sqrt(va * vb) : 0, gain: vb > 0 ? cov / vb : 0, base: (sa - (vb > 0 ? cov / vb : 0) * sb) / sw }
  }
  const whole = fit()
  if (!without) return whole.score
  let best = 0
  for (const band of [null, ...bands]) {
    let now = band ? fit(Uint8Array.from({ length: n * m }, (_, at) => { const v = (Math.floor(at / n) + 0.5) / m; return v < band[0] || v > band[1] ? 1 : 0 })) : whole
    for (let round = 0; round < 3; round++) {
      const off = Array.from({ length: n * m }, (_, at) => { const g = ((y + Math.floor(at / n)) * wide + x + at % n) * 4, k = at * 4; let d = 0; for (let c = 0; c < 3; c++) d += (grid[g + c]! - now.gain * look[k + c]! - now.base) ** 2; return { at, d: d * (AROUND + look[k + 3]!), w: only && !only[at] ? 0 : AROUND + look[k + 3]! } }).sort((a, b) => b.d - a.d), use = new Uint8Array(n * m).fill(1)
      let left = without * off.reduce((a, o) => a + o.w, 0)
      for (const o of off) { if ((left -= o.w) < 0) break; use[o.at] = 0 }
      now = fit(use)
    }
    best = Math.max(best, now.score)
  }
  return best
}

/** The points of an item in the Favours window that neither the ornaments nor the frame and the seal can cover. */
function insideOf(n: number, m: number, gray: boolean): Uint8Array {
  const c = OFFER.corner, edge = gray ? 1 : 0
  return Uint8Array.from({ length: n * m }, (_, at) => { const i = at % n, j = Math.floor(at / n); return (i < c && j < c) || (i >= n - c && j >= m - c) || i < edge || j < edge || i >= n - edge || j >= m - edge ? 0 : 1 })
}
/** No color in this part of the grid but the navy behind the item. */
function isGray(grid: Float32Array, wide: number, x: number, y: number, n: number, m: number, only: Uint8Array): boolean {
  let colored = 0, all = 0
  for (let at = 0; at < n * m; at++) { if (!only[at]) continue; const o = ((y + Math.floor(at / n)) * wide + x + at % n) * 4, r = grid[o]!, g = grid[o + 1]!, b = grid[o + 2]!; all++; if (Math.abs(r - g) > OFFER.color || r - b > OFFER.color || b - r > 40) colored++ }
  return colored <= all * OFFER.share
}
/** The same picture as the Favours window draws it for someone who can't afford it: without its colors, on the same background. */
function grayed(i: GearIcon): GearIcon {
  const gray = (a: Float32Array): Float32Array => { const out = a.slice(); for (let o = 0; o < a.length; o += 4) { const bg = 1 - a[o + 3]!, light = OFFER.dim * (0.3 * (a[o]! - ITEM_BG[0]! * bg) + 0.59 * (a[o + 1]! - ITEM_BG[1]! * bg) + 0.11 * (a[o + 2]! - ITEM_BG[2]! * bg)); for (let c = 0; c < 3; c++) out[o + c] = light + ITEM_BG[c]! * bg } return out }
  return { ...i, rough: gray(i.rough), close: gray(i.close) }
}

/** x, y, w, h: its cells. names: none if it is a base. */
export interface Match { x: number; y: number; w: number; h: number; names: string[]; score: number }
/** The uniques in the cells of the grid that hold no known stack. */
export function findGear(pic: Picture, grid: Grid, icons: readonly GearIcon[], taken: (x: number, y: number) => boolean, /** In the Favours window: the items the player can afford, or the gray ones. */ offers?: 'color' | 'gray'): Match[] {
  const { across, down, step } = grid, wide = across * POINTS, tall = down * POINTS, looks = new Map<string, { close: Float32Array; rough: Float32Array }>()
  const at = (dx: number, dy: number) => { const k = `${dx},${dy}`; let l = looks.get(k); if (!l) { const close = points(pic, grid.x + dx * step / POINTS, grid.y + dy * step / POINTS, across * step, down * step, wide, tall); looks.set(k, l = { close, rough: half(close, wide, tall) }) } return l }
  const first = at(0, 0), all: Match[] = [], low = offers === 'gray' ? OFFER.flat : FLAT, masks = new Map<string, Uint8Array>()
  const only = (n: number, m: number): Uint8Array | undefined => { if (!offers) return; const k = `${n}x${m}`; let u = masks.get(k); if (!u) masks.set(k, u = insideOf(n, m, offers === 'gray')); return u }
  // Most cells of a tab are empty, and an empty one is a single color
  const flat = Array.from({ length: across * down }, (_, k) => { let least = 255, high = 0; for (let j = 0; j < POINTS; j++) for (let i = 0; i < POINTS; i++) { const o = ((Math.floor(k / across) * POINTS + j) * wide + k % across * POINTS + i) * 4; for (let c = 0; c < 3; c++) { least = Math.min(least, first.close[o + c]!); high = Math.max(high, first.close[o + c]!) } } return high - least < low })
  for (let y = 0; y < down; y++) for (let x = 0; x < across; x++) {
    const sizes = new Map<string, { icon: GearIcon; score: number }[]>(), grays = new Map<number, boolean>()
    /** Each of the two looks at the Favours window takes the items that are for it: the gray ones, or the others. */
    const ours = (w: number, h: number): boolean => { if (!offers) return true; const k = w * 100 + h; let g = grays.get(k); if (g === undefined) grays.set(k, g = isGray(first.close, wide, x * POINTS, y * POINTS, w * POINTS, h * POINTS, only(w * POINTS, h * POINTS)!)); return g === (offers === 'gray') }
    for (const icon of icons) {
      if (x + icon.w > across || y + icon.h > down) continue
      let free = true, empty = true
      for (let j = 0; j < icon.h && free; j++) for (let i = 0; i < icon.w; i++) { if (taken(x + i, y + j)) { free = false; break } empty &&= flat[(y + j) * across + x + i]! }
      if (!free || empty || !ours(icon.w, icon.h)) continue
      const rough = alike(first.rough, wide / 2, x * ROUGH, y * ROUGH, icon.rough, icon.w * ROUGH, icon.h * ROUGH)
      if (rough < MAYBE) continue
      const k = `${icon.w}x${icon.h}`; sizes.set(k, [...sizes.get(k) ?? [], { icon, score: rough }])
    }
    for (const list of sizes.values()) {
      const near = list.sort((a, b) => b.score - a.score).slice(0, 6), { w, h } = near[0]!.icon, loose = w === 1 && h === 2 ? DRUNK : w * h >= COVERED.cells ? COVERED : null
      const fits = near.map(({ icon }) => {
        const n = icon.w * POINTS, m = icon.h * POINTS; let score = 0, on = first.close
        for (const dx of SHIFTS) for (const dy of SHIFTS) { const l = at(dx, dy).close, v = alike(l, wide, x * POINTS, y * POINTS, icon.close, n, m, 0, [], only(n, m)); if (v > score) { score = v; on = l } }
        return { icon, score, most: loose ? alike(on, wide, x * POINTS, y * POINTS, icon.close, n, m, loose.part, loose.bands, only(n, m)) : 0 }
      })
      const lead = (of: 'score' | 'most') => { const [a, b] = [...fits].sort((a, b) => b[of] - a[of]); return { icon: a!.icon, score: a![of], ahead: a![of] - (b?.[of] ?? 0) } }, plain = lead('score'), most = lead('most')
      const got = plain.score >= (plain.icon.w * plain.icon.h > SMALL ? FOUND : offers === 'gray' ? OFFER.small : FOUND_SMALL) && plain.ahead >= AHEAD ? plain : loose && most.score >= loose.found && most.ahead >= loose.ahead ? most : null
      if (got) all.push({ x, y, w: got.icon.w, h: got.icon.h, names: got.icon.names, score: got === plain ? got.score : got.score - 0.1 })
    }
  }
  // The one that fits best gets its cells first. A base takes its cells too: a part of it must not become something else
  const out: Match[] = []
  for (const m of all.sort((a, b) => b.score - a.score)) if (!out.some((o) => m.x < o.x + o.w && o.x < m.x + m.w && m.y < o.y + o.h && o.y < m.y + m.h)) out.push(m)
  return out
}

/** The cells of a normal stash tab, in picture heights from the top left corner of the game: 12 by 12, or twice as many of half the size. One row more, for a tab inside a folder, which stands lower. */
const TAB = { left: 0.0153, top: 0.1174, across: 12, down: 13 }
/** The uniques in one window, as items for the list. known: what was already read in it: its cells are left alone, and it shows to the pixel where the grid is. unknown: what no icon fits. Its boxes can be off, so without anything known the usual place of the grid is tried as well. */
function inWindow(pic: Picture, grid: Grid, known: readonly Spot[], unknown: readonly Spot[], icons: readonly GearIcon[], favours = false): Seen[] {
  const H = pic.height, { step } = grid, off = (v: number, from: number) => { const n = (v * H - from) / step; return (n - Math.round(n)) * step }, shift = (by: readonly Spot[]) => ({ x: middle(by.map((s) => off(s.x, grid.x))), y: middle(by.map((s) => off(s.y, grid.y))) })
  let best: { found: Match[]; x: number; y: number } = { found: [], x: 0, y: 0 }
  const dim = favours ? icons.map(grayed) : []
  for (const by of known.length ? [shift(known)] : [{ x: 0, y: 0 }, ...(unknown.length ? [shift(unknown)] : [])]) {
    const x = grid.x + by.x, y = grid.y + by.y, full = new Set<string>()
    for (const s of known) for (let j = 0; j < Math.max(1, Math.round(s.h * H / step)); j++) for (let i = 0; i < Math.max(1, Math.round(s.w * H / step)); i++) full.add(`${Math.round((s.x * H - x) / step) + i},${Math.round((s.y * H - y) / step) + j}`)
    const look = (all: readonly GearIcon[], offers?: 'color' | 'gray') => { const got = findGear(pic, { ...grid, x, y }, all, (cx, cy) => full.has(`${cx},${cy}`), offers); for (const m of got) for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) full.add(`${m.x + i},${m.y + j}`); return got }
    const found = (favours ? [...look(dim, 'gray'), ...look(icons, 'color')] : look(icons)).filter((m) => m.names.length)
    if (found.length > best.found.length) best = { found, x, y }
  }
  return best.found.map((m) => ({ x: (best.x + m.x * step) / H, y: (best.y + m.y * step) / H, w: m.w * step / H, h: m.h * step / H, names: m.names, count: 1, sure: true, unique: true }))
}
/** Adds the uniques in the tab and in the inventory to what was read. */
export function withUniques(read: StashReading, tab: Picture, bag: Bag, icons: readonly GearIcon[]): StashReading {
  const side = <A extends Spot & { bag?: true }>(all: readonly A[], right: boolean): Spot[] => all.filter((s) => !!s.bag === right).map(({ x, y, w, h }) => ({ x: right ? x - bag.x : x, y, w, h })), H = bag.picture.height, step = GRID.step
  const found = inWindow(bag.picture, { x: bag.picture.width - GRID.right * H, y: GRID.top * H, step: step * H, across: GRID.across, down: GRID.down }, side(read.items, true), side(read.other, true), icons).map((s) => ({ ...s, x: s.x + bag.x, bag: true as const })) as Seen[]
  const known = side(read.items, false), unknown = side(read.other, false), T = tab.height, times = read.cell && read.cell < step * 0.7 ? 2 : 1
  // The Favours window has cells of the same size, but stands further right
  if (known.length || unknown.length) found.push(...inWindow(tab, { x: TAB.left * T, y: TAB.top * T, step: step * T / times, across: read.favours ? Math.floor((tab.width / T - TAB.left) / step - 0.5) : TAB.across * times, down: TAB.down * times }, known, unknown, icons, read.favours))
  const on = (o: Spot & { bag?: true }) => { const x = o.x + o.w / 2, y = o.y + o.h / 2; return found.some((f) => !!f.bag === !!o.bag && x > f.x && x < f.x + f.w && y > f.y && y < f.y + f.h) }
  return { ...read, items: [...read.items, ...found], other: read.other.filter((o) => !on(o)) }
}
