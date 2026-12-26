import { ALL, NEAR, OUT, colOf, fits, gap, isOpen, read, rowOf, type View } from './board.ts'
import { isVault, type RoomId } from './rooms.ts'

/**
 * Where the cards go. rush: the shortest way to the Architect, then the Royal Access Chamber next to the road, then Atziri. money: rooms whose device is
 * worth something at tier III. smithy: a Smithy as high as it gets. vaults: the shortest way to the vaults that wait away from the road. The rules of thumb are from guides and from looking at the game, not from its data.
 */
export type Goal = 'rush' | 'money' | 'smithy' | 'vaults'
/** Price of an item in Exalted; null: none is known. */
export type PriceOf = (name: string) => number | null
/** One thing a card brings or costs; the words are in the page. */
export type Point = { t: 'closer'; to: Aim; left: number } | { t: 'reached' | 'longer'; to: Aim } | { t: 'bait' | 'keyroad' | 'keynear' | 'clear' | 'onroad' | 'waste' | 'ends' | 'stays' | 'used' | 'away' } | { t: 'power' | 'keyfar'; left: number } | { t: 'lost'; k: RoomId }
export interface Up { i: number; was: RoomId; k: RoomId; from: number; to: number }
export interface Effect { i: number; k: RoomId; after: View; own: number; /** What it raises, or turns into another room. */ ups: Up[]; gains: Point[]; costs: Point[]; score: number }
export interface Aim { cell: number; what: 'key' | 'architect' | 'atziri' | 'vault'; /** Which vault. */ k?: RoomId }

/** Where the way has to go, the next one first. With the Royal Access Chamber laid it is that and Atziri, without it the Architect who gives it. */
export function aims(v: View, goal: Goal = 'rush'): Aim[] {
  if (goal === 'vaults') return ALL.flatMap((i): Aim[] => { const k = v.board[i]; return k && isVault(v.rooms[k]) && !v.rooms[k].biome ? [{ cell: i, what: 'vault', k }] : [] }).sort((a, b) => gap(v, a.cell) - gap(v, b.cell))
  const key = v.board.indexOf('key'), boss = v.board.indexOf('architect'), end: Aim = { cell: OUT, what: 'atziri' }
  return key >= 0 ? [{ cell: key, what: 'key' }, end] : boss >= 0 ? [{ cell: boss, what: 'architect' }, end] : [end]
}
/** What a room is worth at tier III while no price is known, only to put them in order; and how much an effect alone counts. */
const ROUGH: Partial<Record<RoomId, number>> = { corruption: 300, sacrificial: 250, alchemy: 200, thaumaturge: 150, smithy: 150 }, SMALL = [1, 3, 7, 9]
const SMITHY: Partial<Record<RoomId, number[]>> = { smithy: [20, 80, 260, 280], golem: [10, 25, 40, 45], generator: [15, 25, 35, 35] }
function worthOf(v: View, i: number, goal: Goal, price: PriceOf): number {
  const k = v.kind[i], t = v.tier[i]!
  if (!k || k === 'path' || v.rooms[k].one) return 0
  if (goal === 'smithy') return (SMITHY[k] ?? SMALL)[t - 1]!
  const like = v.rooms[k].like, p = (like && price(like)) || (ROUGH[k] ?? 0)
  return SMALL[t - 1]! + (t >= 3 ? p : t === 2 ? p * 0.12 : 0)
}
const total = (v: View, goal: Goal, price: PriceOf): number => { let s = 0; for (const i of v.inside) s += worthOf(v, i, goal, price); return s }
/** There are fewer places than rooms on the console: which vault goes first, as guides put them. */
const FIRST: Partial<Record<RoomId, number>> = { gem: 5, currency: 4, unique: 3, augment: 2, tablet: 1 }
const turn = (v: View, k: RoomId, goal: Goal) => (k === 'key' ? (goal === 'rush' ? 9 : -0.5) : v.rooms[k].biome ? -1 : FIRST[k] ?? 0)
const steps = (a: number, b: number) => (a === b ? 0 : Math.max(-9, Math.min(9, a - b))), apart = (a: number, b: number) => Math.abs(colOf(a) - colOf(b)) + Math.abs(rowOf(a) - rowOf(b))

/** What putting k on i does. rest: the other cards in the hand; exits: the open sides of a Path, if they are known. */
export function effect(v: View, i: number, k: RoomId, rest: readonly RoomId[], goal: Goal, price: PriceOf, exits?: number): Effect {
  const b = [...v.board]; b[i] = k
  const w = read(v.rooms, b, v.more, exits === undefined ? v.exits : { ...v.exits, [i]: exits }, v.open), ups: Up[] = [], gains: Point[] = [], costs: Point[] = []
  for (const j of ALL) if (j !== i && v.board[j] && (w.tier[j]! > v.tier[j]! || w.kind[j] !== v.kind[j])) ups.push({ i: j, was: v.kind[j]!, k: w.kind[j]!, from: v.tier[j]!, to: w.tier[j]! })
  const out = (score: number): Effect => ({ i, k, after: w, own: w.tier[i]!, ups, gains, costs, score })
  if (k === 'key') {
    const far = Math.min(99, ...NEAR[i]!.filter((j) => v.board[j] === 'path' && v.inside.has(j)).map((j) => apart(j, OUT)))
    if (far < 99) gains.push({ t: 'keyroad' }); else costs.push({ t: 'keyfar', left: gap(v, i) - 1 })
    if (far < 3) gains.push({ t: 'keynear' })
    // Without it there is no Atziri: for her it goes before every vault
    return out((goal === 'rush' ? 300 : 0) + (far < 99 ? 100 - far * 10 : -apart(i, OUT) - Math.min(20, gap(v, i)) * 10))
  }
  // Nobody wrote down what these do for a run: last of all, and out of the way of the road and the others
  if (v.rooms[k].biome) return out(Math.min(20, gap(v, i)) * 0.1)
  if (isVault(v.rooms[k])) {
    // Connected ones are gone after the run, the others stay when the temple closes
    const far = gap(v, i)
    if (w.inside.has(i)) costs.push({ t: 'used' }); else gains.push({ t: 'stays' })
    return out((w.inside.has(i) ? 0 : 60 - Math.min(20, Math.abs(far - 2)) * 6) + (FIRST[k] ?? 0) + (colOf(i) - rowOf(i)) * 0.01)
  }
  if (goal === 'rush' || goal === 'vaults') {
    const list = aims(v, goal).map((a) => ({ ...a, was: gap(v, a.cell), now: gap(w, a.cell) })), next = list.find((a) => a.was > 0), step = next ? steps(next.was, next.now) : 0
    const side = list.filter((a) => a !== next).reduce((s, a) => s + steps(a.was, a.now), 0), onWay = step > 0 || (side > 0 && k === 'path')
    if (next && step > 0) gains.push(next.now ? { t: 'closer', to: next, left: next.now } : { t: 'reached', to: next })
    for (const a of list) if (a !== next && a.now < a.was && (goal === 'rush' || !a.now)) gains.push(a.now ? { t: 'closer', to: a, left: a.now } : { t: 'reached', to: a })
    for (const a of list) if (a.now > a.was && (goal === 'rush' || a === next)) costs.push({ t: 'longer', to: a })
    if (step > 0 && k !== 'path') costs.push({ t: 'clear' })
    // The way goes on through the open sides
    const away = step > 0 && exits !== undefined && !!next && !NEAR[i]!.some((j) => isOpen(w.exits, i, j) && apart(j, next.cell) < apart(i, next.cell))
    if (away) costs.push({ t: 'away' })
    const off = Math.min(9, ...ALL.filter((j) => v.board[j] === 'path' && v.inside.has(j)).map((j) => apart(i, j)))
    if (!onWay && k === 'path') costs.push({ t: 'waste' })
    if (!onWay && k !== 'path') { if (off > 1) gains.push({ t: 'bait' }); if (off < 2) costs.push({ t: 'onroad' }) }
    return out(step * 100 + side * (goal === 'rush' ? 30 : 8) - (away ? 45 : 0) - (step > 0 && k !== 'path' ? 25 : 0) + (onWay ? 0 : k === 'path' ? -30 : Math.min(off, 4) * 3) + Math.min(6, (total(w, 'money', price) - total(v, 'money', price)) * 0.2))
  }
  const needs = (r: RoomId) => v.rooms[r].power > 0, spots = (x: View) => { let n = 0; for (const j of x.lit) if (!x.board[j]) n++; return n }
  const lost = [...new Set(rest)].filter((r) => r !== 'path' && ALL.some((j) => fits(v, j, r)) && !ALL.some((j) => fits(w, j, r))), took = v.lit.has(i) && !needs(k) && k !== 'path' && rest.some(needs)
  if (took) costs.push({ t: 'power', left: spots(w) })
  for (const r of lost) costs.push({ t: 'lost', k: r })
  const ends = k !== 'path' && w.adj[i]!.filter((j) => w.inside.has(j)).length < 2
  if (ends) costs.push({ t: 'ends' })
  return out(total(w, goal, price) - total(v, goal, price) - (took ? 14 : 0) - (ends ? 0.5 : 0) - lost.length * 10 + (k === 'path' ? (spots(w) - spots(v)) * 2 : 0))
}
/** Every place for a card, the best first. */
export function places(v: View, k: RoomId, rest: readonly RoomId[], goal: Goal, price: PriceOf, exits?: number): Effect[] {
  return ALL.filter((i) => fits(v, i, k, exits) && (!v.rooms[k].free || !v.open || v.open.includes(i))).map((i) => effect(v, i, k, rest, goal, price, exits)).sort((a, b) => b.score - a.score)
}

/** A card of the hand: which one it is, and the open sides of a Path. */
export interface Held { k: RoomId; n: number; exits?: number }
export interface Step extends Held { i: number }
interface Beam { v: View; left: Held[]; steps: Step[]; s: number }
/** In which order and where the hand goes: after each card the best few boards are kept. */
export function plan(v: View, hand: readonly Held[], goal: Goal, price: PriceOf, wide = 40): Step[] {
  let beams: Beam[] = [{ v, left: [...hand], steps: [], s: 0 }], best = beams[0]!
  while (beams.length) {
    const next: Beam[] = []
    for (const b of beams) {
      // The console's rooms don't change each other: one fixed order for them is enough
      const free = b.left.filter((x) => v.rooms[x.k].free).sort((x, y) => turn(v, y.k, goal) - turn(v, x.k, goal))[0]
      for (const c of b.left.filter((x, n) => (v.rooms[x.k].free ? x === free : b.left.findIndex((y) => y.k === x.k && y.exits === x.exits) === n))) {
        const left = b.left.filter((x) => x !== c)
        for (const e of places(b.v, c.k, left.map((x) => x.k), goal, price, c.exits).slice(0, 5)) next.push({ v: e.after, left, steps: [...b.steps, { ...c, i: e.i }], s: b.s + e.score * (1 - b.steps.length * 0.002) })
      }
    }
    const seen = new Set<string>()
    beams = next.sort((a, b) => b.s - a.s).filter((b) => { const id = `${b.v.board.join()} ${JSON.stringify(b.v.exits)}`; return seen.has(id) ? false : (seen.add(id), true) }).slice(0, wide)
    if (beams[0]) best = beams[0]
  }
  return goal === 'rush' || goal === 'vaults' ? wayFirst(v, best.steps, goal) : best.steps
}
/** The same places in another order: what brings the next aim closer is laid first, in case the player stops halfway. */
function wayFirst(v: View, steps: readonly Step[], goal: Goal): Step[] {
  const left = [...steps], out: Step[] = []
  let w = v
  while (left.length) {
    const can = left.filter((s) => fits(w, s.i, s.k, s.exits)), next = aims(w, goal).find((a) => gap(w, a.cell) > 0)
    if (!can.length) return [...steps]
    const after = (s: Step) => effect(w, s.i, s.k, [], goal, () => null, s.exits).after, s = can.find((c) => c.k === 'key') ?? (next && can.map((c) => ({ c, d: gap(after(c), next.cell) })).filter((x) => x.d < gap(w, next.cell)).sort((a, b) => a.d - b.d)[0]?.c) ?? can[0]!
    w = after(s); out.push(s); left.splice(left.indexOf(s), 1)
  }
  return out
}

