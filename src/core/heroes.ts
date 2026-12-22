import { FIRST, LOGIN, keyOf, placeOf, type Event, type Trail } from './guide.ts'
import type { Guide, GuideArea } from './types.ts'

/**
 * Tells the player's characters apart and remembers how far each one is. The log doesn't say which character is played, and the names in it are
 * left alone. But the game writes a line when it logs in, which it also does after the character selection, and a character comes back
 * where it was last, or else in the town or hideout it was in last. A new one starts in the first area. If that goes wrong, the player can switch by hand.
 */
export interface Hero {
  /** When it was first seen. */ id: string
  /** The log had its first area, so nothing about it is missing. */ whole: boolean
  /** Areas it has been to, the latest one last. */ seen: string[]
  /** Every area it entered, in order, as long as the guide was running (Guide.order). Missing before 0.25: then seen stands in. */ trail?: string[]
  /** Passive points that arrived (Guide.points), and how many in all. */ got: string[]; sum: number
  /** Where it is, or was last; "" is any place outside the campaign. */ at: string
  /** The town it was in last, or "" if it was outside the campaign after that. Missing before 0.26.1. */ home?: string
  /** Steps ticked by hand. */ ticks: string[]
  /** Steps counted as done, because the guide wasn't running then and can't know (leave). */ past: string[]
  /** The same for areas the player left in that time, but hasn't gone past yet. */ left: string[]
}
export interface Book {
  /** The one being played is the last. */ heroes: Hero[]
  /** The game has logged in and no area has come since. */ login: boolean
  /** When the player came to where they are now. */ visit: string
  /** The last thing that was written down: when, and what came in that second. */ last: string; same: string[]
  /** Since the last login: what came, in order (instead of the time only whether that was before the guide was on), and how far the one it was written down for had been; null: somebody new, who is in born. If it was somebody else, swap moves it. */ turn?: { was: Hero | null; born: string | null; events: Event[] }
}
export const EMPTY: Book = { heroes: [], login: false, visit: '', last: '', same: [] }
/** Enough for anybody; the one that wasn't played for longest goes first. */
const MOST = 24
/** Areas kept in a character's trail: the whole campaign takes some 150, with trips to sell some more. */
const TRAIL = 800

const blank = (id: string, whole: boolean): Hero => ({ id, whole, seen: [], trail: [], got: [], sum: 0, at: '', ticks: [], past: [], left: [] })
/** The stops ahead that a character can be at after a login, besides the other areas of its act. The connection may be lost while the next area loads, and then the log has nothing about it. */
const AHEAD = 3

/** What stands for the time in Book.turn: before the guide was turned on, and after. Both compare with a real time the way they should. */
const EARLY = '', LATE = '~'

/** Writes down what is new in the log. start: when the guide was turned on; what happened before that happened without it. is: who it is, if the player said so. */
export function record(g: Guide, book: Book, events: readonly Event[], start: string, is?: string): Book {
  const news = events.filter(([at, what]) => at > book.last || (at === book.last && !book.same.includes(what)))
  if (!news.length) return book
  const b = structuredClone(book), index = new Map(g.areas.map((a, i) => [a.id, i])), area = (id: string): GuideArea | undefined => g.areas[index.get(id) ?? -1], act = (id: string) => area(id)?.act ?? 0
  const reach = (h: Hero) => Math.max(0, ...h.seen.map(act)), before = events.slice(0, events.length - news.length), playing = b.heroes.at(-1)
  // Written down before 0.26.1: the log still has where the one being played was at home last
  if (playing && playing.home === undefined && !is) { const e = before.slice(before.findLastIndex((x) => x[1] === LOGIN) + 1).findLast((x) => !x[1] || area(g.same[x[1]] ?? x[1])?.town); if (e) playing.home = g.same[e[1]] ?? e[1] }
  /** Whose turn it is, now that somebody is in this area. */
  const whose = (id: string): Hero | undefined => {
    const now = b.heroes.at(-1), others = b.heroes.slice(0, -1).reverse()
    if (is) return now
    if (id === FIRST) return [now, ...others].find((h) => h?.whole && h.seen.length === 1 && h.at === FIRST) // nobody comes back to the first area later on
    if (b.login) {
      // The one who was playing comes first: a lost connection is far more common than another character, and that one may be waiting in the same town
      const home = (h: Hero) => h.home ?? h.seen.filter((x) => area(x)?.town).at(-1), next = (h: Hero) => (!!act(id) && act(id) === act(h.at) && !area(id)?.town) || (g.order ?? []).slice(placeOf(g, h.trail ?? h.seen) + 1).slice(0, AHEAD).includes(id)
      const fit = (h: Hero) => (h.at === id ? 3 : home(h) === id ? (h === now ? 3 : 2) : !id ? 1 : h === now && next(h) ? 2 : h.seen.includes(id) ? 1 : 0), best = Math.max(0, ...b.heroes.map(fit))
      return best ? [now!, ...others].find((h) => fit(h) === best) : undefined
    }
    // Two acts further from one area to the next: that's somebody else, and there was no sign of it
    return now && id && act(id) > reach(now) + 1 && reach(now) ? others.find((h) => h.seen.includes(id)) ?? now : now
  }
  const meet = (id: string, at: string): Hero => { const h = blank(at, id === FIRST); b.heroes = [...b.heroes, h].slice(-MOST); return h }
  /**
   * The log doesn't say which boss died, which bonus was taken or which chest was opened. What was done while the guide wasn't running can't be known,
   * so it counts as done once the player is past the area. These ticks can be taken away by hand. Passive points are in the log: those that are missing stay open.
   */
  const leave = (h: Hero, a: GuideArea | undefined): void => {
    if (a) h.left = [...new Set([...h.left, ...a.s.filter((s) => !s.to && (!s.need || h.seen.includes(s.need) || act(s.need) < a.act)).map((s) => keyOf(a, s))])]
  }
  for (const [at, what] of news) {
    b.same = at === b.last ? [...b.same, what] : [what]; b.last = at
    if (what === LOGIN) { b.login = true; continue }
    const now = b.heroes.at(-1)
    if (what.startsWith('+')) { if (now) { points(g, now, Number(what)); b.turn?.events.push([at <= start ? EARLY : LATE, what]) } continue }
    const id = g.same[what] ?? what, known = whose(id), h = known ?? meet(id, at)
    if (b.login) b.turn = { was: known ? structuredClone(known) : null, born: known ? null : at, events: [] }
    else if (h !== now) delete b.turn
    if (b.turn) b.turn.events = [...b.turn.events, [at <= start ? EARLY : LATE, id] as Event].slice(-TRAIL)
    if (h !== b.heroes.at(-1)) b.heroes = [...b.heroes.filter((x) => x !== h), h]
    if (h.at !== id && at <= start) leave(h, area(h.at))
    // Somebody the log starts in the middle of: all areas before this one are from before the guide, too
    if (id && !h.seen.length && !h.whole) for (const a of g.areas.slice(0, index.get(id) ?? 0)) h.past.push(...a.s.filter((s) => !s.to).map((s) => keyOf(a, s)))
    if (id) h.seen = [...h.seen.filter((x) => x !== id), id]
    const trail = h.trail ?? h.seen.slice(0, -1)
    if (id && trail.at(-1) !== id) h.trail = [...trail, id].slice(-TRAIL)
    if (!id || area(id)?.town) h.home = id
    h.at = id; b.login = false; b.visit = at
  }
  for (const h of b.heroes) {
    const far = Math.max(-1, ...h.seen.map((x) => (area(x)?.skip ? -1 : index.get(x) ?? -1))), past = new Set<string>(), left = new Set<string>()
    for (const key of [...h.past, ...h.left]) {
      const a = area(key.slice(0, key.indexOf('|'))), s = a?.s.find((x) => keyOf(a, x) === key)
      if (a && s && !(s.p && h.whole && h.sum)) (h.past.includes(key) || index.get(a.town && s.need ? s.need : a.id)! < far ? past : left).add(key)
    }
    h.past = [...past]; h.left = [...left]
  }
  return b
}
/** Passive points arrived: the log says how many, the places the player has been to say what for. */
function points(g: Guide, h: Hero, n: number): void {
  h.sum += n
  const places = (p: string) => { const all = g.areas.filter((a) => a.s.some((s) => s.p === p)), out = all.filter((a) => !a.town); return (out.length ? out : all).map((a) => a.id) }
  const last = new Map(Object.keys(g.points).filter((p) => !h.got.includes(p)).map((p) => [p, Math.max(...places(p).map((id) => h.seen.indexOf(id)))])), open = [...last.keys()].filter((p) => last.get(p)! >= 0)
  const here = open.filter((p) => g.points[p]!.at.includes(h.at)), pick = (here.length ? here : open).sort((x, y) => last.get(y)! - last.get(x)!)[0]
  if (pick) h.got.push(pick)
}

/** What the guide needs to know about a character. */
export function trailOf(g: Guide, h: Hero | undefined): Trail {
  const seen = new Set(h?.seen), total = Object.values(g.points).reduce((n, p) => n + p.n, 0)
  return { now: g.areas.find((a) => a.id === h?.at) ?? null, seen, path: h?.trail?.length ? h.trail : h?.seen ?? [], reach: Math.max(0, ...g.areas.filter((a) => seen.has(a.id)).map((a) => a.act)), got: new Set(h?.got), count: h?.whole && h.sum ? [Math.min(h.sum, total), total] : null }
}
/** Those who are in the campaign, in the order they were first seen. */
export const players = (b: Book): Hero[] => b.heroes.filter((h) => h.seen.length).sort((x, y) => (x.id < y.id ? -1 : 1))
/** The character being played, changed by the player. */
export const change = (b: Book, f: (h: Hero) => Hero): Book => ({ ...b, heroes: b.heroes.map((h, i) => (i === b.heroes.length - 1 ? f(h) : h)) })
/** It's this one that is being played, not the one it was taken for. What came since the login moves over, ticks included. start: see record. */
export function swap(g: Guide, b: Book, id: string, start: string): Book {
  const now = b.heroes.at(-1), at = now?.at ?? '', h = b.heroes.find((x) => x.id === id), { was, born, events } = b.turn ?? { was: null, born: null, events: [] }
  if (!h || h === now) return b
  if (now && events.length) {
    /** First seen in this very session: all it has is what came since the login. */
    const young = h.id === born, ticks = now.ticks.filter((k) => !was?.ticks.includes(k)), to: Hero = { ...(young ? blank(h.id, h.whole) : h), ticks: [...new Set([...h.ticks, ...ticks])] }
    const { heroes } = record(g, { ...EMPTY, heroes: [...b.heroes.filter((x) => x !== h && x !== now), was ?? now, to] }, events, start, id)
    return { ...b, heroes, turn: { was: young ? null : structuredClone(h), born, events } }
  }
  return { ...b, heroes: [...b.heroes.filter((x) => x !== h), { ...h, at, seen: at ? [...h.seen.filter((x) => x !== at), at] : h.seen, trail: at && (h.trail ?? h.seen).at(-1) !== at ? [...(h.trail ?? h.seen), at].slice(-TRAIL) : h.trail }] }
}
/** What was done and visited so far no longer counts. The area the player is in stays. */
export const restart = ({ turn: _, ...b }: Book): Book => change(b, (h) => ({ ...h, whole: false, seen: h.at ? [h.at] : [], trail: h.at ? [h.at] : [], got: [], sum: 0, ticks: [], past: [], left: [] }))
