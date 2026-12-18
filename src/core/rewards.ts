/** Turns a reward line that was read ("6x Blacksmith's Whetstone") into a count and a known name. */
export interface Reward { /** null if it couldn't be read; it doesn't count as one. */ stack: number | null; name: string }
/** A reward that exists in the game. q: the counts we know of; l: lowest and highest area level. */
export interface Runeshape { n: string; q: number; l: [number, number | null]; r: string[]; /** Quest item, can't be sold. */ quest?: 1 }

const SLIPS: Record<string, string> = { i: '1', l: '1', I: '1', '|': '1', t: '1', o: '0', O: '0', b: '6', G: '6', S: '5', s: '5', Z: '2', z: '2', A: '4' }
const digits = (t: string) => Number(t.replace(/./g, (c) => SLIPS[c] ?? c))
const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim()

/** Number of letters to change; gives up once it passes the limit. */
export function distance(a: string, b: string, limit = Infinity): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let min = i
    for (let j = 1; j <= b.length; j++) { const v = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)); row.push(v); if (v < min) min = v }
    if (min > limit) return limit + 1
    prev = row
  }
  return prev[b.length]!
}

const LEVEL = /\(?\s*l[ec]ve[l1i|]\s*\W?(mn|[mn]|[0-9ilIoObGSsZz|]{1,2})\W*$/i
/** 11 runs together into an m or an n. */
const levelIn = (t: string): number => (/^[mn]/i.test(t) ? 11 : digits(t))
/** Is there a word in it at all? Otherwise it was only a pattern in the picture. */
export const wordy = (readings: readonly string[]): boolean => readings.some((r) => /[a-z]{4}/i.test(r))
/** Is a second look at this row worth it? sure: how certain the reader was, 0 to 100. */
export const unsure = (text: string, sure: number): boolean => sure < 85 || (/l[ec]ve[l1i|]/i.test(text) && !/ve[l1i|]\s*\d\d\)?\W*$/i.test(text))
/** Finds the known name closest to the text; if two names are about equally close it doesn't guess. names: all possible names. */
export function createMatcher(names: Iterable<string>, known: Runeshape[] = []) {
  const list = [...new Set(names)].map((n) => ({ n, base: plain(n.replace(/ \(Level \d+\)$/, '')), level: Number(/ \(Level (\d+)\)$/.exec(n)?.[1]) || null }))
  const bases = new Map<string, typeof list>()
  for (const x of list) bases.set(x.base, [...(bases.get(x.base) ?? []), x])
  const stacks = new Map<string, number[]>()
  for (const k of known) stacks.set(k.n, [...new Set([...(stacks.get(k.n) ?? []), k.q])])
  /** whole: the text as it was read. Without it, a short scrap at the start (a count that couldn't be read) is left out. */
  const find = (raw: string, whole: boolean): Reward | null => {
    const text = (whole ? raw : raw.replace(/^\W*\S{1,3}\s+(?=\S{3})/, '')).replace(/[‘’ʼ`´]/g, "'").replace(/\s+/g, ' ').trim(), m = /^\W*([0-9ilItoObGSsZzA|]{1,3})\s?[xX×%]\s*(.+)$/.exec(text)
    const n = m ? digits(m[1]!) : NaN, lv = LEVEL.exec(m ? m[2]! : text), level = lv ? levelIn(lv[1]!) : null, words = plain((m ? m[2]! : text).replace(LEVEL, ''))
    if (words.length < 4) return null
    let best: string | null = null, d1 = Infinity, d2 = Infinity
    for (const b of bases.keys()) {
      const d = words === b ? 0 : distance(words, b, Math.min(d2, Math.ceil(b.length * 0.28)))
      if (d < d1) { d2 = d1; d1 = d; best = b } else if (d < d2) d2 = d
    }
    if (best === null || d1 > Math.ceil(best.length * 0.28) || (d1 > 0 && d2 - d1 < 1)) return null
    const same = bases.get(best)!, sure = level === 1 && !same.some((x) => x.level === 1) ? 11 : level // the second 1 of 11 is often lost
    const hit = same.find((x) => x.level === sure) ?? same.find((x) => x.level === null) ?? (same.length === 1 ? same[0]! : null)
    if (!hit) return null
    const can = stacks.get(hit.n) ?? [], stack = Number.isInteger(n) && n > 0 && n <= 100 ? n : can.length === 1 ? can[0]! : null
    return { stack, name: hit.n }
  }
  /** readings: what was read for one row, the surest first. */
  return (readings: string | readonly string[]): Reward | null => {
    const all = typeof readings === 'string' ? [readings] : readings
    let some: Reward | null = null
    for (const whole of [true, false]) for (const r of all) { const x = find(r, whole); if (x?.stack) return x; some ??= x }
    return some
  }
}
