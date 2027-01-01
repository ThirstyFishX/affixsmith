import type { Picture } from '../plates.ts'
import { oneBefore, readNumber, type Num, type Other } from './digits.ts'
import { createFinder, isFound, type Finder, type Found, type Look } from './look.ts'
import type { Ends } from './ends.ts'
import { siegeAsked, siegeOf, type Siege } from './siege.ts'

/**
 * Makes sense of a picture of the game for the army helper. Four screens matter:
 *  - the battlefield before the battle: the enemy's round marks, eight outlined places on the ground, the own army in the corner at the bottom left;
 *  - the card of a mission on the map: the enemy army, row II above row I. The map of the endgame draws it smaller, and the own army stands in a strip below;
 *  - the map of the endgame without a mission: only that strip;
 *  - the army window: the own army at the top left, everyone who waits in reserve at the right.
 * All places are in game heights from the top left corner of the game.
 */
export interface Seen { /** null: someone stands there, but it isn't sure who. */ id: string | null; /** 0: the number couldn't be read. */ n: number; sure: boolean; /** What else the number could be. */ or?: Other[]; x: number; y: number; w: number; h: number }
export interface Screen {
  kind: 'field' | 'mission' | 'map' | 'army'
  /** Row I from left to right, then row II. */
  enemy: (Seen | null)[] | null; own: (Seen | null)[] | null
  reserve: Seen[]
  /** The Power the game shows; placed: of the troops that already stand on the battlefield. null: not on this screen, or it couldn't be read. */
  power: { own: number | null; enemy: number | null; placed: number | null; /** The enemy's isn't certain: what it could be, the likeliest first. */ maybe?: Other[] }
  /** Middle of the eight places on the ground, in the order of the rows; null: they weren't found. */
  places: { x: number; y: number }[] | null
  /** The eight places of the own army in the army window. */
  slots: { x: number; y: number; w: number; h: number }[] | null
  /** The card of a mission: the middle of it, where it starts, and its name, cut out of the picture. */
  card?: { x: number; y: number; title: Picture | null }
  /** Own troops that can be seen in the strip below the card of a mission; the card stands over the others. */
  strip?: Seen[]
  /** Which clicks of the player close it. */
  ends?: Ends
  /** This battle needs a siege weapon, which takes one of the places. */
  siege?: Siege
  /** How many own troops stand on the field already. */
  stand?: number
}
const H = 1440
/** From one card to the next, in pixels at a game height of 1440, and where the number is on a card. */
const STEP = { x: 135, y: 117 }, NUMBER = { x: 42, y: 79, w: 44, h: 20, tall: 13.5 }, /** The same for 1.704: where thousands get a dot or a comma, four digits need more room. */ WIDER = { ...NUMBER, x: 38, w: 50 }
/** The number under a round mark. */
const UNDER = { x: 4, y: 65, w: 51, h: 21, tall: 17 }
/** The same for an own troop that stands on the field, from the middle of its place. */
const STANDS = { x: -25.5, y: -55, w: 51, h: 21, tall: 17 }
/** The army in the corner of the battlefield: its first card, and its Power. */
const TRAY = { x: 85, y: 1210 }, TRAY_POWER = { x: 505, y: 1166, w: 106, h: 38, tall: 1 }, ENEMY_POWER = { x: 65, y: 1234, w: 104, h: 34, tall: 1 }, PLACED_POWER = { x: -169, y: 1234, w: 104, h: 34, tall: 1 }
/** "Enemy Power" on the card of a mission, from its first place. */
const CARD_POWER = { x: 356, y: -53, w: 124, h: 34, tall: 20.5 }

/**
 * The places on the ground, as the camera of the battlefield shows them: from the middle of the picture's width. Every place is a slanted rectangle; along is its
 * long side, across the short one. The next column is one step further down to the right.
 */
const GROUND = { front: { x: -602, y: 457 }, back: { x: -749, y: 565.5 }, column: { x: 320.3, y: 240 }, along: { x: 251, y: 194 }, across: { x: -93, y: 70 } }
/** Where the round marks of the enemy are, seen from the place across from them. Tall troops carry theirs a little higher. */
const MARKS = { front: { x: 245.5, y: -276.5 }, back: { x: 391, y: -382 } }
/** How far from there a mark is looked for, in game heights. On uneven ground it can be 25 pixels off at a game height of 1440. */
const AROUND = [0.012, 0.02]
/** Where the part of a mark starts that is still in sight below the title of the screen, from its top. */
const COVERED = [0.52, 0.57, 0.61]
/** The button that starts the battle: in the middle at the bottom. */
const START = { w: 0.23, y: 0.928 }
/** Share of the outline that has to be there. */
const OUTLINE = 0.42

/** How large the troops of a card are drawn: 1 in the army window and the campaign. */
const SMALL = 0.8, STRIP = 0.75, /** Other sizes are only tried when nothing was found. */ OTHERS = [0.9, 0.7, 1.12, 0.62]
/** Pixels of the picture for one pixel of a card at a game height of 1440. */
const unitOf = (f: Found): number => f.w / 126
/** The Power above the strip, from its first card. */
const STRIP_POWER = { x: 426, y: -46, w: 110, h: 36, tall: 0.9 }

const num = (img: Picture, x: number, y: number, a: { x: number; y: number; w: number; h: number; tall: number }, loose = false, k = img.height / H, once = loose): Num | null => readNumber(img, x + a.x * k, y + a.y * k, a.w * k, a.h * k, a.tall * k, loose, once)
const clear = (n: Num | null): boolean => !!n && n.low >= 0.42 && n.gap >= 0.05
/** How high the digits of a Power are on the battlefield. The game fits it into its place: up to four digits are large, more of them are smaller. */
const SIZES = [18.5, 15.5, 13]
/** The Power that stands here, tall: compared with the battlefield. Nothing if it isn't certain, or if two sizes say something else. */
function powerIn(img: Picture, x: number, y: number, a: typeof STRIP_POWER, k: number): number | null {
  const read = (size: number) => { const n = num(img, x, y, { ...a, tall: a.tall * size }, true, k, false); return clear(n) ? n!.n : null }, large = read(SIZES[0]!), small = read(SIZES[1]!)
  return large !== null && small !== null && large !== small ? null : large ?? small ?? read(SIZES[2]!)
}
/** The number on a card. Four digits are read again with more room. If there is a 1 in front of three digits, they are four: both ways to look at it have to agree on that, or the number isn't certain. */
function numberOn(img: Picture, f: Found): Num | null {
  const k = unitOf(f), n = num(img, f.x, f.y, NUMBER, false, k)
  if (!n || n.long < 3) return n
  const one = n.long === 3 && oneBefore(img, f.x + WIDER.x * k, f.y + WIDER.y * k, WIDER.w * k, WIDER.h * k, WIDER.tall * k, n.from)
  if (n.long === 3 && !one) return n
  const wide = num(img, f.x, f.y, WIDER, false, k), whole = wide?.long === 4 ? wide : null
  if (clear(whole) && (one ? whole!.n === 1000 + n.n : !clear(n) || whole!.n === n.n)) return whole
  const best = whole ?? n, others = new Map<number, number>(), add = (n: number, cost: number) => { if (n !== best.n) others.set(n, Math.min(cost, others.get(n) ?? Infinity)) }
  for (const o of best.others) add(o.n, o.cost)
  if (one) add(1000 + n.n, 0.02)
  if (whole) { add(n.n, 0.02); for (const o of n.others) add(o.n, o.cost + 0.02) }
  return { ...best, gap: 0, others: [...others].map(([n, cost]) => ({ n, cost })).sort((a, b) => a.cost - b.cost).slice(0, 16) }
}
function seen(img: Picture, f: Found, at: typeof NUMBER): Seen {
  const n = at === NUMBER ? numberOn(img, f) : num(img, f.x, f.y, at), known = isFound(f), h = img.height
  return { id: known ? f.id : null, n: n?.n ?? 0, sure: known && clear(n), ...(n?.others.length ? { or: n.others } : {}), x: f.x / h, y: f.y / h, w: f.w / h, h: f.h / h * (at === NUMBER ? 1.5 : 1) }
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

/**
 * The same eight places from the round marks of the enemy, for when the thin outlines can't be made out on this ground or screen. All marks stand in one fixed
 * pattern, so the drawing is laid where most of them fit; a few that fit say it, a single one could be anything.
 */
export function placesByMarks(img: Picture, marks: readonly Found[]): { x: number; y: number }[] | null {
  const k = img.height / H, near = 26 * k, at = Array.from({ length: 8 }, (_, i) => { const g = i < 4 ? GROUND.front : GROUND.back, c = i % 4, m = i < 4 ? MARKS.front : MARKS.back, f = GROUND.front; return { x: img.width / 2 + (g.x + c * GROUND.column.x) * k, y: (g.y + c * GROUND.column.y) * k, mx: img.width / 2 + (f.x + c * GROUND.column.x + m.x) * k, my: (f.y + c * GROUND.column.y + m.y) * k } })
  let best: { n: number; x: number; y: number } | null = null
  for (const f of marks) for (const a of at) {
    const dx = f.x + f.w / 2 - a.mx, dy = f.y + f.h / 2 - a.my
    if (Math.abs(dx) > 120 * k || Math.abs(dy) > 120 * k) continue
    const fits = at.flatMap((p) => { const m = marks.find((g) => Math.abs(g.x + g.w / 2 - p.mx - dx) < near && Math.abs(g.y + g.h / 2 - p.my - dy) < near); return m ? [{ x: m.x + m.w / 2 - p.mx, y: m.y + m.h / 2 - p.my }] : [] })
    if (fits.length > (best?.n ?? 2)) { const mid = (v: number[]) => v.sort((p, q) => p - q)[v.length >> 1]!; best = { n: fits.length, x: mid(fits.map((p) => p.x)), y: mid(fits.map((p) => p.y)) } }
  }
  return best && at.map((a) => ({ x: (a.x + best.x) / img.height, y: (a.y + best.y) / img.height }))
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
  const k = unitOf(f), all: number[] = []
  for (let y = Math.round(f.y + NUMBER.y * k); y < f.y + (NUMBER.y + NUMBER.h) * k; y++) for (let x = Math.round(f.x + NUMBER.x * k); x < f.x + (NUMBER.x + NUMBER.w) * k; x++) { const o = (y * img.width + x) * 4; if (o >= 0 && o + 2 < img.data.length) all.push(Math.max(img.data[o]!, img.data[o + 1]!, img.data[o + 2]!)) }
  all.sort((a, b) => a - b)
  return { black: all[Math.floor(all.length * 0.1)] ?? 8, white: all.at(-1) ?? 238 }
}
/** Is something drawn on this card, or is it an empty place (nearly black, with a faint sword or bow)? */
function filled(img: Picture, x: number, y: number, { black, white }: { black: number; white: number }, k: number): boolean {
  const x0 = Math.max(0, Math.round(x + 10 * k)), y0 = Math.max(0, Math.round(y + 8 * k)), x1 = Math.min(img.width, Math.round(x + 116 * k)), y1 = Math.min(img.height, Math.round(y + 70 * k))
  let s = 0, n = 0
  for (let j = y0; j < y1; j += 2) for (let i = x0; i < x1; i += 2) { const o = (j * img.width + i) * 4; s += Math.max(img.data[o]!, img.data[o + 1]!, img.data[o + 2]!); n++ }
  return n > 0 && s / n > black + 0.235 * (white - black)
}

/** All troops of one size in the picture. */
interface Cards { finder: Finder; all: Found[]; /** Pixels of the picture for one pixel of a card at a game height of 1440. */ k: number }
/** scale: about how large they are drawn. The distance between two cards in a row tells it exactly; if it is another one than thought, they are read again with that. */
function cardsOf(img: Picture, looks: readonly Look[], scale: number, more: readonly (readonly [0 | 1, 0 | 1])[] = []): Cards {
  const finder = createFinder(img, looks, 'card', scale), k = img.height / H * scale
  let found = finder.all()
  for (const [right, down] of more) if (!found.length) found = finder.all(right, down)
  const all = withNeighbours(finder, found, k)
  if (scale === 1) return { finder, all, k }
  const wide = all.flatMap((a, i) => all.slice(i + 1).flatMap((b) => { const n = Math.round(Math.abs(a.x - b.x) / (STEP.x * k)); return n > 0 && n < 4 && Math.abs(a.y - b.y) < 6 * k ? [Math.abs(a.x - b.x) / (n * STEP.x)] : [] })).sort((a, b) => a - b), real = wide[wide.length >> 1]
  if (!real || Math.abs(real / k - 1) < 0.012 || Math.abs(real / k - 1) > 0.12) return { finder, all, k }
  const better = createFinder(img, looks, 'card', scale * real / k)
  return { finder: better, k: real, all: all.flatMap((f) => { const g = better.near(f.x, f.y, 0.008); return g && isFound(g) ? [g] : [] }) }
}
/** Every place of a block of cards: what was found, or, where a card is but nobody was recognized, the most alike one without a name. */
function blockOf(img: Picture, { finder, k }: Cards, of: readonly Found[], first: { x: number; y: number }, rows: number): (Seen | null)[] {
  const tone = toneOf(img, of[0])
  return grid(of, first, 4, rows, k).map((f, i) => {
    if (f) return seen(img, f, NUMBER)
    const x = first.x + (i % 4) * STEP.x * k, y = first.y + Math.floor(i / 4) * STEP.y * k
    if (!filled(img, x, y, tone, k)) return null
    const g = finder.near(x, y)
    return g ? seen(img, g, NUMBER) : null
  })
}
const NOTHING = { enemy: null, own: null, reserve: [], power: { own: null, enemy: null, placed: null }, places: null, slots: null }

/** The card of a mission: cards with a red frame in two rows. */
function missionOf(img: Picture, looks: readonly Look[], c: Cards): Screen | null {
  const { k } = c, foes = c.all.filter((f) => red(img, f))
  if (!foes.length) return null
  const x0 = Math.min(...foes.map((f) => f.x)), y0 = Math.min(...foes.map((f) => f.y)), right = Math.max(...foes.map((f) => f.x)), low = Math.max(...foes.map((f) => f.y))
  // The own army can stand in a strip below, but nobody else stands next to an enemy
  if (c.all.filter((f) => !foes.includes(f) && f.y < low + STEP.y * k * 1.5).length >= foes.length) return null
  // The upper row on the card is row II, the one that stands behind. "Enemy Power" is written above the first column: where its number can be read, the first place is certain
  const across = Math.round((right - x0) / (STEP.x * k)), one = foes.every((f) => f.y < y0 + STEP.y * k * 0.5), first = { x: x0, y: y0 }
  let best = 0
  for (let r = 0; r <= (one ? 1 : 0); r++) for (let n = 0; n <= 3 - across; n++) { const x = x0 - n * STEP.x * k, y = y0 - r * STEP.y * k, p = num(img, x, y, CARD_POWER, true, k); if (clear(p) && p!.low > best) { best = p!.low; first.x = x; first.y = y } }
  if (!best) {
    if (foes.length < 2) return null
    // Otherwise the frames tell: that of the first column is there even if nobody is, and so is that of the other row
    while (first.x - STEP.x * k > 0 && right - first.x < 2.5 * STEP.x * k && framed(img, first.x - STEP.x * k, first.y, k)) first.x -= STEP.x * k
    if (one && !framed(img, first.x, first.y + STEP.y * k, k)) first.y -= STEP.y * k
  }
  const b = blockOf(img, c, foes, first, 2), total = num(img, first.x, first.y, CARD_POWER, true, k), h = img.height, name = titleOf(img, first, k)
  return { ...NOTHING, kind: 'mission', enemy: [...b.slice(4), ...b.slice(0, 4)], power: { own: null, enemy: clear(total) ? total!.n : null, placed: null, ...(total && !clear(total) ? { maybe: [{ n: total.n, cost: 0 }, ...total.others] } : {}) }, card: { x: (first.x + MIDDLE * k) / h, y: (name ? name.y - 28 * k : first.y - 330 * k) / h, title: name?.picture ?? null }, strip: stripOf(img, looks, c, low + STEP.y * k), ends: cardEnds(img, first, name?.y ?? null, k), ...(siegeAsked(img, first.x + MIDDLE * k, first.y, k) ? { siege: { at: null } } : {}) }
}
/** The button of a mission's card, from its first place: it stands lower when a siege weapon is asked for, and is taken to be there if its text can't be seen: higher up are the places for the siege weapons. And the cross at the top right, from the name. */
const ATTACK = { y: [722, 805], w: 230, h: 62 }, CROSS = { x: 645, y: 71, half: 36 }
/** How far the card of a mission reaches to both sides of its middle, and above its name. */
const CARD = { half: 375, above: 34 }
/** A mission is over with the cross, with its button, and with a click beside the card. */
function cardEnds(img: Picture, first: { x: number; y: number }, name: number | null, k: number): Ends {
  const h = img.height, cx = first.x + MIDDLE * k, box = (x: number, y: number, w: number, tall: number) => ({ x: x / h, y: y / h, w: w / h, h: tall / h })
  const lit = (y: number) => { let n = 0; for (let x = Math.round(cx - 60 * k); x < cx + 60 * k; x++) { const o = (Math.round(y) * img.width + x) * 4, a = Math.max(img.data[o] ?? 0, img.data[o + 1] ?? 0, img.data[o + 2] ?? 0); if (a > 125 && a - Math.min(img.data[o]!, img.data[o + 1]!, img.data[o + 2]!) < 50) n++ } return n > 10 * k && n < 70 * k }
  const at = ATTACK.y.find((y) => { let n = 0; for (let e = -6; e <= 6; e++) if (lit(first.y + (y + e) * k)) n++; return n >= 9 }) ?? ATTACK.y[1]!, top = name ?? first.y - 330 * k
  return {
    at: [...(name === null ? [] : [box(first.x + (CROSS.x - CROSS.half) * k, name + (CROSS.y - CROSS.half) * k, 2 * CROSS.half * k, 2 * CROSS.half * k)]), box(cx - ATTACK.w / 2 * k, first.y + (at - ATTACK.h / 2) * k, ATTACK.w * k, ATTACK.h * k)],
    within: box(cx - CARD.half * k, top - CARD.above * k, 2 * CARD.half * k, h),
  }
}
/** The own troops in the strip at the bottom of the endgame map. below: only what stands lower than this. */
function stripOf(img: Picture, looks: readonly Look[], c: Cards, below: number): Seen[] {
  if (c.k > img.height / H * 0.95) return []
  const near = c.all.filter((f) => f.y > Math.max(below, img.height * 0.6) && !red(img, f))
  if (!near.length) return []
  const finder = createFinder(img, looks, 'card', STRIP)
  return near.flatMap((f) => { const g = finder.near(f.x, f.y, 0.01); return g && isFound(g) ? [seen(img, g, NUMBER)] : [] })
}
/** The middle of the card of a mission, from its first place. */
const MIDDLE = 284
/** The name of a mission is written at the top of its card in the color of old gold, larger than everything else above the troops. */
function titleOf(img: Picture, first: { x: number; y: number }, k: number): { picture: Picture; y: number } | null {
  const cx = first.x + MIDDLE * k, x0 = Math.max(0, Math.round(cx - 290 * k)), x1 = Math.min(img.width, Math.round(cx + 290 * k)), top = Math.max(0, Math.round(first.y - 400 * k)), end = Math.round(first.y - 90 * k), W = img.width, d = img.data
  if (x1 - x0 < 100 * k || end - top < 40 * k) return null
  const gold = (x: number, y: number) => { const o = (y * W + x) * 4, r = d[o]!, g = d[o + 1]!, b = d[o + 2]!; return r > 130 && r >= g && r - g < 42 && g - b > 22 && r - b < 120 }
  const rows = Array.from({ length: end - top }, (_, j) => { let n = 0; for (let x = x0; x < x1; x++) if (gold(x, top + j)) n++; return n })
  let best: { a: number; b: number; l: number; r: number; n: number } | null = null
  for (let j = 0, from = -1; j <= rows.length; j++) {
    const on = j < rows.length && rows[j]! >= 5
    if (on && from < 0) from = j
    if (on || from < 0) continue
    const a = from, b = j, tall = b - a; from = -1
    if (tall < 13 * k || tall > 40 * k) continue
    let l = x1, r = x0, n = 0, dark = 0, all = 0
    for (let y = top + a; y < top + b; y++) for (let x = x0; x < x1; x++) { const o = (y * W + x) * 4; all++; if (Math.max(d[o]!, d[o + 1]!, d[o + 2]!) < 75) dark++; if (gold(x, y)) { n++; if (x < l) l = x; if (x > r) r = x } }
    // Letters: spread around the middle of the card, on a dark ground
    if (r - l < 70 * k || Math.abs((l + r) / 2 - cx) > 22 * k || dark < all * 0.6 || (best && best.n >= n)) continue
    best = { a: top + a, b: top + b, l, r, n }
  }
  if (!best) return null
  const pad = Math.round(4 * k), X = Math.max(0, best.l - 2 * pad), Y = Math.max(0, best.a - pad), w = Math.min(W, best.r + 2 * pad) - X, h = Math.min(img.height, best.b + pad) - Y
  return { picture: part(img, X, Y, w, h), y: best.a }
}
function part(img: Picture, x: number, y: number, w: number, h: number): Picture {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let j = 0; j < h; j++) { const from = ((y + j) * img.width + x) * 4; data.set(img.data.subarray(from, from + w * 4), j * w * 4) }
  return { width: w, height: h, data }
}
/** The map of the endgame: the own army in the strip at the bottom, and nobody else. */
function mapOf(img: Picture, looks: readonly Look[]): Screen | null {
  const c = cardsOf(img, looks, STRIP), { k } = c, mine = c.all.filter((f) => f.y > img.height * 0.6 && !red(img, f))
  if (mine.length < 2 || mine.length < c.all.length) return null
  const first = { x: Math.min(...mine.map((f) => f.x)), y: Math.min(...mine.map((f) => f.y)) }, in2 = grid(mine, first, 4, 2, k).filter(Boolean).length
  if (in2 < mine.length) return null
  return { ...NOTHING, kind: 'map', own: blockOf(img, c, mine, first, 2), power: { own: powerIn(img, first.x, first.y, STRIP_POWER, k), enemy: null, placed: null } }
}
/** The army window: the own army at the top left; the reserve is a second block of columns, further right than the next card would be. */
function windowOf(img: Picture, c: Cards): Screen | null {
  const { k, all: cards } = c
  if (cards.length < 2) return null
  const left = Math.min(...cards.map((f) => f.x)), top = Math.min(...cards.map((f) => f.y)), right = cards.filter((f) => { const n = (f.x - left) / (STEP.x * k); return Math.abs(n - Math.round(n)) > 0.25 || n > 3.5 })
  // With an empty reserve only the place on the screen tells it from other cards
  const near = right.length ? Math.min(...right.map((f) => f.x)) : null, x = near === null ? WINDOW.army * k : near - WINDOW.reserve * k
  if (near === null && (cards.length < 3 || cards.some((f) => { const n = (f.x - x) / (STEP.x * k); return Math.abs(n - Math.round(n)) > 0.12 || n < -0.2 }))) return null
  const first = { x, y: top }, army = cards.filter((f) => near === null || f.x < near - STEP.x * k * 0.5)
  const own = blockOf(img, c, army, first, 2), reserve = right.sort((a, b) => a.y - b.y || a.x - b.x).map((f) => seen(img, f, NUMBER))
  const slots = Array.from({ length: 8 }, (_, i) => ({ x: first.x / img.height + (i % 4) * STEP.x / H, y: first.y / img.height + Math.floor(i / 4) * STEP.y / H, w: 126 / H, h: 108 / H }))
  const at = (x: number, y: number, w: number, tall: number) => ({ x: (first.x + x * k) / img.height, y: (first.y + y * k) / img.height, w: w * k / img.height, h: tall * k / img.height })
  return { ...NOTHING, kind: 'army', own, reserve, slots, ends: { at: [at(WINDOW.cross.x - WINDOW.cross.half, WINDOW.cross.y - WINDOW.cross.half, 2 * WINDOW.cross.half, 2 * WINDOW.cross.half)], within: { x: 0, y: 0, w: at(WINDOW.end, 0, 0, 0).x, h: 1 } } }
}

/** tell: hears what was found if it is none of them. */
export function readScreen(img: Picture, looks: readonly Look[], tell?: (what: string) => void): Screen | null {
  const k = img.height / H
  let c = cardsOf(img, looks, 1)
  const tray = c.all.filter((f) => f.x < (TRAY.x + 3.5 * STEP.x) * k && f.y > (TRAY.y - 20) * k && !red(img, f)), lines = findPlaces(img)
  if (lines || tray.length >= 3) {
    const own = blockOf(img, c, tray, { x: TRAY.x * k, y: TRAY.y * k }, 2), h = img.height, marks = createFinder(img, looks, 'round'), places = lines ?? placesByMarks(img, marks.all())
    let enemy: (Seen | null)[] | null = null
    if (places) enemy = places.map((p, i) => {
      const m = i < 4 ? MARKS.front : MARKS.back, own = i < 4 ? p : places[i - 4]!, x = own.x * h + (m.x - 29.5) * k, y = own.y * h + (m.y - 29.5) * k
      for (const slack of AROUND) { const f = marks.near(x, y, slack); if (f && isFound(f)) return seen(img, f, UNDER) }
      // The title at the top of the screen can stand over a mark while its number is still there. How much of the mark it hides isn't always the same
      const half = COVERED.map((from) => marks.below(x, y, 0.012, from)).reduce((a, b) => ((b?.score ?? 0) > (a?.score ?? 0) ? b : a), null), who = half && half.score >= 0.7 && half.gap >= 0.12 ? half : null
      if (who) { const n = num(img, who.x, who.y, UNDER); if (clear(n)) return { id: who.id, n: n!.n, sure: true, x: who.x / h, y: who.y / h, w: 59 / H, h: 59 / H } }
      let n: Num | null = null, at = y
      for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12]) { const m = num(img, x, y + d * k, UNDER, false, k, true); if (clear(m) && m!.low > (n?.low ?? 0)) { n = m; at = y + d * k } }
      if (!n) return null
      n = num(img, x, at, UNDER) ?? n
      return { id: who?.id ?? null, n: n.n, sure: !!who && clear(n), x: x / h, y: y / h, w: 59 / H, h: 59 / H }
    })
    const power = (x: number, a: typeof TRAY_POWER) => powerIn(img, x, 0, a, img.height / H)
    const stands = (places ?? []).map((p) => [0, 3, -3, 6, -6, 9, -9].some((d) => clear(num(img, p.x * h, p.y * h + d * k, STANDS, false, k, true)))), siege = siegeOf(img, places, stands)
    if (places || own.some(Boolean)) return { ...NOTHING, ...(siege ? { siege } : {}), stand: stands.filter(Boolean).length, kind: 'field', enemy, own, power: { own: power(0, TRAY_POWER), enemy: power(img.width / 2, ENEMY_POWER), placed: power(img.width / 2, PLACED_POWER) }, places, ends: { at: [{ x: img.width / img.height / 2 - START.w / 2, y: START.y, w: START.w, h: 1 - START.y }], within: null } }
  }
  // The campaign and the army window draw the troops as large as here, the map of the endgame draws them smaller
  let s = missionOf(img, looks, c) ?? windowOf(img, c)
  if (s) return s
  const counts = [`${c.all.length} cards`], small = cardsOf(img, looks, SMALL)
  s = missionOf(img, looks, small) ?? mapOf(img, looks)
  if (s) return s
  counts.push(`${small.all.length} small`)
  // A mission can have a single enemy, and that one may have been missed
  for (const scale of [1, SMALL]) { c = cardsOf(img, looks, scale, [[1, 1], [1, 0], [0, 1]]); s = missionOf(img, looks, c); if (s) return s }
  for (const scale of OTHERS) { c = cardsOf(img, looks, scale); s = missionOf(img, looks, c); if (s) return s; counts.push(`${c.all.length} at ${scale}`) }
  tell?.(counts.join(', '))
  return null
}
/** How much of a card shows only the troop, in pixels at a game height of 1440. */
const FACE = 66
/** What a troop looks like on this screen, cut out of the picture: its card without the number, or the round mark it has on the battlefield. */
export interface Face { id: string; round: boolean; picture: Picture }
/** The faces of the troops that were recognised, one of each, without the frame around them and the box with the number below. */
export function facesOf(img: Picture, s: Screen): Face[] {
  const out = new Map<string, Face>(), k = img.height
  for (const c of [...s.own ?? [], ...s.reserve, ...s.enemy ?? [], ...s.strip ?? []]) {
    if (!c?.id) continue
    const round = c.h > c.w * 0.95, id = `${round} ${c.id}`, u = c.w * k / 126, edge = round ? 0 : 2 * u, x = Math.round(c.x * k + edge), y = Math.round(c.y * k + edge), w = Math.round(c.w * k - 2 * edge), h = Math.round((round ? c.h * k : FACE * u) - 2 * edge)
    if (out.has(id) || x < 0 || y < 0 || w < 8 || h < 8 || x + w > img.width || y + h > img.height) continue
    out.set(id, { id: c.id, round, picture: part(img, x, y, w, h) })
  }
  return [...out.values()]
}
/** From the first place of the own army to the first one of the reserve in the army window, and where that window stands on the screen. */
const WINDOW = { reserve: 614, army: 370, /** Its cross and its right edge, from the first place. */ cross: { x: 1208, y: -62, half: 40 }, end: 1240 }
/** Is there the frame of a card here, with or without anyone on it? */
function framed(img: Picture, x: number, y: number, k: number): boolean {
  const light = (px: number, py: number) => { const o = (Math.round(py) * img.width + Math.round(px)) * 4; return px < 0 || py < 0 || px >= img.width || py >= img.height ? 0 : Math.max(img.data[o]!, img.data[o + 1]!, img.data[o + 2]!) }
  let n = 0
  for (let i = 4; i < 36; i++) { const px = x + 126 * k * i / 40; if (Math.max(light(px, y - 2 * k), light(px, y - k), light(px, y - 3 * k)) > Math.max(light(px, y + 5 * k), 12) * 1.3) n++ }
  return n > 16
}
