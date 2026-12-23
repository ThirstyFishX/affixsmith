import { COLUMNS, PLACES, fight, guesses, type Army, type Rules, type Stack } from './fight.ts'
import type { Trait } from './troops.ts'

/**
 * Finds the best places for an army. It starts from a few sensible formations, swaps two places as long as that helps, and then plays the best one with guesses
 * the search never saw, so the chance it shows wasn't fitted to them. What helps: winning first, then losing fewer troops, because the ones that fall in a won battle are gone.
 */
export interface Chance { /** Share of the guesses it wins with, 0 to 1. */ win: number; /** Share of the army's Power that falls when it wins (all guesses if it never does). */ lost: number; /** The same for every stack, by its place. */ each: number[] }
export interface Plan {
  /** The army as it should stand; from: which of the stacks that were given stands there. */
  army: (Stack | null)[]; from: (number | null)[]
  chance: Chance
  /** The enemy stacks that change the most if the player takes them out first, the best one first. */
  first: { at: number; win: number; lost: number }[]
  /** How many times this army it would take to win nearly always; null: it already does, or not even four times is enough. */
  need: number | null
  /** Battles that were played. */
  played: number
}
const SEARCH = guesses(14, 1), QUICK = SEARCH.slice(0, 6), PROOF = guesses(160, 2), SURE = 0.9
/** Troops that are worth more than their own Power because of what they do for the others. */
const HELPS: ReadonlySet<Trait> = new Set<Trait>(['endurance', 'inspires', 'invigorates', 'siphons', 'givesFire', 'givesLightning', 'dazesClose', 'dazesFar', 'frontIntangible', 'noShields'])
/** What calling someone up from the reserve has to bring: a little more winning, or a few losses less. Nobody should have to move troops around for nothing. */
const CALL_UP = 0.03
/** With a full reserve only these many are tried: the strongest ones, and some of the helpers. */
const POOL = { strong: 12, help: 5 }
const powerOf = (s: Stack | null) => (s ? s.n * s.t.p : 0)
/** What it costs to lose a soldier: nothing if the game gives it back. */
const cost = (s: Stack | null) => (s && !s.t.has.includes('stays') && !s.t.has.includes('leaves') ? powerOf(s) : 0)

export function chanceOf(army: Army, enemy: Army, rules: readonly Rules[] = PROOF): Chance {
  const each = Array<number>(PLACES).fill(0), all = army.reduce((a, s) => a + cost(s), 0) || 1
  let wins = 0, lost = 0
  const games = rules.map((r) => fight(army, enemy, r)), won = games.filter((g) => g.win), count = won.length ? won : games
  for (const g of count) g.lost.forEach((l, i) => { each[i]! += l / count.length; lost += l * cost(army[i] ?? null) / all / count.length })
  wins = won.length / games.length
  return { win: wins, lost, each }
}
/**
 * The game draws a sword on the empty places of row I and a bow on those of row II. What the guesses can't know (shooters that step back, melee troops that
 * get stuck behind others) speaks for that too, so another order has to be clearly better.
 */
const ODD_FRONT = 0.09, ODD_BACK = 0.025
/** A siege weapon that falls loses the siege: of two orders that are nearly as good, the one with the sturdier troop in front of it counts more. */
const GUARD = 0.06
const guard = (a: Army, closed: number | null): number => { if (closed === null || closed < COLUMNS) return 0; const body = (s: Stack | null | undefined) => (s && !s.t.ranged ? s.n * s.t.l : 0), most = Math.max(...a.map(body)); return most ? GUARD * (1 - body(a[closed - COLUMNS]) / most) : 0 }
const odd = (a: Army): number => a.reduce((n, s, i) => n + (!s ? 0 : i < COLUMNS ? (s.t.ranged || s.t.has.includes('farFirst') ? ODD_FRONT : 0) : s.t.ranged || s.t.has.includes('farFirst') || s.t.has.includes('shortThrow') ? 0 : ODD_BACK), 0)
/** One number for the search. A lost battle still counts by how much of the enemy fell: that is what the player has to do alone. */
function worth(army: Army, enemy: Army, rules: readonly Rules[], closed: number | null): number {
  const all = army.reduce((a, s) => a + cost(s), 0) || 1
  let v = 0
  for (const r of rules) { const g = fight(army, enemy, r); v += g.win ? 1 + 0.6 * (1 - g.lost.reduce((a, l, i) => a + l * cost(army[i] ?? null), 0) / all) : 0.5 * (1 - g.enemyLeft) }
  return v / rules.length - odd(army) - guard(army, closed)
}
/** How much of the same army would do. */
function needed(army: Army, enemy: Army): number | null {
  const some = PROOF.slice(0, 50), wins = (k: number) => chanceOf(army.map((s) => s && { t: s.t, n: s.n * k }), enemy, some).win >= SURE
  let low = 1, high = 4
  if (!wins(high)) return null
  for (let i = 0; i < 6; i++) { const mid = (low + high) / 2; if (wins(mid)) high = mid; else low = mid }
  return high
}

/** stacks: what may be sent, in the order it was read; at most eight of them are used, one less with a siege weapon. enemy: as it stands on the battlefield. there: how many of the stacks, from the first one on, are in the army already; the others wait in the reserve. closed: the place the siege weapon takes; nobody is put there. */
export function planArmy(stacks: readonly Stack[], enemy: Army, there = stacks.length, closed: number | null = null): Plan {
  const open = (row: number) => Array.from({ length: COLUMNS }, (_, c) => c).filter((c) => row * COLUMNS + c !== closed), seats = open(0).length + open(1).length
  let played = 0, rules: readonly Rules[] = stacks.length > PLACES ? QUICK : SEARCH
  const ranked = stacks.map((_, i) => i).sort((a, b) => powerOf(stacks[b]!) - powerOf(stacks[a]!)), help = ranked.filter((i) => stacks[i]!.t.has.some((x) => HELPS.has(x)))
  const pool = stacks.length > POOL.strong + POOL.help ? [...new Set([...ranked.slice(0, POOL.strong), ...help.slice(0, POOL.help)])] : ranked
  const known = new Map<string, number>(), at = (p: readonly (number | null)[]) => p.map((i) => (i === null ? null : stacks[i]!))
  const score = (p: readonly (number | null)[]) => { const a = at(p), calls = p.filter((i) => i !== null && i >= there).length, key = `${a.map((s) => (s ? `${s.t.id}*${s.n}` : '')).join()} ${calls}`; let v = known.get(key); if (v === undefined) { v = worth(a, enemy, rules, closed) - calls * CALL_UP; played += rules.length; known.set(key, v) } return v }
  // Where to start: strong bodies in front, shooters and helpers behind; then the same with other columns
  const strong = ranked.slice(0, seats), body = (i: number) => (stacks[i]!.t.ranged ? 0 : 1e6) + stacks[i]!.n * stacks[i]!.t.l
  const line = [...strong].sort((a, b) => body(b) - body(a)), front = line.slice(0, Math.min(open(0).length, Math.max(Math.ceil(line.length / 2), line.length - open(1).length, line.filter((i) => !stacks[i]!.t.ranged).length))), back = line.slice(front.length)
  const fill = (l: number[], turn: number, row: number) => { const r: (number | null)[] = Array(COLUMNS).fill(null), at = open(row); l.forEach((i, k) => { r[at[(k + turn) % at.length]!] = i }); return r }
  const starts = [[0, 0], [1, 2], [2, 1], [3, 3]].map(([a, b]) => [...fill(front, a!, 0), ...fill(back, b!, 1)])
  const used = (p: readonly (number | null)[]) => new Set(p.filter((i) => i !== null))
  /** Swaps two places, or takes someone from the reserve, as long as that helps. */
  const climb = (s: (number | null)[], reserve: boolean): { p: (number | null)[]; v: number } => {
    let p = s, v = score(p)
    for (let better = true; better;) {
      better = false
      let q = p, w = v
      for (let i = 0; i < PLACES; i++) for (let j = i + 1; j < PLACES; j++) { if (p[i] === p[j] || i === closed || j === closed) continue; const n = [...p]; n[i] = p[j]!; n[j] = p[i]!; const x = score(n); if (x > w + 1e-9) { w = x; q = n } }
      // Troops that wait in reserve: each of them in every place
      if (reserve) { const here = used(p); for (const k of pool) if (!here.has(k)) for (let i = 0; i < PLACES; i++) { if (i === closed) continue; const n = [...p]; n[i] = k; const x = score(n); if (x > w + 1e-9) { w = x; q = n } } }
      if (q !== p) { p = q; v = w; better = true }
    }
    return { p, v }
  }
  // The army as it is, in the order it was read: with a good army nothing has to change
  if (there < stacks.length && there >= Math.min(PLACES, stacks.length)) starts.unshift(Array.from({ length: PLACES }, (_, i) => (i < there && i !== closed ? i : null)))
  let best = { p: starts[0]!, v: -Infinity }
  for (const s of stacks.length > PLACES ? starts.slice(0, 2) : starts) { const r = climb(s, stacks.length > seats); if (r.v > best.v) best = r }
  // Who comes along was found with few guesses; where they stand is settled with all of them
  if (rules !== SEARCH) { rules = SEARCH; known.clear(); best = climb(best.p, false) }
  const army = at(best.p), chance = chanceOf(army, enemy)
  const first = enemy.flatMap((e, i) => { if (!e) return []; const c = chanceOf(army, enemy.map((x, k) => (k === i ? null : x)), SEARCH.concat(PROOF.slice(0, 26))); return [{ at: i, win: c.win, lost: c.lost }] }).sort((a, b) => b.win - a.win || a.lost - b.lost)
  return { army, from: best.p, chance, first, need: chance.win < SURE ? needed(army, enemy) : null, played: played + PROOF.length + first.length * 40 }
}
