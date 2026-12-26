import type { Picture } from '../plates.ts'

/**
 * Finds the troops of Conquerors of Wraeclast in a single picture of the game: the wide cards of an army and the round marks above the troops on
 * the battlefield. The window with the cards can stand anywhere, so the whole picture is searched, first very small, then closer at the places
 * that look like a troop. Alike is measured without the brightness, so a dark or a bright screen gives the same answer.
 */

/** What a troop looks like when it is small: red, green and blue of every pixel, row by row. */
export interface Look { id: string; card: Uint8Array; round: Uint8Array }
/** The same as it is kept in data/troop-looks.json (scripts/troop-looks.mjs): two values in every byte, sixteen steps each. */
export interface Packed { card: string; round: string }
const unpack = (s: string): Uint8Array => { const b = atob(s), out = new Uint8Array(b.length * 2); for (let i = 0; i < b.length; i++) { const x = b.charCodeAt(i); out[2 * i] = (x >> 4) * 17; out[2 * i + 1] = (x & 15) * 17 } return out }
export const unpackLooks = (all: Readonly<Record<string, Packed>>): Look[] => Object.entries(all).map(([id, l]) => ({ id, card: unpack(l.card), round: unpack(l.round) }))
/** A card, without its lower third where the number is, and a round mark. */
export const CARD = { w: 28, h: 16 }, ROUND = { w: 28, h: 28 }
/** Their size in the game, in game heights. */
export const CARD_AT = { w: 126 / 1440, h: 72 / 1440 }, ROUND_AT = { w: 59 / 1440, h: 59 / 1440 }

export interface Found { id: string; /** Top left corner and size, in pixels of the picture. */ x: number; y: number; w: number; h: number; /** How alike it is (at most 1), and how far ahead of the next troop. */ score: number; gap: number }

interface Small { w: number; h: number; /** Red, green, blue. */ px: Float32Array }
/** The picture at another size; every pixel is the average of what it covers. dx, dy: how many pixels of the picture are left out at the left and at the top. */
export function shrink(img: Picture, k: number, dx = 0, dy = 0): Small {
  const w = Math.max(1, Math.floor((img.width - dx) * k)), h = Math.max(1, Math.floor((img.height - dy) * k)), px = new Float32Array(w * h * 3), wide = new Float32Array(w * img.height * 3)
  const parts = (n: number, of: number, d: number) => Array.from({ length: n }, (_, i) => { const a = i / k + d, b = Math.min(of, (i + 1) / k + d), out: [number, number][] = []; for (let j = Math.floor(a); j < b; j++) out.push([j, (Math.min(j + 1, b) - Math.max(j, a)) / (b - a)]); return out })
  const across = parts(w, img.width, dx), down = parts(h, img.height, dy)
  for (let y = 0; y < img.height; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0
    for (const [j, p] of across[x]!) { const o = (y * img.width + j) * 4; r += p * img.data[o]!; g += p * img.data[o + 1]!; b += p * img.data[o + 2]! }
    const o = (y * w + x) * 3; wide[o] = r; wide[o + 1] = g; wide[o + 2] = b
  }
  for (let y = 0; y < h; y++) for (const [j, p] of down[y]!) for (let i = 0, a = j * w * 3, o = y * w * 3; i < w * 3; i++) px[o + i]! += p * wide[a + i]!
  return { w, h, px }
}

/** A part of the picture at another size. What lies outside of the picture is -1. */
function cut(img: Picture, x: number, y: number, w: number, h: number, W: number, H: number): Float32Array {
  const out = new Float32Array(W * H * 3), kx = w / W, ky = h / H
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    // Whole pixels are enough here: a small pixel covers four or more of them
    const xa = Math.round(x + i * kx), xb = Math.max(xa + 1, Math.round(x + (i + 1) * kx)), ya = Math.round(y + j * ky), yb = Math.max(ya + 1, Math.round(y + (j + 1) * ky)), o = (j * W + i) * 3
    if (xa < 0 || ya < 0 || xb > img.width || yb > img.height) { out[o] = out[o + 1] = out[o + 2] = -1; continue }
    let r = 0, g = 0, b = 0
    for (let q = ya; q < yb; q++) for (let p = xa, a = (q * img.width + xa) * 4; p < xb; p++, a += 4) { r += img.data[a]!; g += img.data[a + 1]!; b += img.data[a + 2]! }
    const n = (xb - xa) * (yb - ya); out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n
  }
  return out
}

/** A shape to look for: the pixels that count. */
interface Mask { w: number; h: number; at: { x: number; y: number }[] }
const mask = (w: number, h: number, round: boolean): Mask => ({ w, h, at: Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w) })).filter(({ x, y }) => !round || Math.hypot(x + 0.5 - w / 2, y + 0.5 - h / 2) <= w * 0.44) })
function unit(px: Uint8Array | Float32Array, w: number, m: Mask): Float32Array {
  const v = new Float32Array(m.at.length * 3)
  m.at.forEach(({ x, y }, i) => { for (let c = 0; c < 3; c++) v[i * 3 + c] = px[(y * w + x) * 3 + c]! })
  const mean = v.reduce((a, b) => a + b, 0) / v.length, len = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0)) || 1
  return v.map((x) => (x - mean) / len)
}
const half = (px: Uint8Array | Float32Array, w: number, h: number): Float32Array => {
  const W = w / 2, out = new Float32Array(W * (h / 2) * 3)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) out[((y >> 1) * W + (x >> 1)) * 3 + c]! += px[(y * w + x) * 3 + c]! / 4
  return out
}

interface Level { m: Mask; refs: Float32Array[] }
/** The looks at three sizes, the smallest first. */
export function levels(looks: readonly Look[], kind: 'card' | 'round'): Level[] {
  const { w, h } = kind === 'card' ? CARD : ROUND, full = looks.map((l) => l[kind]), mid = full.map((p) => half(p, w, h)), low = mid.map((p) => half(p, w / 2, h / 2)), at = (px: (Uint8Array | Float32Array)[], k: number): Level => { const m = mask(w / k, h / k, kind === 'round'); return { m, refs: px.map((p) => unit(p, w / k, m)) } }
  return [at(low, 4), at(mid, 2), at(full, 1)]
}
/** How alike the picture at this place is to each of these looks. A flat place is like nothing. */
function alike(s: Small, x: number, y: number, l: Level, which: readonly number[], out: Float32Array): boolean {
  const { m, refs } = l
  if (x < 0 || y < 0 || x + m.w > s.w || y + m.h > s.h) return false
  const n = m.at.length * 3, v = new Float32Array(n)
  let sum = 0, sq = 0
  for (let i = 0, k = 0; i < m.at.length; i++) { const a = m.at[i]!, o = ((y + a.y) * s.w + x + a.x) * 3; for (let c = 0; c < 3; c++, k++) { const p = s.px[o + c]!; v[k] = p; sum += p; sq += p * p } }
  const spread = sq - sum * sum / n
  if (spread < n * 60) return false
  const len = Math.sqrt(spread)
  for (const r of which) { const ref = refs[r]!; let d = 0; for (let k = 0; k < n; k++) d += ref[k]! * v[k]!; out[r] = d / len }
  return true
}

/** Likeness a place needs at the smallest size to be looked at again, how many of them, and what counts as found in the end. */
const FIRST = 0.42, MANY = 400
export const FOUND = { score: 0.8, gap: 0.1 }
/** A few portraits are drawn a little differently in the game: less alike will do if nothing else comes near. */
const APART = { score: 0.72, gap: 0.24 }
export const isFound = (f: { score: number; gap: number }): boolean => (f.score >= FOUND.score && f.gap >= FOUND.gap) || (f.score >= APART.score && f.gap >= APART.gap)

export interface Finder { /** Everything in the picture that looks like a troop. At the smallest size a troop can fall between two pixels; right, down: 1 looks half a pixel further that way. */ all(right?: 0 | 1, down?: 0 | 1): Found[]; /** The most alike troop with its corner near this place, however little that is. slack: how far around it, in game heights. */ near(x: number, y: number, slack?: number): Found | null; /** The same if something stands over its upper part: only the lower half is compared, or what is below this part of its height. */ below(x: number, y: number, slack?: number, from?: number): Found | null }
/** scale: how large the troops are drawn, next to the size they have in the army window. The map of the endgame draws them smaller. */
export function createFinder(img: Picture, looks: readonly Look[], kind: 'card' | 'round', scale = 1): Finder {
  const size = kind === 'card' ? CARD : ROUND, real = kind === 'card' ? CARD_AT : ROUND_AT, k = size.w / (real.w * scale * img.height), of = levels(looks, kind), every = looks.map((_, i) => i), score = new Float32Array(looks.length)
  const full = shrink(img, k), mid = shrink(img, k / 2)
  const around = (s: Small, l: Level, x0: number, y0: number, r: number, which: readonly number[]) => {
    let x = 0, y = 0, b = 0, who = -1
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (alike(s, x0 + i, y0 + j, l, which, score)) for (const w of which) if (score[w]! > b) { b = score[w]!; who = w; x = x0 + i; y = y0 + j }
    return { x, y, b, who }
  }
  /** From a place in the middle size to the troop in the full one. */
  const closer = (x: number, y: number, r: number, least: number): Found | null => {
    const m = around(mid, of[1]!, x, y, r, every)
    if (m.b < least) return null
    alike(mid, m.x, m.y, of[1]!, every, score)
    const few = [...every].sort((p, q) => score[q]! - score[p]!).slice(0, 8), f = around(full, of[2]!, m.x * 2, m.y * 2, 1, few)
    if (f.who < 0 || f.b < least) return null
    return exact(Math.round(f.x / k), Math.round(f.y / k), Math.ceil(0.6 / k), [f.who, ...few.filter((w) => w !== f.who)], 0.99)
  }
  /** The place to the pixel, and how alike it is there. seen: how much of it has to be inside the picture; the rest isn't compared. */
  const exact = (x: number, y: number, reach: number, which: readonly number[], seen: number, from = 0): Found | null => {
    const l = of[2]!, w = size.w / k, h = size.h / k, step = reach > 3 ? 2 : 1, best = { s: -1, x, y, who: -1, gap: 0 }, v = new Float32Array(l.m.at.length * 3), here = new Int32Array(l.m.at.length)
    const look = (x: number, y: number, which: readonly number[]) => {
      const small = cut(img, x, y, w, h, size.w, size.h)
      let n = 0, sum = 0, sq = 0
      for (let i = 0; i < l.m.at.length; i++) { const o = (l.m.at[i]!.y * size.w + l.m.at[i]!.x) * 3; if (small[o]! < 0 || l.m.at[i]!.y < from) continue; for (let c = 0; c < 3; c++) { const p = small[o + c]!; v[n * 3 + c] = p; sum += p; sq += p * p } here[n++] = i }
      if (n < l.m.at.length * seen) return
      const all = n * 3, mean = sum / all, spread = sq - all * mean * mean
      if (spread < all * 60) return
      let one = -1, two = -1, who = -1
      for (const r of which) {
        const ref = l.refs[r]!
        let d = 0, m = 0, rr = 0
        for (let q = 0; q < n; q++) for (let c = 0, a = here[q]! * 3, b = q * 3; c < 3; c++) { const p = ref[a + c]!; d += p * (v[b + c]! - mean); m += p; rr += p * p }
        const s = d / Math.sqrt(spread * Math.max(1e-9, rr - m * m / all))
        if (s > one) { two = one; one = s; who = r } else if (s > two) two = s
      }
      if (one > best.s) { best.s = one; best.x = x; best.y = y; best.who = who; best.gap = one - Math.max(0, two) }
    }
    look(x, y, which)
    // Every troop is only tried around it where it isn't clear yet who it is
    const few = seen < 0.9 ? which : which.slice(0, 2)
    for (let j = -reach; j <= reach; j += step) for (let i = -reach; i <= reach; i += step) look(x + i, y + j, few)
    if (step > 1) { const c = { ...best }; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) look(c.x + i, c.y + j, few) }
    if (best.who < 0) return null
    if (few !== which) { const { x, y } = best; best.s = -1; look(x, y, which) }
    return { id: looks[best.who]!.id, x: best.x, y: best.y, w, h, score: best.s, gap: best.gap }
  }
  return {
    near: (x, y, slack = 0.004) => x < 0 || y < 0 || x + size.w / k > img.width || y + size.h / k > img.height ? exact(Math.round(x), Math.round(y), Math.ceil(slack * img.height * 0.6), every, 0.45) : closer(Math.round(x * k / 2), Math.round(y * k / 2), Math.max(1, Math.ceil(slack * img.height * k / 2)), 0),
    below: (x, y, slack = 0.004, from = 0.52) => exact(Math.round(x), Math.round(y), Math.ceil(slack * img.height), every, 0.25, size.h * from),
    all(right = 0, down = 0): Found[] {
      const low = shrink(img, k / 4, right * 2 / k, down * 2 / k), l0 = of[0]!, best = new Float32Array(low.w * low.h), at: { x: number; y: number; s: number }[] = [], out: Found[] = []
      for (let y = 0; y + l0.m.h <= low.h; y++) for (let x = 0; x + l0.m.w <= low.w; x++) if (alike(low, x, y, l0, every, score)) { let b = 0; for (const s of score) if (s > b) b = s; best[y * low.w + x] = b }
      for (let y = 0; y < low.h; y++) for (let x = 0; x < low.w; x++) {
        const s = best[y * low.w + x]!
        if (s < FIRST) continue
        let top = true
        for (let j = -1; j <= 1 && top; j++) for (let i = -1; i <= 1; i++) if ((i || j) && x + i >= 0 && x + i < low.w && (best[(y + j) * low.w + x + i] ?? 0) > s) { top = false; break }
        if (top) at.push({ x, y, s })
      }
      for (const a of at.sort((a, b) => b.s - a.s).slice(0, MANY)) { const f = closer(a.x * 2 + right, a.y * 2 + down, 2, 0.6); if (f && isFound(f)) out.push(f) }
      // The same troop is found from several places next to each other: only the best of them stays
      out.sort((a, b) => b.score - a.score)
      return out.filter((f, i) => !out.slice(0, i).some((o) => Math.abs(o.x - f.x) < f.w * 0.6 && Math.abs(o.y - f.y) < f.h * 0.6))
    },
  }
}
