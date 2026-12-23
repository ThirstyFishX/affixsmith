import { PLACES, type Army, type Stack } from './fight.ts'
import type { Screen, Seen } from './screen.ts'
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
  const { away, stale: _, ...rest } = old
  if (s.kind === 'mission') {
    // The own Power is from the last battlefield. Whoever fell there is missing in it now, or the army would count as larger than it is
    const mine = recount(old, s.strip ?? []), was = powerOf(old.own, by), now = powerOf(mine.own, by), power = old.shown.own === null || !was || was === now ? old.shown.own : old.shown.own * now / was
    return { ...rest, ...mine, reserve: away ?? old.reserve, enemy: settle(fixed(enemy!, old.enemy, true), s.power.enemy, by), shown: { own: power, enemy: s.power.enemy }, met: 'mission' }
  }
  // The map without a mission: whoever was fought last isn't the enemy any more
  if (s.kind === 'map') { const { met: _m, ...now } = rest, mine = settle(fixed(own!, old.own, false), s.power.own, by); return { ...now, own: mine, reserve: away ?? old.reserve, enemy: null, shown: { enemy: null, own: null } } }
  if (s.kind === 'army') return { ...rest, own: fixed(own!, old.own, false), reserve: s.reserve.map((r) => cell(r)!), shown: { ...old.shown, own: null } }
  // Nobody can be called up from the reserve on the battlefield
  // If the places weren't found, the enemy of the mission card is taken, but only if its Power is the one that is shown here
  return { enemy: enemy ? settle(fixed(enemy, old.enemy, true), s.power.enemy, by) : old.enemy && fit(old.enemy, s.power.enemy, by) === 'fits' ? old.enemy : null, own: settle(fixed(own!, old.own, false), s.power.own, by), reserve: [], away: away ?? old.reserve, shown: { enemy: s.power.enemy, own: s.power.own }, met: 'field' }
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
 * If the troops add up to exactly the Power the game shows, every number was read right, also the ones that weren't clear. If they don't, and a single
 * digit of a single unclear number explains it, that digit is put right. There has to be only one such way.
 */
function settle(cells: (Cell | null)[], shown: number | null, by: Troops): (Cell | null)[] {
  if (shown === null) return cells
  if (!cells.every((c) => !c || !!stackOf(c, by))) return shareOut(cells, shown, by)
  const certain = (l: (Cell | null)[]) => l.map((c) => (c && !c.sure ? { ...c, sure: true } : c)), off = shown - powerOf(cells, by)
  if (Math.abs(off) <= 1) return certain(cells)
  const ways = cells.flatMap((c, i) => {
    if (!c || c.sure) return []
    const p = by.get(c.id!)!.p, n = c.n + Math.round(off / p), was = String(c.n), now = String(n)
    return n > 0 && Math.abs(off - (n - c.n) * p) <= 1 && now.length === was.length && [...now].filter((d, k) => d !== was[k]).length === 1 ? [cells.map((x, k) => (k === i ? { ...c, n } : x))] : []
  })
  return ways.length === 1 ? certain(ways[0]!) : shareOut(cells, shown, by)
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
  return { stacks, from, enemy, own, foe, odd: [...new Set([...stacks, ...enemy].flatMap((s) => (s?.t.odd?.length ? [s.t.n] : [])))], left: all.filter((c) => c && !stackOf(c, by)).length, there: from.filter((i) => i < PLACES).length }
}
/** The chance as it may be shown: in steps of five, never 0 and never 100, because it only counts guesses. */
export const steps = (p: number): number => Math.min(95, Math.max(5, Math.round(p * 20) * 5))

/** Which own card or place the player clicked in the game, null if it was none of them. The labels stay either way. */
export function afterPlacing(x: number, y: number, spots: readonly { x: number; y: number; w: number; h: number }[]): number | null {
  const at = spots.findIndex((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h)
  return at < 0 ? null : at
}
