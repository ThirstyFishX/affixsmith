import type { Picture } from '../plates.ts'
import { DIGITS } from '../stash/digit-shapes.ts'

/**
 * Reads the numbers of the army screens: light digits on a plain dark or red ground. Much easier than the amounts on a stash tab, where the item
 * shows through: the digits stand apart from each other, so each one is cut out, brought to one size and compared with the shapes of the game's digits.
 */
const W = 9, H = 13
interface Shape { digit: number; wide: number; v: Float32Array }
/** A part of a grey picture brought to W x H, its average taken off and its length made 1. */
function norm(g: Float32Array, w: number, x0: number, y0: number, x1: number, y1: number): Float32Array {
  const v = new Float32Array(W * H), kx = (x1 - x0) / W, ky = (y1 - y0) / H
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const xa = x0 + i * kx, xb = xa + kx, ya = y0 + j * ky, yb = ya + ky
    let s = 0, n = 0
    for (let y = Math.floor(ya); y < yb; y++) for (let x = Math.floor(xa); x < xb; x++) { const p = (Math.min(x + 1, xb) - Math.max(x, xa)) * (Math.min(y + 1, yb) - Math.max(y, ya)); if (p > 0) { s += p * (g[y * w + x] ?? 0); n += p } }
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
let shapes: Shape[] | undefined
const all = (): Shape[] => (shapes ??= DIGITS.templates.map((t) => {
  const g = Float32Array.from(t.ink); let x0 = t.w, x1 = 0
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (g[y * t.w + x]! > INK) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1) }
  const b = around(g, t.w, x0, x1, t.h, INK)!
  return { digit: t.digit, wide: (x1 - x0) / (b.y1 - b.y0), v: norm(g, t.w, x0, b.y0, x1, b.y1) }
}))

export interface Num { n: number; /** Likeness of the least clear digit, and how far ahead of the next digit it is. */ low: number; gap: number }
/**
 * The number in this part of the picture. tall: how high a digit is, in pixels; anything much lower (a comma) or higher (a frame) doesn't count.
 * loose: ornaments may stand to the left and right of it; what doesn't look like a digit is dropped at both ends. null: there is no number.
 */
export function readNumber(img: Picture, x: number, y: number, w: number, h: number, tall: number, loose = false): Num | null {
  const X = Math.max(0, Math.round(x)), Y = Math.max(0, Math.round(y)), R = Math.min(img.width, Math.round(x + w)), B = Math.min(img.height, Math.round(y + h)), gw = R - X, gh = B - Y
  if (gw < 4 || gh < 6) return null
  const g = new Float32Array(gw * gh)
  let white = 0, sum = 0
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const o = ((Y + j) * img.width + X + i) * 4, v = Math.min(img.data[o]!, img.data[o + 1]!, img.data[o + 2]!); g[j * gw + i] = v; sum += v; if (v > white) white = v }
  const ground = [...g].sort((a, b) => a - b)[Math.floor(g.length * 0.4)]!
  if (white - ground < 45 || sum / g.length > ground + (white - ground) * 0.6) return null
  for (let i = 0; i < g.length; i++) g[i] = Math.max(0, (g[i]! - ground) / (white - ground))
  // Columns with ink, cut where there is none
  const pieces: [number, number][] = []
  for (let i = 0, from = -1; i <= gw; i++) {
    let ink = false
    if (i < gw) for (let j = 0; j < gh && !ink; j++) ink = g[j * gw + i]! > INK
    if (ink && from < 0) from = i
    if (!ink && from >= 0) { pieces.push([from, i]); from = -1 }
  }
  const digits: { d: number; s: number; gap: number }[] = []
  const read = (a: number, b: number): { d: number; s: number; gap: number } | null => {
    const box = around(g, gw, a, b, gh, INK)
    if (!box || box.y1 - box.y0 < tall * 0.7 || box.y1 - box.y0 > tall * 1.35) return null
    const v = norm(g, gw, a, box.y0, b, box.y1), wide = (b - a) / (box.y1 - box.y0), best = new Map<number, number>()
    for (const t of all()) { let s = 0; for (let i = 0; i < v.length; i++) s += v[i]! * t.v[i]!; s -= Math.min(0.4, Math.abs(Math.log(wide / t.wide)) * 0.35); if (s > (best.get(t.digit) ?? -1)) best.set(t.digit, s) }
    const [one, two] = [...best].sort((p, q) => q[1] - p[1])
    return { d: one![0], s: one![1], gap: one![1] - two![1] }
  }
  for (const [a, b] of pieces) {
    const whole = read(a, b)
    if (!whole) continue
    // Digits that touch are one wide piece: cut where it reads best
    let best = [whole]
    if (b - a > tall * 0.75) for (let c = a + Math.round(tall * 0.25); c <= b - Math.round(tall * 0.25); c++) { const l = read(a, c), r = read(c, b); if (l && r && Math.min(l.s, r.s) > Math.min(...best.map((x) => x.s)) + 0.05) best = [l, r] }
    digits.push(...best)
  }
  if (loose) { while (digits.length && digits[0]!.s < CLEAR) digits.shift(); while (digits.length && digits.at(-1)!.s < CLEAR) digits.pop() }
  if (!digits.length || digits.length > 7) return null
  return { n: Number(digits.map((x) => x.d).join('')), low: Math.min(...digits.map((x) => x.s)), gap: Math.min(...digits.map((x) => x.gap)) }
}
