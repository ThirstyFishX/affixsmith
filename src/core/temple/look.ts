import type { Picture } from '../plates.ts'
import { ALL, IN, colOf, rowOf, type Exits } from './board.ts'
import type { RoomId } from './rooms.ts'

/**
 * Reads the Temple Console from a single picture of the game: what stands on each of the 81 places, at which tier, which way the Paths go and which cards
 * are in the hand. The board has a fixed place and size in game heights; Atziri's head above its corner says where exactly it is. Rooms are told by their
 * icon without its brightness, a Path by the gold lines along the road. Everything that isn't clear stays out: nothing is guessed.
 */
export interface Mark { id: RoomId | 'atziri'; /** The icon as it is in data/temple-icons.json, RGBA. */ size: number; px: Uint8ClampedArray | Uint8Array }
export interface Card { k: RoomId; /** A Path: its open sides, a bit for each (see SIDES in board.ts). */ exits?: number }
export interface Seen {
  board: (RoomId | null)[]; /** The tier next to the icon, 0 without a room. */ tier: number[]; /** Open sides of the Paths. */ exits: Exits
  hand: Card[]; /** Cards that are there but could not be told. */ unsure: number; /** Places where something stands that could not be told. */ unclear: number[]
  /** The empty places the game has lit up, because a card is picked there: where that card may go. Empty if it isn't clear; one that something covers can be missing. */ lit: number[]
}
/** Distances in game heights: from one place to the next, the first place behind the way in, the column of the cards. Measured on the game at 16:9. */
const STEP = { x: 0.04836, y: 0.04142 }, ENTRY_Y = 0.6484, SIZE = 0.0382, CARDS = { x: 0.2624, y: 0.4862, step: 0.1003 }, HAND = 6
const G = 20

interface Ref { id: Mark['id']; v: Float32Array; w: Float32Array; /** Mean and spread, so that only the picture's own are left to work out. */ mean: number; len: number }
/** The icon on a small grid. gray: how the game draws what isn't open yet. */
function refOf(m: Mark, gray: boolean): Ref {
  const n = m.size, v = new Float32Array(G * G * 3), w = new Float32Array(G * G)
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    let s = 0, c = 0
    const t = [0, 0, 0], k = y * G + x
    for (let j = Math.floor(y * n / G); j < (y + 1) * n / G && j < n; j++) for (let i = Math.floor(x * n / G); i < (x + 1) * n / G && i < n; i++) {
      const o = (j * n + i) * 4, a = m.px[o + 3]! / 255, l = 0.3 * m.px[o]! + 0.59 * m.px[o + 1]! + 0.11 * m.px[o + 2]!
      c++; s += a
      for (let q = 0; q < 3; q++) t[q]! += (gray ? l : m.px[o + q]!) * a + 18 * (1 - a) // on the dark ground of a room
    }
    // What is see-through shows the room behind it, which looks different every time
    w[k] = s / c < 0.25 ? 0 : s / c
    for (let q = 0; q < 3; q++) v[k * 3 + q] = t[q]! / c
  }
  let s = 0, a = 0, len = 0
  for (let k = 0; k < G * G; k++) for (let q = 0; q < 3; q++) { s += w[k]!; a += w[k]! * v[k * 3 + q]! }
  const mean = a / s
  for (let k = 0; k < G * G; k++) for (let q = 0; q < 3; q++) len += w[k]! * (v[k * 3 + q]! - mean) ** 2
  return { id: m.id, v, w, mean, len }
}
/** Only what hangs on nothing yet is drawn gray. None of these has tiers. */
const GRAY: readonly Mark['id'][] = ['atziri', 'architect', 'key', 'currency', 'gem', 'augment', 'tablet', 'unique', 'extract', 'water', 'mountain', 'grass', 'forest', 'swamp', 'desert']
export const refsOf = (marks: readonly Mark[]): Ref[] => marks.flatMap((m) => [refOf(m, false), ...(GRAY.includes(m.id) ? [refOf(m, true)] : [])])

/** A square of the picture on the small grid; null if it lies outside. */
function cut(img: Picture, cx: number, cy: number, z: number): Float32Array | null {
  const x0 = cx - z / 2, y0 = cy - z / 2, k = z / G, out = new Float32Array(G * G * 3)
  if (x0 < 0 || y0 < 0 || x0 + z > img.width || y0 + z > img.height) return null
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const xa = Math.round(x0 + x * k), xb = Math.min(img.width, Math.max(xa + 1, Math.round(x0 + (x + 1) * k))), ya = Math.round(y0 + y * k), yb = Math.min(img.height, Math.max(ya + 1, Math.round(y0 + (y + 1) * k))), o = (y * G + x) * 3
    let r = 0, g = 0, b = 0, n = 0
    for (let j = ya; j < yb; j++) for (let i = xa, p = (j * img.width + xa) * 4; i < xb; i++, p += 4) { r += img.data[p]!; g += img.data[p + 1]!; b += img.data[p + 2]!; n++ }
    if (n) { out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n }
  }
  return out
}
/** How alike, at most 1. A flat place is like nothing. */
function alike(v: Float32Array, r: Ref): number {
  let s = 0, a = 0
  for (let k = 0; k < G * G; k++) { const w = r.w[k]!; if (w) { s += 3 * w; a += w * (v[k * 3]! + v[k * 3 + 1]! + v[k * 3 + 2]!) } }
  a /= s
  let ab = 0, aa = 0
  for (let k = 0; k < G * G; k++) { const w = r.w[k]!; if (w) for (let q = 0; q < 3; q++) { const x = v[k * 3 + q]! - a; ab += w * x * (r.v[k * 3 + q]! - r.mean); aa += w * x * x } }
  return aa < s * 40 ? 0 : ab / Math.sqrt(aa * r.len)
}
interface Hit { id: Mark['id']; score: number; /** Ahead of the next kind of room. */ gap: number; x: number; y: number }
/** The most alike icon around a place. */
function bestFor(img: Picture, refs: readonly Ref[], x: number, y: number, z: number, reach: number, step: number): Hit | null {
  const top = new Map<Mark['id'], number>()
  let hit: Hit | null = null
  for (let j = -reach; j <= reach + 1e-6; j += step) for (let i = -reach; i <= reach + 1e-6; i += step) {
    const v = cut(img, x + i, y + j, z)
    if (v) for (const r of refs) { const s = alike(v, r); if (s > (top.get(r.id) ?? 0)) { top.set(r.id, s); if (!hit || s > hit.score) hit = { id: r.id, score: s, gap: 0, x: x + i, y: y + j } } }
  }
  if (hit) hit.gap = hit.score - Math.max(0, ...[...top].filter(([id]) => id !== hit!.id).map(([, s]) => s))
  return hit
}
const isSure = (h: Hit | null): h is Hit => !!h && ((h.score >= 0.8 && h.gap >= 0.08) || (h.score >= 0.7 && h.gap >= 0.18))

/** Where the board is in the picture: the place behind the way in, and one place further. */
interface Where { x: number; y: number; sx: number; sy: number }
/** Up right, down right, down left, up left, as steps along a column of letters (a) and against the numbers (b). The order is that of SIDES in board.ts. */
const WAYS = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const
type At = (x: number, y: number) => readonly [number, number, number]
const reader = (img: Picture): At => (x, y) => {
  const X = Math.floor(x), Y = Math.floor(y)
  if (X < 0 || Y < 0 || X + 1 >= img.width || Y + 1 >= img.height) return [0, 0, 0]
  const fx = x - X, fy = y - Y, o = (Y * img.width + X) * 4, down = img.width * 4, d = img.data, g = (q: number) => (d[o + q]! * (1 - fx) + d[o + 4 + q]! * fx) * (1 - fy) + (d[o + down + q]! * (1 - fx) + d[o + down + 4 + q]! * fx) * fy
  return [g(0), g(1), g(2)]
}
/** The gold lines around a road, at each of its four sides: across it (closed), or along it to the next place (open). Red lines of power don't count: they have as much blue as green. */
function linesAt(at: At, X: number, Y: number, w: Where): { wall: number[]; arm: number[]; sum: number } {
  const gold = (a: number, b: number) => { const p = at(X + (a + b) * w.sx, Y + (a - b) * w.sy); return p[1] - p[2] }
  const most = (k: number, from: number, far: readonly number[], along: boolean) => { const [a, b] = WAYS[k]!; let s = 0; for (const t of far) { let m = -99; for (let q = from; q <= from + 0.121; q += 0.02) m = Math.max(m, along ? gold(a * t + b * q, b * t + a * q) : gold(a * q + b * t, b * q + a * t)); s += m } return s / far.length }
  const wall = [0, 1, 2, 3].map((k) => most(k, 0.14, [-0.13, -0.09, -0.05, 0.05, 0.09, 0.13], false)), arm = [0, 1, 2, 3].map((k) => Math.min(most(k, 0.14, [0.26, 0.3, 0.34], true), most(k, -0.26, [0.26, 0.3, 0.34], true)))
  return { wall, arm, sum: wall.reduce((s, x, k) => s + Math.max(x, arm[k]!), 0) }
}
/** How bright the game is drawn, by the first step behind the door, which is always a Path: how brown its floor is, and how bright its lines. */
interface Light { floor: number; brown: number; lines: number }
function floorAt(at: At, X: number, Y: number, w: Where): { floor: number; brown: number; /** Something stands on it. */ spread: number } {
  let r = 0, g = 0, b = 0, low = 255, high = 0
  // Beside the middle of the road, where a red line of power can run
  for (const [m, n] of [[0.12, 0.12], [0.12, 0.08], [0.08, 0.12]] as const) for (const s of [-1, 1]) for (const t of [-1, 1]) { const p = at(X + (m * s + n * t) * w.sx, Y + (m * s - n * t) * w.sy); r += p[0] / 12; g += p[1] / 12; b += p[2] / 12; low = Math.min(low, p[1]); high = Math.max(high, p[1]) }
  return { floor: g, brown: r - b, spread: high - low }
}
/** The open sides of a Path, or null if there is no road here: its floor is brown, an empty place nearly black. */
function roadAt(at: At, X: number, Y: number, w: Where, light: Light): number | null {
  const f = floorAt(at, X, Y, w)
  if (f.floor < light.floor * 0.5 || f.brown < light.brown * 0.4 || f.spread > light.floor * 1.1) return null
  const l = linesAt(at, X, Y, w)
  return l.sum < light.lines * 0.42 ? null : l.arm.reduce((s, a, k) => s + (a > l.wall[k]! ? 1 << k : 0), 0)
}
/** The frame of a room is gold. A green one is only the shadow of the card under the mouse, or a place it may go to. */
function frameAt(at: At, X: number, Y: number, w: Where, light: Light): 'gold' | 'green' | null {
  let red = 0, gold = 0
  for (const [a, b] of WAYS) for (const t of [-0.24, 0.24]) {
    let m: readonly [number, number, number] = [0, 0, 0]
    for (let q = 0.28; q <= 0.5; q += 0.01) { const A = a * q + b * t, B = b * q + a * t, p = at(X + (A + B) * w.sx, Y + (A - B) * w.sy); if (p[1] - p[2] > m[1] - m[2]) m = p }
    red += (m[0] - m[1]) / 8; gold += (m[1] - m[2]) / 8
  }
  return gold < light.lines * 0.1 ? null : red > 1 ? 'gold' : red < 0 || gold < light.lines * 0.18 ? 'green' : 'gold'
}
/** How much greener than anything else the frame of an empty place is, at the side where it is least: a card may cover a part of it. */
function greenAt(at: At, X: number, Y: number, w: Where): number {
  return WAYS.map(([a, b]) => {
    let s = 0
    for (const t of [-0.3, -0.2, -0.1, 0.1, 0.2, 0.3]) { let m = -99; for (let q = 0.34; q <= 0.5; q += 0.01) { const A = a * q + b * t, B = b * q + a * t, p = at(X + (A + B) * w.sx, Y + (A - B) * w.sy); m = Math.max(m, p[1] - Math.max(p[0], p[2])) } s += m / 6 }
    return s
  }).sort((p, q) => p - q)[1]!
}
/** The places that are lit up. Most empty ones never are, so they show how green the picture is by itself; and the last lit one has to be twice as green as the next, or none counts. */
function litAt(at: At, w: Where, empty: readonly number[], light: Light): number[] {
  const all = empty.map((i) => { const [x, y] = spot(w, i); return [i, greenAt(at, x, y, w)] as const }), usual = Math.max(0, all.map(([, g]) => g).sort((p, q) => p - q)[all.length >> 1] ?? 0)
  const up = all.map(([i, g]) => [i, g - usual] as const).sort((p, q) => q[1] - p[1]), n = up.findLastIndex(([, g], j) => g >= 1.2 && g >= 2 * (up[j + 1]?.[1] ?? 0)) + 1, lit = up.slice(0, n).map(([i]) => i).sort((p, q) => p - q)
  // The place under the mouse is green because of the card held over it, and tells nothing about the others
  return lit.every((i) => { const [x, y] = spot(w, i); return floorAt(at, x, y, w).spread > light.floor * 0.7 }) ? [] : lit
}
/** The Roman number at the lower right of an icon; none is tier I. */
function tierAt(at: At, X: number, Y: number, w: Where, light: Light): number {
  const k = w.sx / 54.4, bright = Math.min(1.2, light.lines / 90), ink = (from: number, to: number) => Array.from({ length: 24 }, (_, i) => { let s = 0, n = 0; for (let y = from; y <= to; y++, n++) { const p = at(X + (8 + i) * k, Y + y * k); s += Math.max(p[0], p[1]) } return s / n })
  // Counted by its strokes: they stand five to six pixels apart on a screen 1125 pixels high, with a dark gap after each
  const p = ink(13, 18), peak = (from: number, to: number) => { let m = from; for (let i = from; i <= to; i++) if ((p[i] ?? 0) > (p[m] ?? 0)) m = i; return m }, low = (from: number, to: number) => Math.min(...p.slice(from, to + 1)), deep = 23 * bright
  const one = peak(0, 6), two = peak(one + 4, one + 7), v1 = low(one + 1, two - 1)
  if (p[one]! < 55 * bright || p[one]! - v1 < deep || p[two]! - v1 < deep) return 1
  // IV ends in one point where III has two feet
  const foot = ink(18, 20), mid = Math.max(...foot.slice(two + 2, two + 5)), sides = Math.max(foot[two]!, foot[two + 6] ?? 0)
  if (mid - sides > deep) return 4
  const three = peak(two + 4, two + 7), v2 = low(two + 1, three - 1), v3 = low(three + 1, three + 4)
  // The third stroke is as bright as the others; what is only the wall behind them is not
  const like = Math.max(deep, 0.6 * (Math.min(p[one]!, p[two]!) - v1))
  return p[three]! - v2 >= like && p[three]! - v3 >= deep ? 3 : 2
}

/** How high the title bar is when the game runs in a window: rows of one colour at the top. 0: there is none. */
function titleBar({ width, height, data }: Picture): number {
  const px = (x: number, y: number, c: number) => data[(y * width + x) * 4 + c]!, xs = Array.from({ length: 40 }, (_, i) => Math.round(width * (0.3 + 0.012 * i))), same = (y: number) => xs.every((x) => [0, 1, 2].every((c) => Math.abs(px(x, y, c) - px(xs[0]!, 4, c)) < 7))
  let y = 4
  while (y < height * 0.1 && same(y)) y++
  return y >= 20 && y < height * 0.1 ? y : 0
}
interface Found { w: Where; z: number }
/** Where the board can be, by Atziri's head: one place for each size the game can have in this picture. */
function find(img: Picture, refs: readonly Ref[]): Found[] {
  const queen = refs.filter((r) => r.id === 'atziri'), bar = titleBar(img), wide = Math.min(img.height, img.width * 9 / 16), sizes = [[0, img.height], ...(wide < img.height ? [[(img.height - wide) / 2, wide]] : []), ...(bar ? [[bar, img.height - bar - 1]] : [])] as [number, number][]
  return sizes.flatMap(([top, h]) => {
    const sx = STEP.x * h, sy = STEP.y * h, x = img.width / 2 + 5 * sx, y = top + ENTRY_Y * h - 9 * sy, z = SIZE * h, a = bestFor(img, queen, x, y, z, h * 0.036, h * 0.004)
    if (!a || a.score < 0.55) return []
    const b = bestFor(img, queen, a.x, a.y, z, h * 0.004, h * 0.001)!
    return b.score >= 0.75 ? [{ w: { x: b.x - 9 * sx, y: b.y + 9 * sy, sx, sy }, z }] : []
  })
}
const spot = (w: Where, i: number) => { const c = colOf(i) - colOf(IN), r = rowOf(IN) - rowOf(i); return [w.x + (c + r) * w.sx, w.y + (c - r) * w.sy, c + r, c - r] as const }
/** Offset and step of a line through these points. */
function line(p: readonly (readonly [number, number])[], step: number): [number, number] {
  const n = p.length, mx = p.reduce((s, [x]) => s + x, 0) / n, my = p.reduce((s, [, y]) => s + y, 0) / n, xx = p.reduce((s, [x]) => s + (x - mx) ** 2, 0), k = n >= 4 && xx > 60 ? p.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / xx : step
  return Math.abs(k / step - 1) > 0.03 ? [my - step * mx, step] : [my - k * mx, k]
}

/** What the picture shows, or null if it isn't the Temple Console; tell: why, for the page. */
export function readConsole(img: Picture, refs: readonly Ref[], tell: (why: string) => void = () => {}): Seen | null {
  const found = find(img, refs), at = reader(img), why: string[] = []
  // With the wrong size hardly any icon fits, so the one with the most rooms is right
  const best = found.map((f) => readAt(img, refs, at, f, (w) => why.push(w))).reduce<ReturnType<typeof readAt>>((a, b) => (b && (!a || b.sure > a.sure) ? b : a), null)
  if (!best) tell(why[0] ?? 'no console')
  return best && best.seen
}
function readAt(img: Picture, refs: readonly Ref[], at: At, f: Found, tell: (why: string) => void): { seen: Seen; /** Rooms that were recognised. */ sure: number } | null {
  const { z } = f, rooms = refs.filter((r) => r.id !== 'atziri'), few = z * 0.09, board: (RoomId | null)[] = ALL.map(() => null), tier = ALL.map(() => 0), exits: Record<number, number> = {}, hits: { i: number; x: number; y: number }[] = []
  const shadows = new Set<number>(), [dx, dy] = spot(f.w, IN), light: Light = { ...floorAt(at, dx, dy, f.w), lines: linesAt(at, dx, dy, f.w).sum }
  if (light.floor < 7 || light.brown < 3 || light.lines < 18) { tell('no way in'); return null }
  const unclear: number[] = []
  let w = f.w
  for (const i of ALL) {
    const [x, y] = spot(w, i), h = bestFor(img, rooms, x, y, z, few, few / 2)
    if (!isSure(h)) continue
    if (frameAt(at, h.x, h.y, w, light) === 'green') shadows.add(i); else { board[i] = h.id as RoomId; hits.push({ i, x: h.x, y: h.y }) }
  }
  if (hits.length) {
    const [x, sx] = line([[9, f.w.x + 9 * f.w.sx], ...hits.map((p) => [spot(w, p.i)[2], p.x] as const)], w.sx), [y, sy] = line([[-9, f.w.y - 9 * f.w.sy], ...hits.map((p) => [spot(w, p.i)[3], p.y] as const)], w.sy)
    w = { x, y, sx, sy }
  }
  for (const i of ALL) {
    const [x, y] = spot(w, i)
    if (shadows.has(i)) continue
    if (board[i]) { tier[i] = GRAY.includes(board[i]!) || board[i] === 'vault' ? 1 : tierAt(at, x, y, w, light); continue }
    const e = roadAt(at, x, y, w, light)
    if (e !== null) { board[i] = 'path'; tier[i] = 1; exits[i] = e; continue }
    const g = floorAt(at, x, y, w)
    if (g.floor > light.floor * 1.3 && g.spread > light.floor && frameAt(at, x, y, w, light) === 'gold') unclear.push(i)
  }
  if (!board[IN]) { tell('no way in'); return null }
  return { sure: hits.length, seen: { board, tier, exits, unclear, lit: litAt(at, w, ALL.filter((i) => !board[i] && !unclear.includes(i)), light), ...handOf(img, at, rooms, w, z, light) } }
}

/** The cards stand under each other on the left, the middle of them always at the same height. On a wide screen they stand at its edge or keep their distance to the board: where more of them are found. */
function handOf(img: Picture, at: At, refs: readonly Ref[], w: Where, z: number, light: Light): { hand: Card[]; unsure: number } {
  const h = w.sx / STEP.x, edge = CARDS.x * h, beside = w.x + (CARDS.x - 16 / 18 + 0.1929) * h, a = columnAt(edge, img, at, refs, w, z, light)
  return Math.abs(edge - beside) < h * 0.03 ? a : [a, columnAt(beside, img, at, refs, w, z, light)].sort((p, q) => q.hand.length - p.hand.length)[0]!
}
function columnAt(X: number, img: Picture, at: At, refs: readonly Ref[], w: Where, z: number, light: Light): { hand: Card[]; unsure: number } {
  const h = w.sx / STEP.x, Y = w.y + (CARDS.y - ENTRY_Y) * h, known = new Map<number, Card | 'odd' | null>(), cards = refs.filter((r) => r.id !== 'architect')
  /** m: half steps from the middle. */
  const card = (m: number): Card | 'odd' | null => {
    if (known.has(m)) return known.get(m)!
    // The column stands a few pixels higher or lower, depending on how many cards there are
    const y = Y + m * CARDS.step * h / 2, near = bestFor(img, cards, X, y, z, h * 0.012, h * 0.003), hit = near && near.score > 0.5 ? bestFor(img, cards, near.x, near.y, z, h * 0.002, h * 0.001) : null
    let c: Card | 'odd' | null = isSure(hit) ? { k: hit.id as RoomId } : null
    if (!c) {
      // A Path has no icon, only its road: it is where the lines are strongest
      let most = 0, top = -99, x0 = X, y0 = y
      for (let j = -6; j <= 6; j++) for (let i = -3; i <= 3; i++) { const a = X + i * h * 0.0018, b = y + j * h * 0.0018, { sum } = linesAt(at, a, b, w), s = sum / light.lines - 0.3 * floorAt(at, a, b, w).spread / light.floor; most = Math.max(most, sum); if (s > top) { top = s; x0 = a; y0 = b } }
      const e = roadAt(at, x0, y0, w, light)
      // A road goes in and out again; what has a single open side is an icon that isn't known here
      c = e && e & (e - 1) ? { k: 'path', exits: e } : e || most > light.lines * 0.42 ? 'odd' : null
    }
    known.set(m, c)
    return c
  }
  let hand: (Card | 'odd')[] = [], score = 0
  for (let n = 1; n <= HAND; n++) {
    // Between two cards there are lines too, but no icon
    const all = Array.from({ length: n }, (_, j) => card(2 * j - (n - 1))), there = all.filter((c) => c !== null), s = there.reduce((q, c) => q + (c === 'odd' ? 0.4 : c.k === 'path' ? 0.9 : 1), 0) - 2 * (n - there.length)
    if (s > 0 && s >= score) { score = s; hand = there }
  }
  return { hand: hand.filter((c): c is Card => c !== 'odd'), unsure: hand.filter((c) => c === 'odd').length }
}
