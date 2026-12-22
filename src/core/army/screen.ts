import type { Picture } from '../plates.ts'
import { readNumber, type Num } from './digits.ts'
import { createFinder, isFound, type Finder, type Found, type Look } from './look.ts'

/**
 * Makes sense of a picture of the game for the army helper. Three screens matter:
 *  - the battlefield before the battle: the enemy's round marks, eight outlined places on the ground, the own army in the corner at the bottom left;
 *  - the card of a mission on the map: the enemy army, row II above row I;
 *  - the army window: the own army at the top left, everyone who waits in reserve at the right.
 * All places are in game heights from the top left corner of the game.
 */
export interface Seen { /** null: someone stands there, but it isn't sure who. */ id: string | null; /** 0: the number couldn't be read. */ n: number; sure: boolean; x: number; y: number; w: number; h: number }
export interface Screen {
  kind: 'field' | 'mission' | 'army'
  /** Row I from left to right, then row II. */
  enemy: (Seen | null)[] | null; own: (Seen | null)[] | null
  reserve: Seen[]
  /** The Power the game shows; placed: of the troops that already stand on the battlefield. null: not on this screen, or it couldn't be read. */
  power: { own: number | null; enemy: number | null; placed: number | null }
  /** Middle of the eight places on the ground, in the order of the rows; null: they weren't found. */
  places: { x: number; y: number }[] | null
  /** The eight places of the own army in the army window. */
  slots: { x: number; y: number; w: number; h: number }[] | null
}
const H = 1440
/** From one card to the next, in pixels at a game height of 1440, and where the number is on a card. */
const STEP = { x: 135, y: 117 }, NUMBER = { x: 42, y: 81, w: 44, h: 18, tall: 13.5 }
/** The number under a round mark. */
const UNDER = { x: 4, y: 65, w: 51, h: 21, tall: 17 }
/** The army in the corner of the battlefield: its first card, and its Power. */
const TRAY = { x: 85, y: 1210 }, TRAY_POWER = { x: 505, y: 1166, w: 106, h: 38, tall: 21 }, ENEMY_POWER = { x: 77, y: 1234, w: 92, h: 34, tall: 21 }, PLACED_POWER = { x: -169, y: 1234, w: 92, h: 34, tall: 21 }
/** "Enemy Power" on the card of a mission, from its first place. */
const CARD_POWER = { x: 356, y: -53, w: 124, h: 34, tall: 20.5 }

/**
 * The places on the ground, as the camera of the battlefield shows them: from the middle of the picture's width. Every place is a slanted rectangle; along is its
 * long side, across the short one. The next column is one step further down to the right.
 */
const GROUND = { front: { x: -602, y: 457 }, back: { x: -749, y: 565.5 }, column: { x: 320.3, y: 240 }, along: { x: 251, y: 194 }, across: { x: -93, y: 70 } }
/** Where the round marks of the enemy are, seen from the place across from them. Tall troops carry theirs a little higher. */
const MARKS = { front: { x: 245.5, y: -276.5 }, back: { x: 391, y: -382 } }
/** Share of the outline that has to be there. */
const OUTLINE = 0.42

const num = (img: Picture, x: number, y: number, a: { x: number; y: number; w: number; h: number; tall: number }, loose = false): Num | null => { const k = img.height / H; return readNumber(img, x + a.x * k, y + a.y * k, a.w * k, a.h * k, a.tall * k, loose) }
const clear = (n: Num | null): boolean => !!n && n.low >= 0.42 && n.gap >= 0.05
function seen(img: Picture, f: Found, at: typeof NUMBER): Seen {
  const n = num(img, f.x, f.y, at), known = isFound(f), h = img.height
  return { id: known ? f.id : null, n: n?.n ?? 0, sure: known && clear(n), x: f.x / h, y: f.y / h, w: f.w / h, h: f.h / h * (at === NUMBER ? 1.5 : 1) }
}
/** Is there a frame of an enemy around this card? Theirs is red, the others are the color of metal. Green and blue are compared with each other, so a pale or a dark screen gives the same answer. */
function red(img: Picture, f: Found): boolean {
  let reds = 0, n = 0
  // The frame is one bright line, a pixel or two around the edge of the picture
  for (let i = 4; i < 36; i++) for (const down of [false, true]) {
    let any = false, isRed = false
    for (let e = -3; e <= 1; e++) {
      const X = Math.round(down ? f.x + e : f.x + f.w * i / 40), Y = Math.round(down ? f.y + f.h * i / 40 : f.y + e), o = (Y * img.width + X) * 4
      if (X < 0 || Y < 0 || X >= img.width || Y >= img.height) continue
      const r = img.data[o]!, g = img.data[o + 1]!, b = img.data[o + 2]!
      any = true
      if (r - Math.min(g, b) > 22 && r - g > 0.7 * (r - b)) isRed = true
    }
    if (any) { n++; if (isRed) reds++ }
  }
  return n > 0 && reds > n * 0.5
}
/** The search over the whole picture can miss a card. Next to every card that was found, the places where another one would be are looked at closely. */
function withNeighbours(finder: Finder, cards: readonly Found[], k: number): Found[] {
  const out = [...cards], is = (x: number, y: number) => out.some((f) => Math.abs(f.x - x) < 20 * k && Math.abs(f.y - y) < 20 * k), looked = new Set<string>()
  for (let i = 0; i < out.length; i++) for (const [c, r] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    const x = out[i]!.x + c * STEP.x * k, y = out[i]!.y + r * STEP.y * k, key = `${Math.round(x / (20 * k))} ${Math.round(y / (20 * k))}`
    if (x < 0 || y < 0 || is(x, y) || looked.has(key)) continue
    looked.add(key)
    const f = finder.near(x, y)
    if (f && isFound(f) && Math.abs(f.x - x) < 10 * k && Math.abs(f.y - y) < 10 * k) out.push(f)
  }
  return out
}

/** Finds the outlines of the eight places. The whole drawing is moved around until as much of it as possible lies on thin light lines. */
export function findPlaces(img: Picture): { x: number; y: number }[] | null {
  const k = img.height / H, W = img.width, at = (x: number, y: number) => { const o = (y * W + x) * 4; return x < 0 || y < 0 || x >= W || y >= img.height ? -1 : img.data[o]! * 0.4 + img.data[o + 1]! * 0.45 + img.data[o + 2]! * 0.15 }
  const middle = (i: number) => { const g = i < 4 ? GROUND.front : GROUND.back, c = i % 4; return { x: W / 2 + (g.x + c * GROUND.column.x) * k, y: (g.y + c * GROUND.column.y) * k } }
  const points: { x: number; y: number; nx: number; ny: number; short: boolean }[] = []
  for (let i = 0; i < 8; i++) {
    const m = middle(i), { along: a, across: c } = GROUND
    for (const [s, t] of [[a, c], [c, a]] as const) for (const side of [-0.5, 0.5]) { const len = Math.hypot(s.x, s.y), steps = Math.round(len / (s === c ? 5 : 9)); for (let q = 1; q < steps; q++) points.push({ x: m.x + (s.x * (q / steps - 0.5) + t.x * side) * k, y: m.y + (s.y * (q / steps - 0.5) + t.y * side) * k, nx: -s.y / len, ny: s.x / len, short: s === c }) }
  }
  /** Is it lighter here than on both sides? One pixel more or less to the side counts too: the ground isn't flat. */
  const lineAt = (p: typeof points[0], dx: number, dy: number, wide: number): boolean => {
    const off = Math.max(3, 5 * k)
    for (let e = -wide; e <= wide; e++) { const x = p.x + dx + p.nx * e, y = p.y + dy + p.ny * e, c = at(Math.round(x), Math.round(y)); if (c > 70 && c > at(Math.round(x + p.nx * off), Math.round(y + p.ny * off)) + 26 && c > at(Math.round(x - p.nx * off), Math.round(y - p.ny * off)) + 26) return true }
    return false
  }
  /** Short and long sides count the same: only the short ones tell when the drawing slides along the long ones. */
  const share = (dx: number, dy: number, of: typeof points, wide: number) => { let long = 0, short = 0, l = 0, s = 0; for (const p of of) { const is = lineAt(p, dx, dy, wide); if (p.short) { s++; if (is) short++ } else { l++; if (is) long++ } } return (long / l + short / s) / 2 }
  const few = points.filter((_, i) => i % 4 === 0), reach = Math.round(110 * k), step = Math.max(2, Math.round(4 * k))
  let best = { x: 0, y: 0, s: share(0, 0, few, 2) }
  for (let dy = -reach; dy <= reach; dy += step) for (let dx = -reach; dx <= reach; dx += step) { const s = share(dx, dy, few, 2); if (s > best.s + 0.01) best = { x: dx, y: dy, s } }
  let fine = { ...best, s: share(best.x, best.y, points, 2) }
  for (let dy = -step; dy <= step; dy++) for (let dx = -step; dx <= step; dx++) { const s = share(best.x + dx, best.y + dy, points, 2); if (s > fine.s) fine = { x: best.x + dx, y: best.y + dy, s } }
  return fine.s < OUTLINE ? null : Array.from({ length: 8 }, (_, i) => { const m = middle(i); return { x: (m.x + fine.x) / img.height, y: (m.y + fine.y) / img.height } })
}

/** Puts cards into rows and columns. first: the place of the first one; the cards of another block are left out. */
function grid(cards: readonly Found[], first: { x: number; y: number }, columns: number, rows: number, k: number): (Found | null)[] {
  const out: (Found | null)[] = Array(columns * rows).fill(null)
  for (const f of cards) {
    const c = (f.x - first.x) / (STEP.x * k), r = (f.y - first.y) / (STEP.y * k), C = Math.round(c), R = Math.round(r)
    if (C >= 0 && C < columns && R >= 0 && R < rows && Math.abs(c - C) < 0.2 && Math.abs(r - R) < 0.2) out[R * columns + C] = f
  }
  return out
}
/** How dark and how light this screen is: the black and the white of the number on a card. */
function toneOf(img: Picture, f: Found | null | undefined): { black: number; white: number } {
  if (!f) return { black: 8, white: 238 }
  const k = img.height / H, all: number[] = []
  for (let y = Math.round(f.y + NUMBER.y * k); y < f.y + (NUMBER.y + NUMBER.h) * k; y++) for (let x = Math.round(f.x + NUMBER.x * k); x < f.x + (NUMBER.x + NUMBER.w) * k; x++) { const o = (y * img.width + x) * 4; if (o >= 0 && o + 2 < img.data.length) all.push(Math.max(img.data[o]!, img.data[o + 1]!, img.data[o + 2]!)) }
  all.sort((a, b) => a - b)
  return { black: all[Math.floor(all.length * 0.1)] ?? 8, white: all.at(-1) ?? 238 }
}
/** Is something drawn on this card, or is it an empty place (nearly black, with a faint sword or bow)? */
function filled(img: Picture, x: number, y: number, { black, white }: { black: number; white: number }): boolean {
  const k = img.height / H, x0 = Math.max(0, Math.round(x + 10 * k)), y0 = Math.max(0, Math.round(y + 8 * k)), x1 = Math.min(img.width, Math.round(x + 116 * k)), y1 = Math.min(img.height, Math.round(y + 70 * k))
  let s = 0, n = 0
  for (let j = y0; j < y1; j += 2) for (let i = x0; i < x1; i += 2) { const o = (j * img.width + i) * 4; s += Math.max(img.data[o]!, img.data[o + 1]!, img.data[o + 2]!); n++ }
  return n > 0 && s / n > black + 0.235 * (white - black)
}

/** tell: hears what was found if it is none of the three. */
export function readScreen(img: Picture, looks: readonly Look[], tell?: (what: string) => void): Screen | null {
  const k = img.height / H, finder = createFinder(img, looks, 'card')
  let cards = withNeighbours(finder, finder.all(), k)
  /** Every place of a block: what was found, or, where a card is but nobody was recognized, the most alike one without a name. */
  const block = (of: readonly Found[], first: { x: number; y: number }, rows: number): (Seen | null)[] => { const tone = toneOf(img, of[0]); return grid(of, first, 4, rows, k).map((f, i) => {
    if (f) return seen(img, f, NUMBER)
    const x = first.x + (i % 4) * STEP.x * k, y = first.y + Math.floor(i / 4) * STEP.y * k
    if (!filled(img, x, y, tone)) return null
    const g = finder.near(x, y)
    return g ? seen(img, g, NUMBER) : null
  }) }
  const tray = cards.filter((f) => f.x < (TRAY.x + 3.5 * STEP.x) * k && f.y > (TRAY.y - 20) * k && !red(img, f)), places = findPlaces(img)
  if (places || tray.length >= 3) {
    const own = block(tray, { x: TRAY.x * k, y: TRAY.y * k }, 2), h = img.height, marks = createFinder(img, looks, 'round')
    let enemy: (Seen | null)[] | null = null
    if (places) enemy = places.map((p, i) => {
      const m = i < 4 ? MARKS.front : MARKS.back, own = i < 4 ? p : places[i - 4]!, x = own.x * h + (m.x - 29.5) * k, y = own.y * h + (m.y - 29.5) * k, f = marks.near(x, y, 0.012)
      if (f && isFound(f)) return seen(img, f, UNDER)
      // The title at the top of the screen can stand over a mark while its number is still there
      let n: Num | null = null, at = y
      for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12]) { const m = num(img, x, y + d * k, UNDER); if (clear(m) && m!.low > (n?.low ?? 0)) { n = m; at = y + d * k } }
      if (!n) return null
      const half = marks.below(x, at, 0.006), who = half && half.score >= 0.7 && half.gap >= 0.12 ? half.id : null
      return { id: who, n: n.n, sure: !!who, x: x / h, y: y / h, w: 59 / H, h: 59 / H }
    })
    const mine = num(img, 0, 0, TRAY_POWER, true), theirs = num(img, img.width / 2, 0, ENEMY_POWER, true), placed = num(img, img.width / 2, 0, PLACED_POWER, true), value = (n: Num | null) => (clear(n) ? n!.n : null)
    if (places || own.some(Boolean)) return { kind: 'field', enemy, own, reserve: [], power: { own: value(mine), enemy: value(theirs), placed: value(placed) }, places, slots: null }
  }
  // A mission can have a single enemy, and that one may have been missed
  for (const [right, down] of [[1, 1], [1, 0], [0, 1]] as const) if (!cards.length) cards = withNeighbours(finder, finder.all(right, down), k)
  const foes = cards.filter((f) => red(img, f))
  /** Why nothing came of it, for the log. */
  const lost = () => { tell?.(`${cards.length} cards, ${foes.length} of an enemy`); return null }
  if (foes.length && foes.length > cards.length / 2) {
    // The upper row on the card is row II, the one that stands behind. "Enemy Power" is written above the first column: where its number can be read, the first place is certain
    const x0 = Math.min(...foes.map((f) => f.x)), y0 = Math.min(...foes.map((f) => f.y)), across = Math.round((Math.max(...foes.map((f) => f.x)) - x0) / (STEP.x * k)), one = foes.every((f) => f.y < y0 + STEP.y * k * 0.5), first = { x: x0, y: y0 }
    let best = 0
    for (let r = 0; r <= (one ? 1 : 0); r++) for (let c = 0; c <= 3 - across; c++) { const x = x0 - c * STEP.x * k, y = y0 - r * STEP.y * k, n = num(img, x, y, CARD_POWER, true); if (clear(n) && n!.low > best) { best = n!.low; first.x = x; first.y = y } }
    if (!best) {
      if (foes.length < 2) return lost()
      // Otherwise the frames tell: that of the first column is there even if nobody is, and so is that of the other row
      while (first.x - STEP.x * k > 0 && Math.max(...foes.map((f) => f.x)) - first.x < 2.5 * STEP.x * k && framed(img, first.x - STEP.x * k, first.y)) first.x -= STEP.x * k
      if (one && !framed(img, first.x, first.y + STEP.y * k)) first.y -= STEP.y * k
    }
    const b = block(foes, first, 2)
    const total = num(img, first.x, first.y, CARD_POWER, true)
    return { kind: 'mission', enemy: [...b.slice(4), ...b.slice(0, 4)], own: null, reserve: [], power: { own: null, enemy: clear(total) ? total!.n : null, placed: null }, places: null, slots: null }
  }
  // The army window: the reserve is a second block of columns, further right than the next card would be
  if (cards.length < 2) return lost()
  const xs = [...new Set(cards.map((f) => Math.round(f.x / (STEP.x * k * 0.25))))].sort((a, b) => a - b), left = Math.min(...cards.map((f) => f.x)), right = cards.filter((f) => { const c = (f.x - left) / (STEP.x * k); return Math.abs(c - Math.round(c)) > 0.25 || c > 3.5 })
  if (!right.length || xs.length < 2) return lost()
  const near = Math.min(...right.map((f) => f.x)), army = cards.filter((f) => f.x < near - STEP.x * k * 0.5), top = Math.min(...cards.map((f) => f.y))
  const first = { x: near - WINDOW.reserve * k, y: top }
  const own = block(army, first, 2), reserve = right.sort((a, b) => a.y - b.y || a.x - b.x).map((f) => seen(img, f, NUMBER))
  const slots = Array.from({ length: 8 }, (_, i) => ({ x: first.x / img.height + (i % 4) * STEP.x / H, y: first.y / img.height + Math.floor(i / 4) * STEP.y / H, w: 126 / H, h: 108 / H }))
  return { kind: 'army', enemy: null, own, reserve, power: { own: null, enemy: null, placed: null }, places: null, slots }
}
/** How much of a card shows only the troop, in pixels at a game height of 1440. */
const FACE = 66
/** What a troop looks like on this screen, cut out of the picture: its card without the number, or the round mark it has on the battlefield. */
export interface Face { id: string; round: boolean; picture: Picture }
/** The faces of the troops that were recognised, one of each, without the frame around them and the box with the number below. */
export function facesOf(img: Picture, s: Screen): Face[] {
  const out = new Map<string, Face>(), k = img.height
  for (const c of [...s.own ?? [], ...s.reserve, ...s.enemy ?? []]) {
    if (!c?.id) continue
    const round = c.w < 0.06, id = `${round} ${c.id}`, edge = round ? 0 : 2 * k / H, x = Math.round(c.x * k + edge), y = Math.round(c.y * k + edge), w = Math.round(c.w * k - 2 * edge), h = Math.round((round ? c.h : FACE / H) * k - 2 * edge)
    if (out.has(id) || x < 0 || y < 0 || w < 8 || h < 8 || x + w > img.width || y + h > img.height) continue
    const data = new Uint8ClampedArray(w * h * 4)
    for (let j = 0; j < h; j++) { const from = ((y + j) * img.width + x) * 4; data.set(img.data.subarray(from, from + w * 4), j * w * 4) }
    out.set(id, { id: c.id, round, picture: { width: w, height: h, data } })
  }
  return [...out.values()]
}
/** From the first place of the own army to the first one of the reserve in the army window. */
const WINDOW = { reserve: 614 }
/** Is there the frame of a card here, with or without anyone on it? */
function framed(img: Picture, x: number, y: number): boolean {
  const k = img.height / H, light = (px: number, py: number) => { const o = (Math.round(py) * img.width + Math.round(px)) * 4; return px < 0 || py < 0 || px >= img.width || py >= img.height ? 0 : Math.max(img.data[o]!, img.data[o + 1]!, img.data[o + 2]!) }
  let n = 0
  for (let i = 4; i < 36; i++) { const px = x + 126 * k * i / 40; if (Math.max(light(px, y - 2 * k), light(px, y - k), light(px, y - 3 * k)) > Math.max(light(px, y + 5 * k), 12) * 1.3) n++ }
  return n > 16
}
