import type { Room, RoomId, Rooms } from './rooms.ts'

/**
 * The board of the temple: 9 x 9 places. Column A to I, row 1 to 9, as one number from 0 to 80. The way in lies outside of E9, Atziri outside of E1.
 */
export type Board = readonly (RoomId | null)[]
/** Place -> how many tiers a room stands above (or below) what its neighbours give: a medallion, a Spymaster killed elsewhere. It can't be worked out, only seen. */
export type More = Readonly<Record<number, number>>
/** Paths go only through some of their sides. Place -> a bit for each open one, in the order of SIDES; nothing is known about the others. */
export type Exits = Readonly<Record<number, number>>
/** From a place to its neighbours. On the screen: up right, down right, down left, up left. */
export const SIDES = [-9, 1, 9, -1] as const
export const SIZE = 9, PLACES = 81, IN = 76, OUT = 4
export const ALL: readonly number[] = Array.from({ length: PLACES }, (_, i) => i)
export const colOf = (i: number): number => i % SIZE, rowOf = (i: number): number => Math.floor(i / SIZE)
export const at = (s: string): number => s.charCodeAt(0) - 65 + SIZE * (Number(s[1]) - 1)
export const placeName = (i: number): string => 'ABCDEFGHI'[colOf(i)]! + (rowOf(i) + 1)
export const NEAR: readonly (readonly number[])[] = ALL.map((i) => [i >= SIZE ? i - SIZE : -1, colOf(i) < SIZE - 1 ? i + 1 : -1, i < PLACES - SIZE ? i + SIZE : -1, colOf(i) ? i - 1 : -1].filter((j) => j >= 0))
/** Is the road at i open towards its neighbour j? Yes, if nobody knows. */
export const isOpen = (exits: Exits, i: number, j: number): boolean => { const e = exits[i]; return e === undefined || !!(e >> SIDES.indexOf((j - i) as typeof SIDES[number]) & 1) }
/** A new temple: only the first step behind the way in. */
export const FRESH: Board = ALL.map((i) => (i === IN ? 'path' : null))

const fitsBeside = (a: Room, b: RoomId): boolean => !!a.by[b] || !!a.turns[b] || a.beside.includes(b)
/** Do two neighbours hang together? */
export const linked = (rooms: Rooms, a: RoomId, b: RoomId): boolean => a === 'path' || b === 'path' || !!rooms[a].free || !!rooms[b].free || fitsBeside(rooms[a], b) || fitsBeside(rooms[b], a)

export interface View {
  rooms: Rooms; board: Board; more: More; exits: Exits; /** What stands there now: a Garrison next to a Spymaster is a Legion Barracks. */ kind: Board
  /** The neighbours a room hangs together with. */ adj: readonly (readonly number[])[]; /** Everything that can be reached from the way in. */ inside: ReadonlySet<number>; tier: readonly number[]; /** Places a Generator reaches. */ lit: ReadonlySet<number>
  /** Where the game takes a room from the Architect's console: the few places it lights up, three in the pictures there are. Only these are proposed, but one of them can have been missed. null: nobody has seen them yet. */ open: readonly number[] | null
}
/** How many tiers the neighbours add. Where the game lists three of a kind, the second and the third raise it (poe2wiki: two for tier II, three for tier III). */
function raised(r: Room, count: (k: RoomId) => number): number {
  let n = 0, group = 0
  for (const [k, most] of Object.entries(r.by) as [RoomId, number][]) if (most > 2) group += count(k); else n += Math.min(most, count(k))
  return n + Math.max(0, Math.min(3, group) - 1)
}
/** Neighbours and power raise a room to III, only a medallion or something like it to IV. */
const MOST = 3
export function read(rooms: Rooms, board: Board, more: More = {}, exits: Exits = {}, open: View['open'] = null): View {
  /** Two roads side by side with a wall on both sides. */
  const isWalled = (i: number, j: number) => board[i] === 'path' && board[j] === 'path' && !isOpen(exits, i, j) && !isOpen(exits, j, i)
  const kind = board.map((k, i) => { const to = k && rooms[k].turns; if (!to) return k; const by = NEAR[i]!.find((j) => board[j] && to[board[j]!]); return by === undefined ? k : to[board[by]!]! })
  const adj = board.map((k, i) => (k ? NEAR[i]!.filter((j) => board[j] && !isWalled(i, j) && (linked(rooms, k, board[j]!) || linked(rooms, kind[i]!, kind[j]!))) : []))
  const inside = new Set<number>(board[IN] ? [IN] : [])
  for (const i of inside) for (const j of adj[i]!) inside.add(j)
  const plain = (i: number): number => 1 + raised(rooms[kind[i]!], (k) => NEAR[i]!.filter((j) => kind[j] === k).length)
  const tierOf = (i: number, extra: number): number => { const k = kind[i]; return !k ? 0 : rooms[k].one || k === 'path' ? 1 : Math.max(1, Math.min(4, Math.min(MOST, plain(i) + extra) + (more[i] ?? 0))) }
  const tier = ALL.map((i) => tierOf(i, 0)), power = new Array<number>(PLACES).fill(0), lit = new Set<number>()
  // A Generator reaches over Paths only; the last step may be a room
  for (const i of ALL) {
    if (kind[i] !== 'generator' || !inside.has(i)) continue
    const far = new Map([[i, 0]]), reach = rooms.generator.fx[tier[i]! - 1] ?? 3
    for (const [j, d] of far) if (d < reach && (j === i || board[j] === 'path')) for (const x of NEAR[j]!) if (!far.has(x) && (j !== i || board[x] === 'path')) far.set(x, d + 1)
    far.delete(i)
    for (const j of far.keys()) { lit.add(j); if (kind[j] && rooms[kind[j]!].power) power[j]!++ }
  }
  for (const i of ALL) if (power[i]) tier[i] = tierOf(i, Math.min(rooms[kind[i]!].power, power[i]!))
  return { rooms, board, more, exits, kind, adj, inside, tier, lit, open }
}
/** The game says at which tier a room is: what of it doesn't come from the neighbours. seen: place -> tier. */
export function moreOf(rooms: Rooms, board: Board, seen: readonly number[], exits: Exits = {}): More {
  let more: Record<number, number> = {}
  // A Generator that stands higher reaches further, which raises others
  for (let n = 0; n < 4; n++) {
    const v = read(rooms, board, more, exits), next = { ...more }
    let same = true
    for (const i of ALL) { const k = v.kind[i], t = seen[i]; if (!k || !t || k === 'path' || rooms[k].one || v.tier[i] === t) continue; same = false; next[i] = (more[i] ?? 0) + t - v.tier[i]! }
    if (same) break
    more = next
  }
  return more
}
/** May this card go there, as far as the rules are known? exits: the open sides of a Path, if they are known. */
export function fits(v: View, i: number, k: RoomId, exits?: number): boolean {
  const { rooms, board } = v
  if (board[i] || (rooms[k].once && board.includes(k))) return false
  if (rooms[k].free) return true // the game offers a few places only, other ones each time: see View.open
  // A Path goes only next to a Path, and an open side of its own has to face it. Whether that one is open there too doesn't matter
  if (k === 'path') return i === IN || NEAR[i]!.some((j) => board[j] === 'path' && v.inside.has(j) && isOpen(exits === undefined ? {} : { [i]: exits }, i, j))
  return i === IN || NEAR[i]!.some((j) => v.inside.has(j) && !rooms[board[j]!].free && (linked(rooms, k, board[j]!) || linked(rooms, k, v.kind[j]!)) && (k !== 'golem' || board[j] !== 'smithy' || !NEAR[j]!.some((x) => board[x] === 'golem')))
}
const known = new WeakMap<View, number[]>()
/** Place -> how many places still have to be filled until it hangs on the way in, itself included if it is empty. 0: it does. Infinity: there is no way. */
export function gaps(v: View): readonly number[] {
  const had = known.get(v)
  if (had) return had
  const far = new Array<number>(PLACES).fill(Infinity), todo: number[] = []
  for (const i of v.inside) { far[i] = 0; if (v.board[i] === 'path') todo.push(i) } // a way is made of Paths, and those go only next to a Path
  if (!v.board[IN]) { todo.push(IN); far[IN] = 1 }
  for (let n = 0; n < todo.length; n++) {
    const i = todo[n]!
    for (const j of NEAR[i]!) {
      const d = far[i]! + (v.board[j] ? 0 : 1)
      if (d < far[j]!) { far[j] = d; if (!v.board[j]) todo.push(j) }
    }
  }
  known.set(v, far)
  return far
}
export const gap = (v: View, to: number): number => gaps(v)[to]!
