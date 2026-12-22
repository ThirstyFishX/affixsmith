import { T } from './lang.ts'
import type { Guide, GuideArea, GuideStep } from './types.ts'

/** Something the guide follows: when, and what. An area id, "+2" for passive points, "!" when the game logs in, or "" for any place outside the campaign. */
export type Event = [at: string, what: string]
export const LOGIN = '!'

/**
 * The only three lines of the game's log the app looks at: the player entered an area, passive points arrived, and the game logs in, which it also does when
 * another character is chosen. They are matched from the first character, so nothing another player writes in chat can pass for one. Every other line,
 * names included, is dropped where it is read.
 */
const LINE = /^(\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d) \d+ [0-9a-f]+ \[[A-Z]+ Client \d+\] (?:Generating level \d+ area "(\w{1,60})"|: You have received (\d{1,2}) Passive Skill Points?\.|(Async connecting to )[\w.-]*login)/
const CAMPAIGN = /^(?:G\d+_\w+|G_Endgame_Town|Abyss_(?:Intro|Hub))$/
/** Every campaign starts here. */
export const FIRST = 'G1_1'
export function readLine(line: string): Event | null {
  const m = LINE.exec(line)
  return m ? [m[1]!, m[4] ? LOGIN : m[3] ? `+${m[3]}` : CAMPAIGN.test(m[2]!) ? m[2]! : ''] : null
}
/** Adds an event to the list. Logins and places outside the campaign in a row count once. The list only has to last until the window has written it down (heroes.ts), so the oldest go first. */
export const addEvent = (list: Event[], e: Event): Event[] => ((e[1] === '' || e[1] === LOGIN) && list.at(-1)?.[1] === e[1] ? list : [...list.slice(-3999), e])

/** How far a character is. */
export interface Trail {
  /** The area the player is in, if the guide has it. */
  now: GuideArea | null
  seen: ReadonlySet<string>
  /** Every area entered, in order, the area the player is in last. */
  path: readonly string[]
  /** The furthest act the player has been to. */
  reach: number
  /** Passive points that arrived (Guide.points). */
  got: ReadonlySet<string>
  /** How many points, and of how many; null if the log didn't have the start of the character, or if the game isn't in English: then the line about the points reads differently. */
  count: [number, number] | null
}
/** must: something lasting to get here. done: that has been taken. way: only passing through. once: worth it with the first character. skip: the way doesn't lead here. */
export type Verdict = 'must' | 'done' | 'way' | 'once' | 'skip' | 'town' | 'new'
export interface CardStep { key: string; text: string; done: boolean; /** Ticked by itself, so it can't be unticked. */ sure: boolean; /** Counted as done, because it was passed while the guide wasn't running (heroes.ts). */ guess: boolean; kind: 'need' | 'loot' | 'once'; now: boolean; /** Lasting reward; several: the player picks one. */ perm: string[]; loot: string | null }
export interface Card {
  area: GuideArea; verdict: Verdict; why: string[]; steps: CardStep[]; next: string | null; /** The game changed here since the guide was written. */ old: boolean
  /** The next stops on the way (Guide.order), and which stop of its act the player has come to. Null if the data has no way, or the player isn't on it yet. */
  route: { stops: Stop[]; at: number; of: number; /** The player is at that stop, not in an area off the way. */ on: boolean } | null
}
/** must: something lasting waits there, why says what. skip: the way passes, nothing there is needed. */
export interface Stop { id: string; n: string; tag: 'must' | 'town' | 'skip' | null; why: string; /** Left out: the player went past it without going there. */ back?: true }

/**
 * Where on the way (Guide.order) the player is: the stop they came to last. An area off the way doesn't move it, and the first area the player enters
 * that is further on does. A town only counts if every stop before it was seen, so a trip to sell in the middle of an act doesn't skip half of it. Whoever goes
 * from there back into the area they came from wasn't done with it (sold something, or lost the connection), and is at that stop again. -1: not on the way.
 */
export function placeOf(g: Guide, path: readonly string[]): number {
  const order = g.order ?? [], town = new Set(g.areas.filter((a) => a.town).map((a) => a.id)), been = new Set<string>()
  /** stop: the last one that isn't a town. since: areas entered after it was reached. */
  let at = -1, stop = -1, since = new Set<string>()
  for (const id of path) {
    been.add(id); since.add(id)
    if (order[at] === id) continue
    const j = order.indexOf(id, at + 1)
    if (stop >= 0 && stop < at && order[stop] === id && (j < 0 || order.slice(stop + 1, j).some((x) => !town.has(x) && !since.has(x)))) { at = stop; continue }
    if (j < 0 || (at >= 0 && town.has(id) && !order.slice(at + 1, j).every((x) => town.has(x) || been.has(x)))) continue
    at = j
    if (!town.has(id)) { stop = j; since = new Set() }
  }
  return at
}

/** The name of a step, for the ticks. */
export const keyOf = (a: GuideArea, s: GuideStep) => `${a.id}|${s.t?.[0] ?? s.to}`
/** The steps that belong to the same reward as this one, and the step itself. */
export function mates(g: Guide, key: string): string[] {
  const all = g.areas.flatMap((a) => a.s.map((s) => ({ s, key: keyOf(a, s) }))), of = all.find((x) => x.key === key)?.s
  return of?.b || of?.p ? all.filter((x) => (of.b ? x.s.b === of.b : x.s.p === of.p)).map((x) => x.key) : [key]
}
/** Some rewards take several steps in different areas. The one that hands it over is the one that waits for another area, or else the last; once that is ticked the others are done too. */
function taken(g: Guide, of: GuideStep, ticks: ReadonlySet<string>): boolean {
  const all = g.areas.flatMap((a) => a.s.filter((s) => (of.b ? s.b === of.b : s.p === of.p)).map((s) => ({ s, key: keyOf(a, s) }))), last = all.filter((x) => x.s.need)
  return all.length > 1 && (last.length ? last : all.slice(-1)).some((x) => ticks.has(x.key))
}
/** What the guide says about the area the player is in. ticks: steps ticked by hand; fresh: those ticked since the player came here; past: those counted as done (heroes.ts). */
export function cardOf(g: Guide, trail: Trail, ticks: ReadonlySet<string>, fresh: ReadonlySet<string>, past: ReadonlySet<string> = new Set()): Card | null {
  const area = trail.now
  if (!area) return null
  const { steps, open, verdict } = judge(g, trail, area, ticks, fresh, past), byId = new Map(g.areas.map((a) => [a.id, a]))
  if (area.id === 'G_Endgame_Town' && !open.length) return null // the campaign is over
  const order = g.order ?? [], at = order.length ? placeOf(g, trail.path) : -1
  let route: Card['route'] = null
  if (at >= 0) {
    const act = (i: number) => byId.get(order[i]!)?.act ?? 0, mine = order.flatMap((_, i) => (act(i) === act(at) ? [i] : []))
    // Stops of this act the player went past without entering come first, so nothing that is needed drops out of sight. Before the first area of the log nothing counts as left out.
    const from = order.indexOf(trail.path.find((id) => order.includes(id)) ?? ''), been = new Set([...trail.path, ...trail.seen]), later = new Set(mine.filter((i) => i > at).map((i) => order[i]!))
    const missed = [...new Set(mine.filter((i) => i > from && i < at).map((i) => order[i]!))].filter((id) => { const a = byId.get(id)!; return !been.has(id) && !later.has(id) && !a.town && !a.skip && !a.s.every((s) => s.a) })
    const stops = [...missed, ...order.slice(at + 1)].slice(0, 3).map((id, i): Stop => {
      const a = byId.get(id)!, j = judge(g, { ...trail, now: a }, a, ticks, new Set(), past)
      return { id, n: a.n, tag: j.verdict === 'must' ? 'must' : a.town ? 'town' : j.verdict === 'skip' || j.verdict === 'once' ? 'skip' : null, why: j.verdict === 'must' ? whyOf(j.open)[0]! : '', ...(i < missed.length ? { back: true as const } : {}) }
    })
    route = { stops, at: mine.indexOf(at) + 1, of: mine.length, on: order[at] === area.id }
  }
  // The next stop: the next one on the way. Data without a way: where a step of this area leads, or the first area of the route the player hasn't been to
  const lead = steps.find((x) => x.s.to && !x.done && x.kind === 'need')?.s.to, rest = g.areas.find((a) => !a.skip && !a.x && !a.town && a.act >= area.act && !trail.seen.has(a.id) && !a.s.every((s) => s.a) /* a trial can wait */), next = route ? route.stops[0]?.id : lead ?? rest?.id
  return {
    area, verdict, why: whyOf(open), old: g.gaps.some((x) => x.startsWith(`${area.id}:`)),
    steps: steps.map(({ s: _, ...x }) => x), next: next && next !== area.id ? byId.get(next)?.n ?? null : null, route,
  }
}
const whyOf = (open: CardStep[]) => [...new Set(open.map((x) => (x.perm.length > 1 ? short(x.perm) : x.perm[0]!)))]
/** The steps of an area and what they add up to, for the area the player is in or one further on the way. */
function judge(g: Guide, trail: Trail, area: GuideArea, ticks: ReadonlySet<string>, fresh: ReadonlySet<string>, past: ReadonlySet<string>) {
  const byId = new Map(g.areas.map((a) => [a.id, a])), act = (id: string) => byId.get(id)?.act ?? 0
  /** Was there. The log may start in the middle of a character: then everything from earlier acts counts. */
  const was = (id: string) => trail.seen.has(id) || act(id) < trail.reach, all = new Set([...ticks, ...past])
  /** A step of the story that the log has nothing about. It is done if the player has been where it leads: by a later step here, or by one that waits for this area. */
  const led = (s: GuideStep) => !s.b && !s.p && !s.a && !s.o && !s.f && !s.g && !s.to && (area.act < trail.reach || area.s.slice(area.s.indexOf(s) + 1).some((x) => x.to && was(x.to)) || g.areas.some((a) => a.s.some((x) => x.need === area.id && ((x.to && was(x.to)) || (x.till && was(x.till))))))
  const steps = area.s.flatMap((s): (CardStep & { s: GuideStep })[] => {
    if (s.need && !was(s.need)) return []
    const key = keyOf(area, s), mine = ticks.has(key), known = !!(s.to && was(s.to)) || !!(s.p && trail.got.has(s.p)) || !!(s.till && was(s.till)) || led(s), guess = !mine && !known && past.has(key)
    const sure = !mine && !guess && (known || !!((s.b || s.p) && taken(g, s, all))), done = sure || mine || guess
    if (area.town && done && !fresh.has(key)) return [] // a town has steps for the whole act: only the open ones
    const name = s.to ? byId.get(s.to)?.n ?? s.to : '', text = s.t ? T(...s.t) : T(`Go to ${name}`, `${name} bölgesine geç`)
    const perm = s.p ? [T(`${g.points[s.p]!.n} Passive Skill Points`, `${g.points[s.p]!.n} Passive Skill Point`)] : s.b ? g.bonuses[s.b]! : s.a ? ['Ascendancy'] : []
    return [{ s, key, text, done, sure, guess, kind: s.o ? 'loot' : s.f ? 'once' : 'need', now: false, perm, loot: s.g ?? null }]
  })
  const first = steps.find((x) => !x.done && x.kind === 'need')
  if (first) first.now = true
  // In a town a trial can wait; only points and bonuses that are ready to be taken count there
  const open = steps.filter((x) => !x.done && x.perm.length && !(area.town && x.s.a))
  const verdict: Verdict = open.length ? 'must' : area.x ? 'new' : area.town ? 'town' : steps.some((x) => x.perm.length) ? 'done' : !area.skip ? 'way' : steps.some((x) => x.kind === 'once' && !x.done) ? 'once' : 'skip'
  return { steps, open, verdict }
}
/** Areas the game has changed since their steps were written, with their names. */
export const oldAreas = (g: Guide): string[] => [...new Set(g.gaps.map((x) => { const id = x.split(':')[0]!, a = g.areas.find((y) => y.id === id); return a ? `Act ${a.act}: ${a.n}` : id }))]
/** "+1 Charm Slot" out of two choices that both give it; otherwise just that there is a choice. */
function short(choices: string[]): string {
  const parts = choices.map((c) => c.split(', ')), same = parts[0]!.filter((p) => parts.every((x) => x.includes(p)))
  return same.join(', ') || T('Permanent bonus, pick one', 'Seçmeli kalıcı bonus')
}
