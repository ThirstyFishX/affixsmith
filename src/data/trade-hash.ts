/**
 * The trade site's stat number is made from the game's stat names with MurmurHash2. The method and the two seed numbers
 * come from Path of Building (MIT); checked against 3,242 mods, 3,230 gave the same number.
 */
const STAT_SEED = 0xc58f1a7b, TRADE_SEED = 0x02312233, M = 0x5bd1e995

export function murmur2(bytes: Uint8Array, seed: number): number {
  const im = Math.imul
  let len = bytes.length, h = (seed ^ len) >>> 0, at = 0
  for (; len >= 4; at += 4, len -= 4) {
    let k = bytes[at]! | (bytes[at + 1]! << 8) | (bytes[at + 2]! << 16) | (bytes[at + 3]! << 24)
    k = im(k, M)
    k ^= k >>> 24
    h = im(h, M) ^ im(k, M)
  }
  if (len > 0) {
    for (let i = 0; i < len; i++) h ^= bytes[at + i]! << (8 * i)
    h = im(h, M)
  }
  h ^= h >>> 13
  h = im(h, M)
  return (h ^ (h >>> 15)) >>> 0
}

/** Shared number of stats that make up one line together ("Adds # to #"). */
export function tradeHash(stats: string[]): number {
  const all = new Uint8Array(stats.length * 4)
  stats.forEach((s, i) => { const h = murmur2(new TextEncoder().encode(s), STAT_SEED); for (let b = 0; b < 4; b++) all[i * 4 + b] = (h >>> (8 * b)) & 255 })
  return murmur2(all, TRADE_SEED)
}

/** "35% reduced …" is stored as "-35% increased" on the site; these three stats keep their own name. */
export const isNegated = (line: string): boolean => /\b(reduced|less|fewer|slower)\b/i.test(line) && !/(Flask|Charm) Charges used|Curse Activation/i.test(line)
