import { PLACES, type Army, type Stack } from './fight.ts'
import type { Screen, Seen } from './screen.ts'
import { siegePlace, type Siege } from './siege.ts'
import type { Troop } from './troops.ts'

/** What is known about both armies: read from the screen, put right by the player. It is only kept in memory. */
export interface Cell { /** null: someone stands here, but it isn't sure who. */ id: string | null; n: number; /** Read clearly, or picked by the player. */ sure: boolean; /** The number wasn't clear: this many are left for it by the Power the game shows. */ near?: true; /** The player changed it: what the picture said there, null for nobody. */ hand?: { id: string | null; n: number } | null }
export interface Board {
  /** Row I from left to right, then row II. null: no enemy was read yet. */
  enemy: (Cell | null)[] | null; own: (Cell | null)[]; reserve: Cell[]
  /** Who waited in the reserve before the battlefield, where nobody can be called up from it. They count again for the next mission. */
  away?: Cell[]
  /** The Power the game shows for both. */
  shown: { enemy: number | null; own: number | null }
  /** Where the enemy was read: on the card of a mission, or on the battlefield. */
  met?: 'mission' | 'field'
  /** The battle needs a siege weapon. */
  siege?: Siege
  /** The strip on the map shows other troops than the army that is known: it has to be read again. */
  stale?: boolean
}
export const EMPTY: Board = { enemy: null, own: Array<null>(PLACES).fill(null), reserve: [], shown: { enemy: null, own: null } }
const cell = (s: Seen | null): Cell | null => s && { id: s.id, n: s.n, sure: s.sure }
const known = (c: Cell | null): c is Cell & { id: string } => !!c && !!c.id && c.n > 0

export type Troops = ReadonlyMap<string, Troop>
/** What a new picture changes. The enemy of a mission card is still there when the army window is read, and the other way round. */
export function join(old: Board, s: Screen, by: Troops): Board {
  const enemy = s.enemy?.map(cell) ?? null, own = s.own?.map(cell) ?? null
  /** Is this what the player has put right already? The picture says the same as then, or less than is known by now. */
  const still = (c: Cell | null, o: Cell | null | undefined): o is Cell => !!o && ((o.hand !== undefined && same(c, o.hand)) || (!!c && !c.sure && o.sure && (c.n === o.n || !c.n) && (!c.id || c.id === o.id)))
  /** An enemy only counts as the one from before if all of it does. The own troops are always the player's. */
  const fixed = (now: (Cell | null)[], was: (Cell | null)[] | null, whole: boolean) => (was && (!whole || now.every((c, i) => same(c, was[i]!) || still(c, was[i]))) ? now.map((c, i) => ((c || whole) && still(c, was[i]) ? was[i]! : c)) : now)
  const { away, stale: _, siege: before, ...rest } = old
  if (s.kind === 'mission') {
    // The own Power is from the last battlefield. Whoever fell there is missing in it now, or the army would count as larger than it is
    const mine = recount(old, s.strip ?? []), was = powerOf(old.own, by), now = powerOf(mine.own, by), power = old.shown.own === null || !was || was === now ? old.shown.own : old.shown.own * now / was
    const foes = settle(fixed(again(enemy!, old, s.power.enemy), old.enemy, true), s.power.enemy, by, s.enemy), siege = before?.hand && isSameEnemy(old, { ...EMPTY, enemy: foes }) ? before : s.siege
    return { ...rest, ...mine, reserve: away ?? old.reserve, enemy: foes, shown: { own: power, enemy: s.power.enemy }, met: 'mission', ...(siege ? { siege } : {}) }
  }
  // The map without a mission: whoever was fought last isn't the enemy any more
  if (s.kind === 'map') { const { met: _m, ...now } = rest, mine = settle(fixed(own!, old.own, false), s.power.own, by, s.own); return { ...now, own: mine, reserve: away ?? old.reserve, enemy: null, shown: { enemy: null, own: null } } }
  if (s.kind === 'army') return { ...rest, ...(before ? { siege: before } : {}), own: fixed(own!, old.own, false), reserve: s.reserve.map((r) => cell(r)!), shown: { ...old.shown, own: null } }
  // Nobody can be called up from the reserve on the battlefield
  // If the places weren't found, the enemy of the mission card is taken, but only if its Power is the one that is shown here
  const foes = enemy ? settle(fixed(enemy, old.enemy, true), s.power.enemy, by, s.enemy) : old.enemy && fit(old.enemy, s.power.enemy, by) === 'fits' ? old.enemy : null
  // What the player said holds until the siege weapon stands somewhere
  const known = !!foes && isSameEnemy(old, { ...EMPTY, enemy: foes }), siege = s.siege && s.siege.at !== null ? s.siege : known && before ? before : s.siege
  return { enemy: foes, ...(siege ? { siege } : {}), own: settle(fixed(own!, old.own, false), s.power.own, by, s.own), reserve: [], away: away ?? old.reserve, shown: { enemy: s.power.enemy, own: s.power.own }, met: 'field' }
}
/** The key was pressed again on the same mission: whoever was hidden this time, by a tooltip for example, is known from the last time. */
function again(now: (Cell | null)[], old: Board, power: number | null): (Cell | null)[] {
  const was = old.enemy
  if (!was || old.met !== 'mission' || power === null || old.shown.enemy !== power || now.some((c, i) => !c !== !was[i] || (c?.sure && was[i]?.sure && !same(c, was[i]!)))) return now
  return now.map((c, i) => (c && !c.sure && was[i]!.sure ? was[i]! : c))
}
/** The card of a mission leaves a part of the own army in sight. Who lost soldiers since then gets the new number; if somebody else stands there, the army has to be read again. */
function recount(old: Board, strip: readonly Seen[]): Pick<Board, 'own' | 'stale'> {
  const own = [...old.own], left = strip.filter((c) => c.sure && !own.some((o) => same(o, c)))
  let stale = !!old.stale
  if (own.some(Boolean)) for (const c of left) { const at = own.flatMap((o, i) => (o?.id === c.id ? [i] : [])); if (at.length === 1) own[at[0]!] = { id: c.id, n: c.n, sure: true }; else stale = true }
  return { own, ...(stale ? { stale } : {}) }
}

type Who = Pick<Cell, 'id' | 'n'> | null
const same = (a: Who, b: Who) => (!a && !b) || (!!a && !!b && a.id === b.id && a.n === b.n)
export const isSameEnemy = (a: Board, b: Board): boolean => !!a.enemy && !!b.enemy && a.enemy.every((c, i) => same(c, b.enemy![i]!))
/** Is it still the army that was planned with? Only what was read clearly counts. */
export const isSameArmy = (a: Board, b: Board): boolean => { const of = (x: Board) => [...x.own, ...x.reserve].filter((c) => c?.sure), all = of(b); return of(a).length === all.length && of(a).every((c) => all.some((o) => same(o, c))) }
/** The battle that was planned already, with some troops on the field by now: the same enemy, and nobody in the corner who wasn't there before. */
export function isSameBattle(old: Board, now: Board): boolean {
  if (!isSameEnemy(old, now)) return false
  const left = old.own.filter(Boolean)
  return now.own.filter(Boolean).every((c) => { const i = left.findIndex((o) => same(o, c)); if (i < 0) return false; left.splice(i, 1); return true })
}

const stackOf = (c: Cell | null, by: Troops): Stack | null => { const t = known(c) && by.get(c.id); return t ? { t, n: c!.n } : null }
export const powerOf = (cells: readonly (Cell | null)[], by: Troops): number => cells.reduce((a, c) => { const s = stackOf(c, by); return a + (s ? s.n * s.t.p : 0) }, 0)
/**
 * If the troops add up to exactly the Power the game shows, every number was read right, also the ones that weren't clear. If they don't, the unclear
 * ones are put right so that they do. With a single unclear number that is certain; with more of them it can be a coincidence, so they keep their question mark.
 */
function settle(cells: (Cell | null)[], shown: number | null, by: Troops, read: readonly (Seen | null)[] | null): (Cell | null)[] {
  if (shown === null) return cells
  if (!cells.every((c) => !c || !!stackOf(c, by))) return shareOut(cells, shown, by)
  const certain = (l: (Cell | null)[]) => l.map((c) => (c && !c.sure ? { ...c, sure: true } : c)), near = (l: (Cell | null)[]) => l.map((c): Cell | null => (c && !c.sure ? { ...c, near: true } : c)), off = shown - powerOf(cells, by), vague = cells.filter((c) => c && !c.sure).length
  if (Math.abs(off) <= 1) return certain(cells)
  if (vague === 1) {
    const i = cells.findIndex((c) => c && !c.sure), c = cells[i]!, p = by.get(c.id!)!.p, n = c.n + Math.round(off / p)
    // It has to have something to do with what was read
    if (n > 0 && Math.abs(off - (n - c.n) * p) <= 1 && inCommon(String(c.n), String(n)) * 2 >= String(n).length) return certain(cells.map((x, k) => (k === i ? { ...c, n } : x)))
  }
  const right = explain(cells, off, by, read)
  return right ? near(right) : shareOut(cells, shown, by)
}
/** How many digits two numbers have in common, in the same order. */
function inCommon(a: string, b: string): number {
  let row = Array<number>(b.length + 1).fill(0)
  for (const x of a) row = row.reduce<number[]>((r, up, k) => [...r, k === 0 ? 0 : x === b[k - 1] ? row[k - 1]! + 1 : Math.max(up, r[k - 1]!)], [])
  return row[b.length]!
}
/** How much likelier one explanation has to be than the next one. */
const LIKELIER = 0.06
/** The Power says that something was read wrong. Up to three of the unclear numbers are swapped for what else they could be: if the sum is right then, and nothing as likely gives the same, that is probably what stands there. */
function explain(cells: (Cell | null)[], off: number, by: Troops, read: readonly (Seen | null)[] | null): (Cell | null)[] | null {
  const swaps = cells.flatMap((c, i) => { const s = read?.[i]; return c && !c.sure && s?.or && s.id === c.id && s.n === c.n ? s.or.map((o) => ({ i, n: o.n, cost: o.cost, by: (o.n - c.n) * by.get(c.id!)!.p })) : [] })
  let ways: { cost: number; of: typeof swaps }[] = []
  const go = (from: number, of: typeof swaps, left: number, cost: number) => {
    if (of.length && Math.abs(left) <= 1) { ways.push({ cost, of }); return }
    if (of.length < 3) for (let k = from; k < swaps.length; k++) { const s = swaps[k]!; if (s.i !== of.at(-1)?.i) go(k + 1, [...of, s], left - s.by, cost + s.cost) }
  }
  go(0, [], off, 0)
  ways = ways.sort((a, b) => a.cost - b.cost)
  return ways[0] && (!ways[1] || ways[1].cost >= ways[0].cost + LIKELIER) ? cells.map((c, i) => { const s = ways[0]!.of.find((x) => x.i === i); return s ? { ...c!, n: s.n } : c }) : null
}
/** Everybody is known, but some numbers weren't clear: they share the Power that the others leave, the way they were read. Good enough to plan with; the numbers keep their question mark. */
function shareOut(cells: (Cell | null)[], shown: number, by: Troops): (Cell | null)[] {
  const all = cells.filter((c) => c !== null), vague = all.filter((c) => !c.sure), power = (c: Cell) => by.get(c.id ?? '')?.p ?? 0
  if (!vague.length || all.some((c) => !power(c) || (c.sure && c.n < 1))) return cells
  const typical = shown / all.length, part = (c: Cell) => (c.n > 0 ? c.n * power(c) : typical), left = shown - all.reduce((a, c) => a + (c.sure ? c.n * power(c) : 0), 0), k = left / vague.reduce((a, c) => a + part(c), 0)
  // Further off than this, somebody else must be wrong too
  return k < 0.4 || k > 2.5 ? cells : cells.map((c) => (c && !c.sure ? { ...c, n: Math.max(1, Math.round(part(c) * k / power(c))), near: true } : c))
}
/** The Power that is shown next to what the troops add up to. more: what is shown is up to twice as much, which is what Veterans and Elites do. */
export type Fit = 'fits' | 'more' | 'off' | 'unknown'
export function fit(cells: readonly (Cell | null)[], shown: number | null, by: Troops): Fit {
  if (shown === null || cells.some((c) => c && !known(c))) return 'unknown'
  const sum = powerOf(cells, by), near = Math.max(2, sum * 0.004) + cells.reduce((a, c) => a + (c?.near ? by.get(c.id!)!.p / 2 : 0), 0)
  return Math.abs(shown - sum) <= near ? 'fits' : shown > sum && shown <= sum * 2 + near ? 'more' : 'off'
}

export interface Task {
  stacks: Stack[]; /** Where each of them is: on the place with this number, or, from 8 on, in the reserve. */ from: number[]; enemy: Army
  /** What keeps the numbers from being right. odd: someone does something the app doesn't know. */
  own: Fit; foe: Fit; odd: string[]
  /** Own stacks that weren't recognized. They aren't in the plan. */
  left: number
  /** How many of the stacks are in the army already. The others wait in the reserve. */
  there: number
  /** The place that stays free for the siege weapon. */
  closed: number | null
}
/** What to change in the army window: who goes out, and who comes in for them. Places of the board; out can be an empty place, null if there is none. */
export interface Change { out: number | null; in: number }
export function changesOf(b: Board, from: readonly (number | null)[]): Change[] {
  const coming = from.filter((i): i is number => i !== null && i >= PLACES), going = b.own.flatMap((c, i) => (c && !from.includes(i) ? [i] : [])), empty = b.own.flatMap((c, i) => (c ? [] : [i]))
  // Nobody has to go while a place is empty, and somebody the app doesn't know goes last
  const at = [...empty, ...going.sort((x, y) => Number(!b.own[x]!.id) - Number(!b.own[y]!.id))]
  return coming.map((i, k) => ({ in: i, out: at[k] ?? null }))
}
/** Everything the planner needs. null: an enemy isn't sure, or somebody is missing. Then there is no plan: one against the wrong enemy is worse than none. */
export function taskOf(b: Board, by: Troops): Task | null {
  if (!b.enemy || !b.enemy.some(Boolean) || b.enemy.some((c) => c && (!known(c) || !(c.sure || c.near) || !by.has(c.id)))) return null
  const all = [...b.own, ...b.reserve], from = all.flatMap((c, i) => (stackOf(c, by) ? [i] : []))
  if (!from.length) return null
  const own = fit(b.own, b.shown.own, by), foe = fit(b.enemy, b.shown.enemy, by)
  // Veterans and Elites have more Power; how much more they live and hit isn't told, so the army is counted as that much larger
  const more = (f: Fit, shown: number | null, cells: readonly (Cell | null)[]) => (f === 'more' ? shown! / powerOf(cells, by) : 1), up = (s: Stack | null, k: number) => s && { t: s.t, n: s.n * k }
  const enemy = b.enemy.map((c) => up(stackOf(c, by), more(foe, b.shown.enemy, b.enemy!))), k = more(own, b.shown.own, b.own), stacks = from.map((i) => up(stackOf(all[i]!, by), i < PLACES ? k : 1)!)
  return { stacks, from, enemy, own, foe, odd: [...new Set([...stacks, ...enemy].flatMap((s) => (s?.t.odd?.length ? [s.t.n] : [])))], left: all.filter((c) => c && !stackOf(c, by)).length, there: from.filter((i) => i < PLACES).length, closed: siegePlace(b.siege) }
}
/** The chance as it may be shown: in steps of five, never 0 and never 100, because it only counts guesses. */
export const steps = (p: number): number => Math.min(95, Math.max(5, Math.round(p * 20) * 5))

/** Which own card or place the player clicked in the game, null if it was none of them. The labels stay either way. */
export function afterPlacing(x: number, y: number, spots: readonly { x: number; y: number; w: number; h: number }[]): number | null {
  const at = spots.findIndex((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h)
  return at < 0 ? null : at
}
