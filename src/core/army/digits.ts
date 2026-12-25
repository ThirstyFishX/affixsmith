import type { Picture } from '../plates.ts'
import { DIGITS } from '../stash/digit-shapes.ts'

/**
 * Reads the numbers of the army screens: light digits on a plain dark or red ground. Easier than the amounts on a stash tab, where the item shows
 * through: each digit is cut out, brought to one size and compared with the shapes of the game's digits.
 */
const W = 9, H = 13
interface Shape { digit: number; /** Its size where digits are 13.5 pixels high: 3, 4, 5, 7 and 9 reach further down and 6 and 8 further up than 0, 1 and 2. */ w: number; h: number; v: Float32Array }
/** The digit as it is kept: its strokes and the box around them. */
interface Drawn { digit: number; g: Float32Array; w: number; x0: number; x1: number; y0: number; y1: number }
/** A part of a grey picture brought to W x H, its average taken off and its length made 1. */
function norm(g: Float32Array, w: number, x0: number, y0: number, x1: number, y1: number): Float32Array {
  const v = new Float32Array(W * H), kx = (x1 - x0) / W, ky = (y1 - y0) / H
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const xa = x0 + i * kx, xb = xa + kx, ya = y0 + j * ky, yb = ya + ky
    let s = 0, n = 0
    for (let y = Math.floor(ya); y < yb; y++) for (let x = Math.floor(xa); x < xb; x++) { const p = (Math.min(x + 1, xb) - Math.max(x, xa)) * (Math.min(y + 1, yb) - Math.max(y, ya)); if (p > 0) { s += p * (x < 0 || x >= w ? 0 : g[y * w + x] ?? 0); n += p } }
    v[j * W + i] = n ? s / n : 0
  }
  const mean = v.reduce((a, b) => a + b, 0) / v.length, len = Math.hypot(...v.map((x) => x - mean)) || 1
  return v.map((x) => (x - mean) / len)
}
/** Where there is ink: the smallest box around it. */
function around(g: Float32Array, w: number, x0: number, x1: number, h: number, least: number): { y0: number; y1: number } | null {
  let y0 = -1, y1 = -1
  for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) if (g[y * w + x]! > least) { if (y0 < 0) y0 = y; y1 = y + 1; break }
  return y0 < 0 ? null : { y0, y1 }
}
const INK = 0.42, /** From here on it is a digit. */ CLEAR = 0.45
let drawn: Drawn[] | undefined
const all = (): Drawn[] => (drawn ??= DIGITS.templates.map((t) => {
  const g = Float32Array.from(t.ink); let x0 = t.w, x1 = 0
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (g[y * t.w + x]! > INK) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1) }
  return { digit: t.digit, g, w: t.w, x0, x1, ...around(g, t.w, x0, x1, t.h, INK)! }
}))
/** FLAG: how much wider a 1 is where digits are large enough to show its small stroke to the left. How wide each digit is, between two of them, and how far off it may be, all in the pixels of the shapes. STRICT: what every further pixel costs. */
const FLAG = 2, BESIDE = 1.4, LOOSE = 1.2, STRICT = 0.1
let widths: number[] | undefined
const WIDE = (): number[] => (widths ??= Array.from({ length: 10 }, (_, d) => { const of = all().filter((t) => t.digit === d); return of.reduce((a, t) => a + t.x1 - t.x0, 0) / of.length }))
/** Where a digit can lie between the pixels: a part of a pixel to the right and down. */
const BETWEEN = [-0.3, 0, 0.3]
const cache = new Map<string, Shape[]>()
/** The digits to compare with something that is w x h pixels large. close: also drawn a little aside. */
function shapes(w: number, h: number, close: boolean): Shape[] {
  const key = close ? `${w} ${h}` : '', old = cache.get(key)
  if (old) return old
  const at = close ? BETWEEN.flatMap((x) => BETWEEN.map((y) => [x, y] as const)) : [[0, 0] as const]
  const made = all().flatMap((t) => at.map(([dx, dy]): Shape => { const tw = t.x1 - t.x0, th = t.y1 - t.y0, kx = tw / w * dx, ky = th / h * dy; return { digit: t.digit, w: tw, h: th, v: norm(t.g, t.w, t.x0 + kx, t.y0 + ky, t.x1 + kx, t.y1 + ky) } }))
  cache.set(key, made)
  return made
}

/** Another number it could be, and how much less alike that one is. */
export interface Other { n: number; cost: number }
export interface Num { n: number; /** How many digits, and the column of the picture where they start. */ long: number; from: number; /** Likeness of the least clear digit, and how far ahead of the next digit it is. */ low: number; gap: number; /** What else it could be, the likeliest first. */ others: Other[] }
/** A digit this much less alike isn't what is written there; and how many other numbers are kept. */
const RIVAL = 0.3, OTHERS = 12
/** A part of the picture as ink: 0 is the ground, 1 the lightest point. null: nothing light on something dark. */
interface Ink { g: Float32Array; gw: number; gh: number }
function inkOf(img: Picture, x: number, y: number, w: number, h: number): Ink | null {
  const X = Math.max(0, Math.round(x)), Y = Math.max(0, Math.round(y)), R = Math.min(img.width, Math.round(x + w)), B = Math.min(img.height, Math.round(y + h)), gw = R - X, gh = B - Y
  if (gw < 4 || gh < 6) return null
  const g = new Float32Array(gw * gh)
  let white = 0, sum = 0
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = ((Y + j) * img.width + X + i) * 4; g[j * gw + i] = Math.min(img.data[o]!, img.data[o + 1]!, img.data[o + 2]!) }
  unframe(g, gw, gh)
  for (const v of g) { sum += v; if (v > white) white = v }
  const ground = [...g].sort((a, b) => a - b)[Math.floor(g.length * 0.4)]!
  if (white - ground < 45 || sum / g.length > ground + (white - ground) * 0.6) return null
  for (let i = 0; i < g.length; i++) g[i] = Math.max(0, (g[i]! - ground) / (white - ground))
  return { g, gw, gh }
}
/** The box of a number has a thin light frame, and the place looked at can be a pixel or two off: a line along a whole edge isn't a digit. */
function unframe(g: Float32Array, w: number, h: number): void {
  const dark = Math.min(...g), light = (at: number) => g[at]! > dark + 40, row = (y: number) => Array.from({ length: w }, (_, x) => y * w + x), column = (x: number) => Array.from({ length: h }, (_, y) => y * w + x)
  for (const [line, all] of [[row, h], [column, w]] as const) for (const at of [0, 1, 2, all - 3, all - 2, all - 1]) { const of = line(at); if (of.filter(light).length > of.length * 0.92) for (const k of of) g[k] = dark }
}
/** Is there a stroke as high as a 1 in two or three columns from here? The frame around the number is higher. It can be pale: a thin 1 on a small picture is no more than this. */
function strokeAt({ g, gw, gh }: Ink, tall: number, from: number): boolean {
  let run = 0, most = 0
  for (let y = 0; y < gh; y++) { let v = 0; for (let x = Math.max(0, from); x < Math.min(gw, from + Math.max(2, Math.round(tall * 0.15))); x++) v = Math.max(v, g[y * gw + x]!); run = v > PALE ? run + 1 : 0; most = Math.max(most, run) }
  return most >= tall * 0.7 && most <= tall * 1.15
}
const PALE = 0.2
/** Does a pale 1 stand in front of this number, which starts at this column of the picture? Both ways to read leave it out. */
export function oneBefore(img: Picture, x: number, y: number, w: number, h: number, tall: number, first: number): boolean {
  const ink = inkOf(img, x, y, w, h), to = first - Math.max(0, Math.round(x)), wide = Math.max(2, Math.round(tall * 0.15))
  if (!ink) return false
  // Between the 1 and the next digit is the dot, so there are columns without a stroke
  for (let from = Math.max(0, Math.floor(to - tall * 0.9)), gap = Math.round(to - tall * 0.2); from + wide <= gap; from++) if (strokeAt(ink, tall, from) && !strokeAt(ink, tall, gap)) return true
  return false
}
/** The first way to read: every digit is cut out and compared with the shapes on its own. */
function cutOut({ g, gw, gh }: Ink, tall: number, loose: boolean): Num | null {
  // Columns with ink, cut where there is none
  const pieces: [number, number][] = []
  for (let i = 0, from = -1; i <= gw; i++) {
    let ink = false
    if (i < gw) for (let j = 0; j < gh && !ink; j++) ink = g[j * gw + i]! > INK
    if (ink && from < 0) from = i
    if (!ink && from >= 0) { pieces.push([from, i]); from = -1 }
  }
  /** How far a size is from the one it should have. A pixel more or less is nothing, but half of a 0 isn't a 3. */
  const unit = tall / 13.5, off = (is: number, be: number): number => Math.max(0, Math.abs(is - be) - 1 - be * 0.15) / be
  interface Digit { a: number; b: number; d: number; s: number; gap: number; or: { d: number; cost: number }[] }
  const digits: Digit[] = []
  const read = (a: number, b: number, close = false): Digit | null => {
    const box = around(g, gw, a, b, gh, INK)
    if (!box || box.y1 - box.y0 < tall * 0.7 || box.y1 - box.y0 > tall * 1.35) return null
    const v = norm(g, gw, a, box.y0, b, box.y1), best = new Map<number, number>()
    for (const t of shapes(b - a, box.y1 - box.y0, close)) { let s = 0; for (let i = 0; i < v.length; i++) s += v[i]! * t.v[i]!; const wide = t.digit === 1 && unit > 1 ? Math.max(t.w, Math.min(t.w + FLAG, (b - a) / unit)) : t.w; s -= Math.min(0.4, Math.abs(Math.log((b - a) / (box.y1 - box.y0) / (wide / t.h))) * 0.35) + Math.min(0.5, off(b - a, wide * unit) + off(box.y1 - box.y0, t.h * unit)); if (s > (best.get(t.digit) ?? -1)) best.set(t.digit, s) }
    const [one, ...rest] = [...best].sort((p, q) => q[1] - p[1])
    return { a, b, d: one![0], s: one![1], gap: one![1] - rest[0]![1], or: rest.map(([d, s]) => ({ d, cost: one![1] - s })).filter((x) => x.cost < RIVAL).slice(0, 3) }
  }
  const least = Math.max(2, Math.round(tall * 0.25)), most = Math.ceil(tall * 1.1)
  /** How far these digits are from filling this many pixels, in the pixels of the shapes: a 6 is much narrower than a 1 and a 5 next to each other. */
  const misfit = (of: readonly Digit[], wide: number): number => Math.max(0, Math.abs(of.reduce((a, x) => a + WIDE()[x.d]!, 0) + (of.length - 1) * BESIDE - wide / unit) - LOOSE - 0.5 / unit)
  // On the map of the endgame the digits are so small that several in a row touch: every way to cut a piece is tried, for every number of digits, and the one whose worst digit is the best counts
  type Way = { low: number; of: Digit[] } | null
  /** The best way, and the best one with another number of digits: that is what else it could be. */
  const cutUp = (a: number, b: number): { of: Digit[]; or: Digit[]; ahead: number } => {
    const known = new Map<number, Digit | null>(), one = (c: number, e: number) => { const key = c * 1000 + e; let x = known.get(key); if (x === undefined) known.set(key, x = read(a + c, a + e)); return x }
    let ways: Way[] = [{ low: 1, of: [] }], best: Way = null, next2: Way = null
    for (let n = 1; n <= 7 && n * least <= b - a; n++) {
      const next: Way[] = Array(b - a + 1).fill(null)
      for (let e = n * least; e <= b - a; e++) for (let c = Math.max(0, e - most); c <= e - least; c++) {
        const before = ways[c], x = before && one(c, e)
        if (x && Math.min(before.low, x.s) > (next[e]?.low ?? -Infinity)) next[e] = { low: Math.min(before.low, x.s), of: [...before.of, x] }
      }
      ways = next
      const all = ways[b - a], low = all && all.low - (n - 1) * 0.06 - misfit(all.of, b - a) * STRICT
      if (!all) continue
      const way = { low: low!, of: all.of }
      if (!best || way.low > best.low) { next2 = best; best = way } else if (!next2 || way.low > next2.low) next2 = way
    }
    return { of: (best?.of ?? []).map((x) => read(x.a, x.b, true) ?? x), or: next2?.of ?? [], ahead: best && next2 ? best.low - next2.low : 1 }
  }
  /** What else a piece could be with more or fewer digits. */
  const cuts: { from: number; was: number; of: Digit[]; cost: number }[] = []
  for (const [a, b] of pieces) { const x = cutUp(a, b); if (x.or.length && x.ahead < RIVAL) cuts.push({ from: digits.length, was: x.of.length, of: x.or, cost: x.ahead }); digits.push(...x.of) }
  const count = digits.length
  /** What was dropped at the right end though it stands right behind the last digit: maybe it is a blurred one, and 75.018 isn't 7501. */
  const tail: Digit[] = []
  if (loose) {
    while (digits.length && digits[0]!.s < CLEAR) digits.shift()
    while (digits.length && digits.at(-1)!.s < CLEAR) { const x = digits.pop()!; if (digits.length && x.a - digits.at(-1)!.b < tall * 0.4) tail.unshift(x); else tail.length = 0 }
  }
  if (!digits.length || digits.length > 7) return null
  // One digit read wrong, or two
  const n = Number(digits.map((x) => x.d).join('')), swaps = digits.flatMap((x, i) => x.or.map((o) => ({ i, by: (o.d - x.d) * 10 ** (digits.length - 1 - i), cost: o.cost })))
  const other = digits.length === count ? cuts.map((c) => ({ n: Number([...digits.slice(0, c.from), ...c.of, ...digits.slice(c.from + c.was)].map((x) => x.d).join('')), cost: c.cost })) : []
  const more = tail.length && digits.length + tail.length < 8 ? [{ n: Number([...digits, ...tail].map((x) => x.d).join('')), cost: 0.02 }] : []
  const others = [...more, ...other, ...swaps.map((a) => ({ n: n + a.by, cost: a.cost })), ...swaps.flatMap((a) => swaps.filter((b) => b.i > a.i).map((b) => ({ n: n + a.by + b.by, cost: a.cost + b.cost })))].filter((o) => o.n > 0).sort((a, b) => a.cost - b.cost).slice(0, OTHERS)
  return { n, long: digits.length, from: digits[0]!.a, others, low: Math.min(...digits.map((x) => x.s)), gap: more.length ? 0 : Math.min(...digits.map((x) => x.gap), ...cuts.map((c) => c.cost / 2)) }
}

/** A digit drawn on the pixels of the picture, a part of a pixel to the right and down. top: where it starts, from the top of a 0. e: how much ink it has. */
interface Patch { digit: number; w: number; h: number; top: number; v: Float32Array; e: number }
/** A digit is drawn at this many places between two pixels, in both directions. BLUR: how far the light of a pixel reaches over its edge. MORE: what one more digit costs, in pixels of ink. */
const STEPS = 2, BLUR = 0.12, MORE = 4
/** The dot or comma after the thousands, where a 0 is 13 pixels high: its width, where it starts and how high it is without and with the tail of a comma. */
const DOT = -1, POINT = { w: 2.7, top: 10.8, tall: [2.7, 4.6], /** It is so small that it can't cost as much as a digit. */ more: 0.25 }
const drawings = new Map<string, Patch[][]>()
/** All digits as they look where digits are this tall, for every place between two pixels: first the one down, then all of them. */
function drawAll(unit: number): Patch[][] {
  const key = unit.toFixed(3), old = drawings.get(key)
  if (old) return old
  const digits = all(), zero = digits.map((t, i) => { const o = digits[i < 10 ? 0 : 10]!; return o.y1 - o.y0 })
  const made = Array.from({ length: STEPS }, (_, down) => digits.flatMap((t, i) => {
    // 6 and 8 stand on the same line as a 0 and reach higher, all the others start where it starts
    const k = unit * 13 / zero[i]!, y = down / STEPS - (t.digit === 6 || t.digit === 8 ? (t.y1 - t.y0 - zero[i]!) * k : 0), top = Math.floor(y), h = Math.ceil(y + (t.y1 - t.y0) * k) - top, th = t.g.length / t.w
    return Array.from({ length: STEPS }, (_, right): Patch => {
      const x = right / STEPS, w = Math.ceil(x + (t.x1 - t.x0) * k - 0.15), v = new Float32Array(w * h)
      for (let j = 0; j < h; j++) for (let c = 0; c < w; c++) {
        const xa = (c - x - BLUR) / k + t.x0, xb = (c + 1 - x + BLUR) / k + t.x0, ya = (j + top - y - BLUR) / k + t.y0, yb = (j + top + 1 - y + BLUR) / k + t.y0
        let s = 0, n = 0
        for (let q = Math.floor(ya); q < yb; q++) for (let p = Math.floor(xa); p < xb; p++) { const share = (Math.min(p + 1, xb) - Math.max(p, xa)) * (Math.min(q + 1, yb) - Math.max(q, ya)); if (share > 0) { n += share; if (p >= t.x0 && p < t.x1 && q >= 0 && q < th) s += share * t.g[q * t.w + p]! } }
        v[j * w + c] = n ? s / n : 0
      }
      return { digit: t.digit, w, h, top, v, e: v.reduce((a, b) => a + b * b, 0) }
    })
  }).concat(POINT.tall.flatMap((tall) => {
    const y = down / STEPS + POINT.top * unit, top = Math.floor(y), h = Math.ceil(y + tall * unit) - top
    return Array.from({ length: STEPS }, (_, right): Patch => {
      const x = right / STEPS, w = Math.ceil(x + POINT.w * unit - 0.15), v = new Float32Array(w * h), share = (at: number, from: number, to: number) => Math.max(0, Math.min(at + 1, to) - Math.max(at, from))
      for (let j = 0; j < h; j++) for (let c = 0; c < w; c++) v[j * w + c] = share(c, x, x + POINT.w * unit) * share(j + top, y, y + tall * unit)
      return { digit: DOT, w, h, top, v, e: v.reduce((a, b) => a + b * b, 0) }
    })
  })))
  drawings.set(key, made)
  return made
}
/** The second way: the digits are drawn next to each other so that as little as possible of the picture is left over. Digits that touch don't matter to it. */
function drawOver({ g, gw, gh }: Ink, tall: number, dots = true): Pick<Num, 'n' | 'long' | 'others'> & { /** The columns of the dot after the thousands. */ dot?: [number, number] } | null {
  const unit = tall / 13.5, every = drawAll(unit), zero = 13 * unit, reach = Math.ceil(2.4 * unit), more = MORE * unit * unit
  /** How much less is left over with this digit here than without it, turned around: the lower the better. */
  const change = (p: Patch, x: number, top: number): number => { let s = p.e; const y = top + p.top; for (let j = Math.max(0, -y); j < p.h && y + j < gh; j++) for (let i = 0; i < p.w; i++) s -= 2 * p.v[j * p.w + i]! * g[(y + j) * gw + x + i]!; return s }
  let best: { left: number; of: { p: Patch; x: number }[]; down: number; top: number } | null = null
  for (let down = 0; down < STEPS; down++) for (let top = -1; top + zero < gh + 1; top++) {
    const y0 = Math.max(0, top - reach), y1 = Math.min(gh, Math.ceil(top + zero + reach)), bare = Float32Array.from({ length: gw }, (_, i) => { let s = 0; for (let j = y0; j < y1; j++) s += g[j * gw + i]! ** 2; return s })
    // From the left to the right: the least that can be left over up to every column
    const left = new Float32Array(gw + 1).fill(Infinity), from: { p: Patch | null; x: number }[] = []
    left[0] = 0
    for (let x = 0; x < gw; x++) {
      if (left[x]! + bare[x]! < left[x + 1]!) { left[x + 1] = left[x]! + bare[x]!; from[x + 1] = { p: null, x } }
      if (bare[x]! + (bare[x + 1] ?? 0) < 0.25) continue
      for (const p of every[down]!) {
        const end = x + p.w
        if (end > gw || (!dots && p.digit === DOT)) continue
        let s = left[x]! + (p.digit === DOT ? more * POINT.more : more) + change(p, x, top)
        for (let i = x; i < end; i++) s += bare[i]!
        if (s < left[end]!) { left[end] = s; from[end] = { p, x } }
      }
    }
    if (best && left[gw]! >= best.left) continue
    const of: { p: Patch; x: number }[] = []
    for (let x = gw; x > 0; x = from[x]!.x) { const { p, x: at } = from[x]!; if (p) of.unshift({ p, x: at }) }
    if (of.length) best = { left: left[gw]!, of, down, top }
  }
  if (!best) return null
  const { of, down, top } = best, points = of.filter((o) => o.p.digit === DOT), dot = points[0], long = of.length - points.length
  // Only the thousands have one, so three digits follow it
  if (dot && (points.length > 1 || of.indexOf(dot) !== of.length - 4 || of.length < 5)) return drawOver({ g, gw, gh }, tall, false)
  if (long > 7) return null
  const n = Number(of.map((o) => (o === dot ? '' : o.p.digit)).join('')), others: Other[] = []
  for (const [k, { p: own, x }] of of.entries()) {
    if (own.digit === DOT) continue
    const place = 10 ** (of.length - 1 - k - (dot && k < of.indexOf(dot) ? 1 : 0)), start = k ? of[k - 1]!.x + of[k - 1]!.p.w : 0, end = of[k + 1]?.x ?? gw, least = new Map<number, number>()
    for (const p of every[down]!) if (p.digit !== DOT) for (let at = Math.max(start, x - 2); at <= x + 2 && at + p.w <= end; at++) { const s = change(p, at, top); if (s < (least.get(p.digit) ?? Infinity)) least.set(p.digit, s) }
    for (const [d, s] of least) { const cost = (s - least.get(own.digit)!) / own.e; if (d !== own.digit && cost < 2 * RIVAL) others.push({ n: n + (d - own.digit) * place, cost }) }
  }
  return { n, long, others, ...(dot ? { dot: [dot.x, dot.x + dot.p.w] as [number, number] } : {}) }
}

/**
 * The number in this part of the picture. tall: how high a digit is, in pixels; anything much lower (a comma) or higher (a frame) doesn't count.
 * It is read in two ways that make different mistakes. Only if both say the same it can be certain.
 * loose: ornaments may stand to the left and right of it; what doesn't look like a digit is dropped at both ends. once: only the first way, much faster. null: there is no number.
 */
export function readNumber(img: Picture, x: number, y: number, w: number, h: number, tall: number, loose = false, once = loose): Num | null {
  const ink = inkOf(img, x, y, w, h), first = ink && cutOut(ink, tall, loose), two = first && !once ? drawOver(ink, tall) : null
  // A dot that touches the digit before it makes it another one, 2. looks like 56: without the dot both parts are read again
  const bare = ink && two?.dot ? cutOut({ ...ink, g: ink.g.map((v, i) => (i % ink.gw >= two.dot![0] && i % ink.gw < two.dot![1] ? 0 : v)) }, tall, loose) : null
  let one = bare ?? first
  if (!ink || !one) return one
  one = { ...one, from: one.from + Math.max(0, Math.round(x)) }
  if (once) return one
  if (two?.dot && two.long !== one.long) one = { ...one, n: two.n, long: two.long, others: [{ n: one.n, cost: 0.02 }] }
  if (two?.n === one.n) return { ...one, low: Math.max(one.low, AGREED.low), gap: Math.max(one.gap, AGREED.gap) }
  const others = new Map(two ? [[two.n, 0.02]] : [])
  for (const [of, dear] of [[one.others, 0], [two?.others ?? [], 0.05]] as const) for (const o of of) others.set(o.n, Math.min(others.get(o.n) ?? Infinity, o.cost + dear))
  others.delete(one.n)
  return { ...one, gap: 0, others: [...others].map(([n, cost]) => ({ n, cost })).filter((o) => o.n > 0).sort((a, b) => a.cost - b.cost).slice(0, OTHERS) }
}
/** What a number counts for that was read the same in both ways: that is clear, no matter how alike the digits are. */
const AGREED = { low: 0.6, gap: 0.1 }
