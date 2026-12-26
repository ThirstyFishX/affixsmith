import type { Picture } from '../plates.ts'
import { WINDOW } from './favours.ts'
import { ITEM_BG } from './image.ts'
import { CELLS as WHOLE } from './lattice.ts'
import { GRID, TAB, middle, type Bag, type Seen, type StashReading } from './scan.ts'
import type { Spot } from './taken.ts'

/** Finds the uniques in the open inventory and in a stash tab by their pictures. Rare and magic gear has the picture of its base, which says nothing about what it's worth, so it is left alone. */

/** Bases, and a few runes, that look a little like a unique, or a part of them does. Their pictures are compared too, so that a plain Claymore doesn't get the price of a Shiversting. All flasks are among them. Measured over all item pictures, drawn in every way the game draws them (Look) and at several screen sizes. */
export const LOOKALIKES = ['Arched Greataxe', 'Sanctified Staff', 'Urn Relic', 'Lesser Life Flask', 'Medium Life Flask', 'Greater Life Flask', 'Grand Life Flask', 'Giant Life Flask', 'Colossal Life Flask', 'Gargantuan Life Flask', 'Transcendent Life Flask', 'Ultimate Life Flask', 'Lesser Mana Flask', 'Medium Mana Flask', 'Greater Mana Flask', 'Grand Mana Flask', 'Giant Mana Flask', 'Colossal Mana Flask', 'Gargantuan Mana Flask', 'Transcendent Mana Flask', 'Ultimate Mana Flask', 'Anemic Flask', 'Ceremonial Halberd', 'Warding Rune of Bodyguards', 'Warding Rune of Equinox', 'Warding Rune of Hollowing', 'Warding Rune of Obsession', 'Warding Rune of Salvaging', 'Amber Amulet', 'Amethyst Charm', 'Amethyst Ring', 'Arming Longsword', 'Aromatic Sceptre', 'Anima Quarterstaff', 'Ashen Staff', 'Aureate Targe', 'Aeonic Quarterstaff', 'Barbed Spear', 'Barrier Quarterstaff', 'Bastard Sword', 'Blackfire Crossbow', 'Bladed Spear', 'Bladed Trap', 'Broad Spear', 'Broadsword', 'Chiming Staff', 'Chronal Sceptre', 'Claymore', 'Commander Sword', 'Construct Hammer', 'Corroded Longsword', 'Crackling Quarterstaff', 'Crescent Quarterstaff', 'Dark Blade', 'Dedalian Crossbow', 'Delirium Tablet', 'Devotional Sceptre', 'Diamond', 'Dread Hatchet', 'Druidic Staff', 'Dusk Amulet', 'Esoteric Crossbow', 'Expedition Tablet', 'Falchion', 'Feathered Targe', 'Felled Greatclub', 'Flourished Longsword', 'Forge Maul', 'Forked Spear', 'Golden Hoop', 'Golden Obi', 'Gothic Quarterstaff', 'Gothic Sword', 'Graceful Quarterstaff', 'Grounding Charm', 'Hardwood Spear', 'Hefty Quarterstaff', 'Helix Spear', 'Hooded Mask', 'Hunting Spear', 'Icicle Flail', 'Iron Ring', 'Ironhead Spear', 'Jade Amulet', 'Kopis', 'Lament Amulet', 'Long Quarterstaff', 'Montante', 'Monument Greataxe', 'Morning Star', 'Paralysing Staff', 'Pearlescent Amulet', 'Pelage Targe', 'Penumbra Amulet', 'Phantom Kris', 'Prismatic Ring', 'Regalia Longsword', 'Rending Halberd', 'Ringed Buckler', 'Rippled Longsword', 'Runic Shortsword', 'Sacrificial Regalia', 'Sanctuary Sword', 'Sectarian Crest Shield', 'Sentinel Greathelm', 'Slaughter Blade', 'Slicing Quarterstaff', 'Smooth Quarterstaff', 'Spiritbone Crown', 'Stalking Belt', 'Steelpoint Quarterstaff', 'Stellar Amulet', 'Striking Spear', 'Talon Claw', 'Thawing Charm', 'Torment Club', 'Twilight Longsword', 'Twisted Amulet', 'Umbral Garb', 'Vampiric Longsword', 'War Spear', 'Warrior Greathelm', 'Wayward Crest Shield', 'Winged Spear', 'Wrapped Quarterstaff']

/** Things that take fewer or more cells in the game than their picture is made for. The game draws it as large as it fits, in the middle. */
export const CELLS: Readonly<Record<string, readonly [number, number]>> = { 'Head of the King': [2, 1] }

/** The names of the uniques by their picture. A few have the very picture of a base, Loreweave that of every Ancient Mail: then it can't tell them apart, and they get no name, like the base, since a wrong price is worse than none. The data has a plain Ring as well, with the picture of Kalandra's Touch. It is taken for that one: nobody seems to have found a plain one. */
export function byPicture(uniques: Iterable<readonly [name: string, picture: string | undefined, base?: string | undefined]>, bases: Readonly<Record<string, { a?: string | null }>>): Map<string, string[]> {
  const out = new Map<string, string[]>(), plain = new Set(Object.entries(bases).filter(([n]) => n !== 'Ring').map(([, b]) => b.a))
  for (const [n, a] of uniques) if (a) out.set(a, plain.has(a) ? [] : [...new Set([...out.get(a) ?? [], n])])
  return out
}

/** The cells an item takes in the game, by its picture. */
export function cellsBy(uniques: Iterable<readonly [name: string, picture: string | undefined, base?: string | undefined]>, on: Readonly<Record<string, readonly string[]>>, bases: Readonly<Record<string, { a?: string | null; z: readonly [number, number] }>>): Map<string, readonly [number, number]> {
  const out = new Map<string, readonly [number, number]>(), home = new Map(Object.entries(on).flatMap(([b, l]) => l.map((n) => [n, b] as const)))
  for (const b of Object.values(bases)) if (b.a && !out.has(b.a)) out.set(b.a, b.z)
  for (const [n, a, b] of uniques) { const z = bases[home.get(n) ?? b ?? '']?.z; if (a && z) out.set(a, z) }
  return out
}

/** Points across one cell: for the first look at every picture, and for the closer one. */
const ROUGH = 4, POINTS = 2 * ROUGH
/** How much the background around an item counts. Little, so that a cell under the mouse still fits. */
const AROUND = 0.15
/** The background of what the character can't use. A dark item on it is far from its picture on the usual one. red: how much more of it than of the other colors a point of it has; some: this share of the points means that it may be that one. */
const UNUSABLE = { ground: [40, 2, 2], red: 3, some: 0.04 } as const
/** The background of the item under the mouse, in the same way: green. The pointer and the two keys next to it cover a part of it, which COVERED allows for; they can pass for the ornaments of a flask, so none is looked for there. */
const HOVERED = { ground: [6, 40, 5], green: 3, some: 0.12 } as const
/** What is worth a closer look; what counts as found, stricter for the small ones (SMALL cells at most), since many things look like a ring; and how far behind every other picture has to be. If it fits better than PERFECT, TIMES as far as it is itself from fitting completely is enough: some swords differ from their base only in the hilt. */
const MAYBE = 0.4, FOUND = 0.9, FOUND_SMALL = 0.93, SMALL = 2, AHEAD = 0.05, PERFECT = 0.98, TIMES = 2
/** Sockets are drawn over an item while Alt is held, and the key can be one with Alt. So a large item also counts as found if it fits this well without the part that fits worst, and nothing else does nearly as well. */
const COVERED = { part: 0.3, found: 0.945, ahead: 0.12, cells: 3, bands: [] }
/** A flask is drawn as full as it is, so the same goes for the part of it that is empty. Next to nothing else is one cell wide and two high. */
const DRUNK = { part: 0.4, found: 0.94, ahead: 0.15, bands: [[0.1, 0.35], [0.15, 0.55]] as const }
/**
 * Those in the Favours window are empty: of what makes up most of the picture nothing is left. In return the ornaments in two of its corners say that something of this very size lies there, which can only be a flask, and none of the plain ones comes
 * as close to a unique as that one does itself. gray: without its colors less tells them apart.
 */
const OFFERED = { part: 0.4, found: 0.84, ahead: 0.1, bands: [[0.2, 0.7]] as const, gray: { found: 0.95, ahead: 0.04 } }
/** Its size in cells. */
const FLASK = '1x2'
/** A cell with less contrast than this between its points has nothing in it. */
const FLAT = 40
/** How far the grid may be off, in points of the closer look. */
const SHIFTS = [0, -0.25, 0.25, -0.5, 0.5]
/**
 * The Favours window of a Ritual draws what the player can't afford without its colors and see-through. Gear has an ornament in its top left and its bottom right corner, an orange one if they can afford it; one that was kept for later has a thin frame and
 * a seal in the bottom right corner. light, cover: how bright the gray is, and how much of the background it hides, measured in pictures of the game; corner: points of the closer look an ornament takes; orange: how much more red than blue shows an orange
 * one; metal, tint: a gray one has more red than this and next to no other color; flat, found, small: FLAT, FOUND and FOUND_SMALL for the gray ones, which have no color to tell them apart; color: how far apart the colors of a gray point can be, and how many of them may be further.
 */
const OFFER = { light: 0.56, cover: 0.68, corner: 3, orange: 38, metal: 30, tint: 12, flat: 14, found: 0.93, small: 0.95, color: 9, share: 0.06 }
/** Pixels per cell in the item pictures, and the empty margin around them. */
const CELL_PX = 104, MARGIN_PX = 4

/** One picture of gear. w, h: its size in cells; rough, close: its colors and how much of each point is the item, red green blue and share. names: none for a picture that is no unique, it only keeps its base from being taken for one. */
export interface GearIcon { names: string[]; /** Not a unique but a thing that takes several cells and never stacks: a key of a boss, an ore. */ thing?: true; w: number; h: number; rough: Float32Array; close: Float32Array }
/** Where the inventory is in the picture, in its pixels: the top left corner, the side of a cell and the number of cells. */
export interface Grid { x: number; y: number; step: number; across: number; down: number }

/** The average color of each of n by m points of this part of the picture. clear: it has a see-through background, and there is nothing but that outside of it. */
function points(p: Picture, x0: number, y0: number, w: number, h: number, n: number, m: number, clear = false): Float32Array {
  const out = new Float32Array(n * m * 4), { data, width, height } = p
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const L = Math.round(x0 + i * w / n), R = Math.max(L + 1, Math.round(x0 + (i + 1) * w / n)), U = Math.round(y0 + j * h / m), D = Math.max(U + 1, Math.round(y0 + (j + 1) * h / m)), l = Math.max(0, L), r = Math.min(width, R), t = Math.max(0, U), b = Math.min(height, D), o = (j * n + i) * 4
    let a = 0, some = clear ? (R - L) * (D - U) - Math.max(0, r - l) * Math.max(0, b - t) : 0
    for (let c = 0; c < 3; c++) out[o + c] = ITEM_BG[c]! * some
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
/**
 * What a picture of gear looks like when it is small. pic: with its transparent background. size: the cells the item takes, if that is known. The picture can be made for fewer of them: that of a Quarterstaff is one wide, that of a Focus
 * two high, and the game puts it in the middle of the cells. A few have another number of pixels for a cell, those of the relics for example.
 */
export function gearOf(pic: Picture, names: string[], size?: readonly [number, number]): GearIcon {
  const cells = (n: number) => Math.max(1, Math.round((n - MARGIN_PX) / CELL_PX)), [w, h] = size ?? [cells(pic.width), cells(pic.height)], edge = pic.width > CELL_PX && (pic.width - MARGIN_PX) % CELL_PX === 0 ? MARGIN_PX / 2 : 0
  let wide = pic.width - 2 * edge, tall = pic.height - 2 * edge
  if (w !== cells(pic.width) || h !== cells(pic.height)) { const per = Math.max(wide / w, tall / h); wide = per * w; tall = per * h }
  const close = points(pic, (pic.width - wide) / 2, (pic.height - tall) / 2, wide, tall, w * POINTS, h * POINTS, true)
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
/** Does an item as large as a flask lie on these cells of the Favours window? It has its ornaments in two corners and nothing in the others; if something ends in the upper cell or begins in the lower one, there is one in the middle as well. */
function flaskAt(grid: Float32Array, wide: number, x: number, y: number, n: number, m: number, gray: boolean): boolean {
  const point = (i: number, j: number) => { const o = ((y + j) * wide + x + i) * 4, r = grid[o]!, more = r - grid[o + 2]!; return gray ? r > OFFER.metal && Math.abs(more) < OFFER.tint : more > OFFER.orange }
  const mark = (i: number, j: number) => [0, 1, 2, 3].some((k) => point(i + k % 2, j + (k >> 1)))
  return mark(0, 0) && mark(n - 2, m - 2) && !point(n - 1, 0) && !point(0, m - 1) && !point(n - 1, m / 2 - 1) && !point(0, m / 2)
}
/** The ways the game draws an item: in color or gray, and on which background. */
type Look = 'plain' | 'red' | 'green' | 'gray' | 'grayred' | 'graygreen'
/** Which of them can be in this part of the grid. offers: it is in the Favours window; without its ornaments an item that has no color itself would pass for a gray one. */
function looksAt(grid: Float32Array, wide: number, x: number, y: number, n: number, m: number, /** The points that count in the Favours window. */ offers?: Uint8Array): Look[] {
  const first = (y * wide + x) * 4, gray = !!offers && grid[first]! - grid[first + 2]! <= OFFER.orange
  let navy = 0, red = 0, all = 0, ground = 0, under = 0
  for (let at = 0; at < n * m; at++) {
    if (offers && !offers[at]) continue
    const o = ((y + Math.floor(at / n)) * wide + x + at % n) * 4, r = grid[o]!, g = grid[o + 1]!, b = grid[o + 2]!, { color } = OFFER
    all++
    if (r >= UNUSABLE.red * Math.max(g, b, 4)) ground++
    if (g >= HOVERED.green * Math.max(r, b, 4)) under++
    if (Math.abs(r - g) > color || r - b > color || b - r > 40) navy++ // no gray on the usual background
    if (Math.abs(g - b) > color || g - r > color || r - g > 45) red++ // nor on the red one
  }
  const usual: Look[] = ground > all * UNUSABLE.some ? ['plain', 'red'] : ['plain']
  // A green item can stand on any background
  if (under > all * HOVERED.some) return [...(gray ? ['graygreen' as const] : []), ...usual, 'green']
  return gray && navy <= all * OFFER.share ? ['gray'] : gray && red <= all * OFFER.share ? ['grayred'] : usual
}
/** The same picture, drawn in another of these ways. */
function drawn(i: GearIcon, look: Look): GearIcon {
  if (look === 'plain') return i
  const gray = look.startsWith('gray'), ground = look === 'gray' ? ITEM_BG : look.endsWith('green') ? HOVERED.ground : UNUSABLE.ground
  const draw = (a: Float32Array): Float32Array => {
    const out = a.slice()
    for (let o = 0; o < a.length; o += 4) {
      const share = a[o + 3]!, free = 1 - share, item = (c: number) => a[o + c]! - ITEM_BG[c]! * free, light = OFFER.light * (0.3 * item(0) + 0.59 * item(1) + 0.11 * item(2))
      for (let c = 0; c < 3; c++) out[o + c] = gray ? light + ground[c]! * (1 - OFFER.cover * share) : item(c) + ground[c]! * free
    }
    return out
  }
  return { ...i, rough: draw(i.rough), close: draw(i.close) }
}

/** x, y, w, h: its cells. names: none if it is a base. */
export interface Match { x: number; y: number; w: number; h: number; names: string[]; thing?: true; score: number }
/** The uniques in the cells of the grid that hold no known stack. offers: it's the grid of the Favours window. */
export function findGear(pic: Picture, grid: Grid, icons: readonly GearIcon[], taken: (x: number, y: number) => boolean, offers = false): Match[] {
  const { across, down, step } = grid, wide = across * POINTS, tall = down * POINTS, looks = new Map<string, { close: Float32Array; rough: Float32Array }>()
  const at = (dx: number, dy: number) => { const k = `${dx},${dy}`; let l = looks.get(k); if (!l) { const close = points(pic, grid.x + dx * step / POINTS, grid.y + dy * step / POINTS, across * step, down * step, wide, tall); looks.set(k, l = { close, rough: half(close, wide, tall) }) } return l }
  const first = at(0, 0), all: Match[] = [], low = offers ? OFFER.flat : FLAT, masks = new Map<string, Uint8Array>(), sets = new Map<Look, GearIcon[]>()
  const only = (n: number, m: number, gray: boolean): Uint8Array | undefined => { if (!offers) return; const k = `${n}x${m}${gray}`; let u = masks.get(k); if (!u) masks.set(k, u = insideOf(n, m, gray)); return u }
  const set = (look: Look): GearIcon[] => { let s = sets.get(look); if (!s) sets.set(look, s = icons.map((i) => drawn(i, look))); return s }
  // Most cells of a tab are empty, and an empty one is a single color
  const flat = Array.from({ length: across * down }, (_, k) => { let least = 255, high = 0; for (let j = 0; j < POINTS; j++) for (let i = 0; i < POINTS; i++) { const o = ((Math.floor(k / across) * POINTS + j) * wide + k % across * POINTS + i) * 4; for (let c = 0; c < 3; c++) { least = Math.min(least, first.close[o + c]!); high = Math.max(high, first.close[o + c]!) } } return high - least < low })
  for (let y = 0; y < down; y++) for (let x = 0; x < across; x++) {
    const sizes = new Map<string, { icon: GearIcon; score: number }[]>(), looks = new Map<string, Look[]>()
    const looksOf = (k: string, n: number, m: number): Look[] => { let l = looks.get(k); if (!l) looks.set(k, l = looksAt(first.close, wide, x * POINTS, y * POINTS, n, m, only(n, m, true))); return l }
    for (const [i, icon] of icons.entries()) {
      if (x + icon.w > across || y + icon.h > down) continue
      let free = true, empty = true
      for (let j = 0; j < icon.h && free; j++) for (let i = 0; i < icon.w; i++) { if (taken(x + i, y + j)) { free = false; break } empty &&= flat[(y + j) * across + x + i]! }
      if (!free || empty) continue
      const k = `${icon.w}x${icon.h}`, best = looksOf(k, icon.w * POINTS, icon.h * POINTS).map((l) => { const d = set(l)[i]!; return { icon: d, score: alike(first.rough, wide / 2, x * ROUGH, y * ROUGH, d.rough, icon.w * ROUGH, icon.h * ROUGH) } }).reduce((a, b) => (b.score > a.score ? b : a))
      if (best.score >= MAYBE || (offers && k === FLASK)) sizes.set(k, [...sizes.get(k) ?? [], best])
    }
    for (const [k, list] of sizes) {
      const gray = looks.get(k)![0]!.startsWith('gray')
      const { w, h } = list[0]!.icon, loose = k === FLASK ? (!offers ? DRUNK : looks.get(k)!.includes('green') || !flaskAt(first.close, wide, x * POINTS, y * POINTS, w * POINTS, h * POINTS, gray) ? null : gray ? { ...OFFERED, ...OFFERED.gray } : OFFERED) : w * h >= COVERED.cells ? COVERED : null
      const near = list.sort((a, b) => b.score - a.score).slice(0, offers && k === FLASK && loose ? list.length : 6)
      const fits = near.map(({ icon }) => {
        const n = icon.w * POINTS, m = icon.h * POINTS; let score = 0, on = first.close
        for (const dx of SHIFTS) for (const dy of SHIFTS) { const l = at(dx, dy).close, v = alike(l, wide, x * POINTS, y * POINTS, icon.close, n, m, 0, [], only(n, m, gray)); if (v > score) { score = v; on = l } }
        return { icon, score, most: loose ? alike(on, wide, x * POINTS, y * POINTS, icon.close, n, m, loose.part, loose.bands, only(n, m, gray)) : 0 }
      })
      const lead = (of: 'score' | 'most') => { const [a, b] = [...fits].sort((a, b) => b[of] - a[of]); return { icon: a!.icon, score: a![of], ahead: a![of] - (b?.[of] ?? 0) } }, plain = lead('score'), most = lead('most')
      // Some uniques have the same picture in other colors. Without them at most a glow tells them apart, so all of them are named
      const close = fits.filter((f) => f.icon !== plain.icon && plain.score - f.score < AHEAD), twin = (f: { icon: GearIcon }) => gray && plain.score >= OFFER.small && plain.icon.names.length > 0 && f.icon.names.length > 0
      const clear = close.every((f) => twin(f) || (plain.score >= PERFECT && plain.score - f.score >= TIMES * (1 - plain.score))), got = plain.score >= (w * h > SMALL ? (gray ? OFFER.found : FOUND) : gray ? OFFER.small : FOUND_SMALL) && clear ? plain : loose && most.score >= loose.found && most.ahead >= loose.ahead ? most : null
      const twins = got === plain ? close.filter(twin).flatMap((f) => f.icon.names) : []
      if (got) all.push({ x, y, w, h, names: [...got.icon.names, ...twins], ...(got.icon.thing ? { thing: true } : {}), score: got === plain ? got.score : got.score - 0.1 })
    }
  }
  // The one that fits best gets its cells first. A base takes its cells too: a part of it must not become something else
  const out: Match[] = []
  for (const m of all.sort((a, b) => b.score - a.score)) if (!out.some((o) => m.x < o.x + o.w && o.x < m.x + m.w && m.y < o.y + o.h && o.y < m.y + m.h)) out.push(m)
  return out
}

/** The uniques in one window, as items for the list. known: what was already read in it: its cells are left alone, and it shows to the pixel where the grid is. unknown: what no icon fits. Its boxes can be off, so without anything known the usual place of the grid is tried as well. placed: the grid is where it has to be, but for a pixel or two. */
function inWindow(pic: Picture, grid: Grid, known: readonly Spot[], unknown: readonly Spot[], icons: readonly GearIcon[], favours = false, placed = false): Seen[] {
  const H = pic.height, { step } = grid, off = (v: number, from: number) => { const n = (v * H - from) / step; return (n - Math.round(n)) * step }, shift = (by: readonly Spot[]) => ({ x: middle(by.map((s) => off(s.x, grid.x))), y: middle(by.map((s) => off(s.y, grid.y))) })
  let best: { found: Match[]; x: number; y: number } = { found: [], x: 0, y: 0 }
  for (const by of placed ? [{ x: 0, y: 0 }] : known.length ? [shift(known)] : [{ x: 0, y: 0 }, ...(unknown.length ? [shift(unknown)] : [])]) {
    const x = grid.x + by.x, y = grid.y + by.y, full = new Set<string>()
    for (const s of known) for (let j = 0; j < Math.max(1, Math.round(s.h * H / step)); j++) for (let i = 0; i < Math.max(1, Math.round(s.w * H / step)); i++) full.add(`${Math.round((s.x * H - x) / step) + i},${Math.round((s.y * H - y) / step) + j}`)
    const found = findGear(pic, { ...grid, x, y }, icons, (cx, cy) => full.has(`${cx},${cy}`), favours).filter((m) => m.names.length)
    if (found.length > best.found.length) best = { found, x, y }
  }
  return best.found.map((m) => ({ x: (best.x + m.x * step) / H, y: (best.y + m.y * step) / H, w: m.w * step / H, h: m.h * step / H, names: m.names, count: 1, sure: true, ...(m.thing ? {} : { unique: true }) }))
}
/** Adds the uniques in the tab and in the inventory to what was read. */
export function withUniques(read: StashReading, tab: Picture, bag: Bag, icons: readonly GearIcon[], /** The middle of the picture, for a window like War Spoils. */ mid?: Bag): StashReading {
  const side = <A extends Spot & { bag?: true }>(all: readonly A[], right: boolean): Spot[] => all.filter((s) => !!s.bag === right).map(({ x, y, w, h }) => ({ x: right ? x - bag.x : x, y, w, h })), H = bag.picture.height, step = GRID.step
  const found = inWindow(bag.picture, { x: bag.picture.width - GRID.right * H, y: GRID.top * H, step: step * H, across: GRID.across, down: GRID.down }, side(read.items, true), side(read.other, true), icons).map((s) => ({ ...s, x: s.x + bag.x, bag: true as const })) as Seen[]
  const known = side(read.items, false), unknown = side(read.other, false), T = tab.height, times = read.cell && read.cell < step * 0.7 ? 2 : 1
  // The Favours window has cells of the same size, but stands further right: where its top says, or, if that is covered, anywhere
  const { start } = read
  if (start && read.window) { if (mid) { const M = mid.picture.height, here = (all: readonly Spot[]) => all.map((s) => ({ ...s, x: s.x - mid.x })); found.push(...inWindow(mid.picture, { x: (start.x - mid.x) * M, y: start.y * M, step: step * M, ...WHOLE }, here(known), here(unknown), icons, false, true).map((s) => ({ ...s, x: s.x + mid.x }))) } }
  else if (start) found.push(...inWindow(tab, { x: start.x * T, y: start.y * T, step: step * T, ...WINDOW }, known, unknown, icons, true, true))
  else if (known.length || unknown.length) found.push(...inWindow(tab, { x: TAB.left * T, y: TAB.top * T, step: step * T / times, across: read.favours ? Math.floor((tab.width / T - TAB.left) / step - 0.5) : TAB.across * times, down: TAB.down * times }, known, unknown, icons, read.favours))
  const on = (o: Spot & { bag?: true }) => { const x = o.x + o.w / 2, y = o.y + o.h / 2; return found.some((f) => !!f.bag === !!o.bag && x > f.x && x < f.x + f.w && y > f.y && y < f.y + f.h) }
  return { ...read, items: [...read.items, ...found], other: read.other.filter((o) => !on(o)) }
}
