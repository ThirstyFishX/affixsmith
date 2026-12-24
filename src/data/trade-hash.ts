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

/**
 * The site counts in the direction of its own words: "35% reduced Attack Speed" is -35 of "#% increased Attack Speed" there. These filters are named by
 * the wording the game has for a value below zero, "#% reduced Flask Charges used" for example, so with them "reduced" is plus and "increased" minus.
 * Worked out from the texts in the game files and the site's own list (both of patch 1.0.1); npm test compares them with the lines of the data.
 */
export const LESS = new Set([
  67_637_087, 130_984_807, 219_621_047, 537_850_431, 644_456_512, 762_761_075, 785_351_631, 1_020_945_697, 1_104_825_894, 1_176_947_534,
  1_269_971_728, 1_274_947_822, 1_350_120_957, 1_478_653_032, 1_570_770_415, 1_633_735_772, 1_803_659_985, 2_146_799_605, 2_423_248_184, 2_549_889_921,
  2_712_223_935, 2_849_118_560, 3_045_154_261, 3_407_849_389, 3_796_523_155, 3_801_067_695, 3_839_676_903, 4_181_072_906,
])
/** Is a number of this line kept with the opposite sign? below: the game's own value is under zero, and the line says so in words, not with a minus. */
export const isOpposite = (hash: number, line: string, below: boolean): boolean => /\d/.test(line) && (below && !/(?<![\d)])-[\d(]/.test(line)) !== LESS.has(hash)
