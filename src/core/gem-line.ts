import { foldTurkish } from './from-turkish.ts'
import type { Picture } from './plates.ts'

/**
 * The name of a support gem, found in a picture of the game. The game copies everything under the mouse except a support gem that sits in the Skills
 * window, so the name is read from its description on the screen: it stands at the top, in a color of its own.
 */

/** A line of text, black on white, ready to be read. */
export interface Line { width: number; height: number; gray: Uint8Array }
interface Box { x0: number; y0: number; x1: number; y1: number; n: number }

/** The color of gem names, a clear teal. The words below the name have it too, but much paler. Only the proportions count, because HDR screens come out brighter. */
const isInk = (r: number, g: number, b: number): boolean => g > 80 && g - r > g * 0.22 && b - r > g * 0.12 && Math.abs(g - b) < g * 0.28
/** Lines that are looked at, and pieces of teal that are followed at the same time: a landscape full of it must not take long. */
const LINES = 4, PIECES = 400

/** Places that look like one line in that color, the tallest first: the name is written larger than anything else that has it. */
export function findNames({ width, height, data }: Picture): Box[] {
  const gapX = Math.max(4, Math.round(height * 0.014)), gapY = Math.max(2, Math.round(height * 0.004)), done: Box[] = []
  let open: Box[] = []
  for (let y = 0; y < height; y++) {
    const runs: Box[] = []
    for (let x = 0, i = y * width * 4; x < width; x++, i += 4) {
      if (!isInk(data[i]!, data[i + 1]!, data[i + 2]!)) continue
      const last = runs.at(-1)
      if (last && x - last.x1 <= gapX) { last.x1 = x; last.n++ } else runs.push({ x0: x, y0: y, x1: x, y1: y, n: 1 })
    }
    if (!runs.length && !open.length) continue
    const still: Box[] = []
    for (const b of open) (y - b.y1 > gapY ? done : still).push(b)
    for (const r of runs) {
      let all = r
      for (let k = still.length - 1; k >= 0; k--) { const b = still[k]!; if (b.x0 <= all.x1 + gapX && all.x0 <= b.x1 + gapX) { all = { x0: Math.min(all.x0, b.x0), y0: Math.min(all.y0, b.y0), x1: Math.max(all.x1, b.x1), y1: Math.max(all.y1, b.y1), n: all.n + b.n }; still.splice(k, 1) } }
      still.push(all)
    }
    open = still.slice(-PIECES)
  }
  const tall = (b: Box) => b.y1 - b.y0 + 1, wide = (b: Box) => b.x1 - b.x0 + 1
  return [...done, ...open].filter((b) => { const h = tall(b), w = wide(b), full = b.n / (w * h); return h >= Math.max(7, height * 0.009) && h <= height * 0.034 && w > h * 1.4 && w < h * 40 && w < height * 0.8 && full > 0.08 && full < 0.6 }).sort((a, b) => tall(b) - tall(a)).slice(0, LINES)
}

/** One of those places as black on white. high: how tall the letters become; two sizes don't make the same mistake. */
export function lineOf({ width, height, data }: Picture, b: Box, high: number): Line {
  const pad = Math.max(3, Math.round((b.y1 - b.y0 + 1) * 0.3)), z = high / (b.y1 - b.y0 + 1), w = Math.round((b.x1 - b.x0 + 1 + 2 * pad) * z), h = Math.round((b.y1 - b.y0 + 1 + 2 * pad) * z), gray = new Uint8Array(w * h)
  const at = (x: number, y: number): number => { const i = (Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4; return Math.max(data[i + 1]!, data[i + 2]!) }
  let top = 1
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) top = Math.max(top, at(x, y))
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = b.x0 - pad + x / z, fy = b.y0 - pad + y / z, X = Math.floor(fx), Y = Math.floor(fy), u = fx - X, v = fy - Y
    const light = (at(X, Y) * (1 - u) + at(X + 1, Y) * u) * (1 - v) + (at(X, Y + 1) * (1 - u) + at(X + 1, Y + 1) * u) * v
    gray[y * w + x] = 255 - Math.max(0, Math.min(255, ((light - top * 0.3) / (top * 0.6)) * 255))
  }
  return { width: w, height: h, gray }
}
/** What there is to read in the picture, and the number behind it; nothing if no gem is described on the screen. The number has to be the same in two sizes. */
export function linesOf(p: Picture): { lines: Line[]; tiers: (number | null)[] } {
  const at = findNames(p), tiers = at.map((b) => { const [x, y] = [96, 128].map((high) => tierOf(lineOf(p, b, high))); return x === y ? x! : null })
  return { lines: [48, 64].flatMap((high) => at.map((b) => lineOf(p, b, high))), tiers: [...tiers, ...tiers] }
}

/**
 * The number at the end of a name, counted in the picture: a reader takes "III" for "II" or "HI" all too easily, and those are other gems. 0: the line ends
 * in a word; null: can't be told. Halfway up, where no serifs are in the way, I has one stroke, II and V two, III and IV three; near the bottom V has run together.
 */
export function tierOf({ width, height, gray }: Line): number | null {
  const ink = (x: number, y: number): boolean => gray[y * width + x]! < 128, filled = (x: number): boolean => { for (let y = 0; y < height; y++) if (ink(x, y)) return true; return false }
  let right = width - 1
  while (right >= 0 && !filled(right)) right--
  if (right < 0) return null
  const span = (x0: number, x1: number): [number, number] => { let top = height, end = 0; for (let y = 0; y < height; y++) for (let x = x0; x <= x1; x++) if (ink(x, y)) { top = Math.min(top, y); end = y; break } return [top, end] }
  let left = right
  while (left > 0 && filled(left - 1)) left--
  const [top, end] = span(left, right), tall = end - top + 1
  // Letters of one word stand closer together than two words do
  for (let x = left - 1, gap = 1; x >= 0 && gap < tall * 0.26; x--) if (filled(x)) { left = x; gap = 1 } else gap++
  if (right - left + 1 > tall * 1.9) return 0
  const strokes = (at: number): number => { const y = Math.round(top + tall * at); let n = 0; for (let x = left; x <= right; x++) if (ink(x, y) && (x === left || !ink(x - 1, y))) n++; return n }
  const most = (at: number[]): number => { const n = at.map(strokes).sort((a, b) => a - b); return n[1]! }
  return { 11: 1, 22: 2, 33: 3, 32: 4, 21: 5 }[most([0.42, 0.5, 0.58]) * 10 + most([0.85, 0.88, 0.9])] ?? null
}

/** \u0131 and \u0130 are the i without and the I with a dot. Only what tells names apart: in capital letters a reader takes I, l and 1 for each other, and the dots and tails of Turkish letters get lost. */
const keyOf = (s: string): string => foldTurkish(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u0131l1|!]/g, 'i').replace(/0/g, 'o').replace(/[^a-z]/g, '')
const TIERS = ['', 'I', 'II', 'III', 'IV', 'V'], TIER = / (I|II|III|IV|V|\u0131|\u0131\u0131|\u0131\u0131\u0131|\u0131v|v)$/, /** What a reader makes of such a number. */ LIKE_TIER = /[\s|\][]+[IV\u0130HTJLU\u0131iljtv1|!\][]{1,5}\W*$/
function apart(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) { let was = d[0]!; d[0] = i; for (let j = 1; j <= b.length; j++) { const up = d[j]!; d[j] = Math.min(up + 1, d[j - 1]! + 1, was + Number(a[i - 1] !== b[j - 1])); was = up } }
  return d[b.length]!
}
/**
 * The gems that were read: one if all went well. With two different ones on the screen nobody can tell which one is under the mouse. called: what the game calls each one. The words come from the reader, the number behind them from the picture; a name with a number that
 * can't be told stays unread. A misread letter is forgiven only in a long name that no other one comes near.
 */
export function gemNamed(names: readonly string[], read: readonly { text: string; tier: number | null }[], called: (name: string) => readonly string[] = (n) => [n]): string[] {
  /** Gems with the same words, by their number. */
  const all = new Map<string, Map<number, string>>()
  for (const n of names) for (const x of new Set([n, ...called(n)])) { const own = TIER.exec(x)?.[1], k = keyOf(own ? x.replace(TIER, '') : x), of = all.get(k) ?? new Map<number, string>(); of.set(own ? TIERS.indexOf(own.replace(/\u0131/g, 'I').toUpperCase()) : 0, n); all.set(k, of) }
  const pick = (k: string, tier: number | null): string | null => { const of = all.get(k)!; return of.size === 1 && of.has(0) ? of.get(0)! : tier === null ? null : of.get(tier) ?? null }
  const lines = read.map((r) => ({ tier: r.tier, keys: [...new Set([keyOf(r.tier ? r.text.replace(LIKE_TIER, '') : r.text), keyOf(r.text), /* read as part of the last word */ ...(r.tier ? [1, 2, 3].map((n) => keyOf(r.text).slice(0, -n)) : [])])].filter((k) => k.length > 2) }))
  const found = new Set<string>()
  for (const { keys, tier } of lines) {
    const exact = keys.map((k) => all.has(k) && pick(k, tier)).find((x) => x), k = keys[0]
    if (exact) { found.add(exact); continue }
    if (!k) continue
    const [first, second] = [...all.keys()].filter((x) => Math.abs(x.length - k.length) <= 4).map((x) => [x, apart(k, x)] as const).sort((a, b) => a[1] - b[1]), hit = first && first[1] <= Math.floor(k.length / 8) && (second?.[1] ?? 99) >= first[1] + 3 && pick(first[0], tier)
    if (hit) found.add(hit)
  }
  return [...found]
}
/** The names of all support gems. */
export const supportGems = (others: Record<string, string> | undefined): string[] => Object.entries(others ?? {}).filter(([, art]) => art.startsWith('Gems/')).map(([n]) => n)
/** What the game would copy for such a gem, as far as the app needs it: from here on it is a copied gem like any other. */
export const gemText = (name: string): string => `Item Class: Support Gems\nRarity: Gem\n${name}\n--------\n`
