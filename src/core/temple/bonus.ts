import { ALL, type View } from './board.ts'
import type { RoomId } from './rooms.ts'

/**
 * What the rooms add to the whole temple, as in the game's own list "Temple Mods". Every room gives its number, raised by the rooms that strengthen its kind
 * and rounded down; the rooms then add up. Checked against that list in the game on 26 December 2026. What the player has from the Atlas comes on top.
 */
export type Bonus = 'packs' | 'rarePower' | 'humanoid' | 'chestRarity' | 'construct' | 'experience' | 'uniquePower' | 'rares' | 'magic' | 'rarity' | 'rareMods' | 'rareChests'
const GIVES: Partial<Record<RoomId, Bonus>> = {
  garrison: 'packs', commander: 'rarePower', armoury: 'humanoid', smithy: 'chestRarity', generator: 'construct', synthflesh: 'experience', surgeon: 'uniquePower', legion: 'rares', transcendent: 'magic', alchemy: 'rarity', vault: 'rarity', corruption: 'rareMods', sacrificial: 'rareChests',
}
/** Which rooms make which others stronger, anywhere in the temple. By hand: the data only says that they do. */
const STRONGER: Partial<Record<RoomId, readonly RoomId[]>> = {
  spymaster: ['generator', 'synthflesh', 'surgeon', 'transcendent', 'alchemy'], golem: ['garrison', 'commander', 'armoury', 'smithy', 'legion'], thaumaturge: ['corruption', 'vault', 'sacrificial'],
}
/** Every bonus of the rooms that can be reached, in percent. */
export function bonuses(v: View): Map<Bonus, number> {
  const out = new Map<Bonus, number>(), more = new Map<RoomId, number>()
  for (const i of v.inside) { const k = v.kind[i]!; for (const x of STRONGER[k] ?? []) more.set(x, (more.get(x) ?? 0) + (v.rooms[k].fx[v.tier[i]! - 1] ?? 0)) }
  for (const i of ALL) {
    const k = v.kind[i], b = k && GIVES[k]
    if (!b || !v.inside.has(i)) continue
    const n = (v.rooms[k].gives ?? v.rooms[k].fx)[v.tier[i]! - 1] ?? 0
    // Whole numbers only: 20 raised by 15% is 23, not 22.999
    if (n) out.set(b, (out.get(b) ?? 0) + Math.floor(n * (100 + (more.get(k) ?? 0)) / 100 + 1e-9))
  }
  return out
}
export interface Shift { b: Bonus; from: number; to: number }
/** What changes from one temple to the other: first what grows. */
export function shifts(a: View, b: View): Shift[] {
  const x = bonuses(a), y = bonuses(b)
  return [...new Set([...x.keys(), ...y.keys()])].map((k) => ({ b: k, from: x.get(k) ?? 0, to: y.get(k) ?? 0 })).filter((s) => s.from !== s.to).sort((p, q) => (q.to - q.from) - (p.to - p.from))
}
