import { T } from './lang.ts'
import type { Guide, GuideArea, GuideStep } from './types.ts'

/** Something the guide follows: when, and what. An area id, "+2" for passive points, or "" for any place outside the campaign. */
export type Event = [at: string, what: string]

/**
 * The only two lines of the game's log the app looks at: the player entered an area, and passive points arrived. Both are matched from the first character,
 * so nothing another player writes in chat can pass for one. Every other line is dropped where it is read.
 */
const LINE = /^(\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d) \d+ [0-9a-f]+ \[[A-Z]+ Client \d+\] (?:Generating level \d+ area "(\w{1,60})"|: You have received (\d{1,2}) Passive Skill Points?\.)/
const CAMPAIGN = /^(?:G\d+_\w+|G_Endgame_Town|Abyss_(?:Intro|Hub))$/
/** Every campaign starts here, so a new character starts the guide over. */
const FIRST = 'G1_1'
export function readLine(line: string): Event | null {
  const m = LINE.exec(line)
  return m ? [m[1]!, m[3] ? `+${m[3]}` : CAMPAIGN.test(m[2]!) ? m[2]! : ''] : null
}
/** Adds an event to the list. It only goes back to the start of the newest character, and places outside the campaign in a row count once. A very long list loses its middle, never its start. */
export function addEvent(list: Event[], e: Event): Event[] {
  if (e[1] === FIRST) return [e]
  return e[1] === '' && list.at(-1)?.[1] === '' ? list : [...(list.length < 2000 ? list : [list[0]!, ...list.slice(2)]), e]
}

export interface Trail {
  /** When it started, "" if the log doesn't go back that far. Ticks from before that time no longer count. */
  run: string
  /** The area the player is in, if the guide has it. */
  now: GuideArea | null
  seen: ReadonlySet<string>
  /** Passive points that arrived (Guide.points). */
  got: ReadonlySet<string>
  /** How many points, and of how many; null if the list doesn't go back to the start of the character, or if the game isn't in English: then the line about the points reads differently. */
  count: [number, number] | null
}
/** What the list of events says. from: the player pressed "start over"; what came before doesn't count. */
export function follow(g: Guide, events: Event[], from = ''): Trail {
  const list = events.filter(([at]) => at >= from), seen = new Set<string>(), order: string[] = [], got = new Set<string>()
  let now = '', sum = 0
  /** Areas where these points are earned. */
  const earned = (p: string) => g.areas.filter((a) => a.s.some((s) => s.p === p)).map((a) => a.id)
  const places = new Map(Object.keys(g.points).map((p) => { const all = earned(p), out = all.filter((id) => !g.areas.find((a) => a.id === id)!.town); return [p, out.length ? out : all] }))
  for (const [, what] of list) {
    if (!what.startsWith('+')) { now = g.same[what] ?? what; if (now) { seen.add(now); const i = order.indexOf(now); if (i >= 0) order.splice(i, 1); order.push(now) } continue }
    sum += Number(what)
    const open = Object.keys(g.points).filter((p) => !got.has(p)), last = (p: string) => Math.max(...places.get(p)!.map((id) => order.indexOf(id)))
    const here = open.filter((p) => g.points[p]!.at.includes(now) && last(p) >= 0), pick = (here.length ? here : open).sort((a, b) => last(b) - last(a))[0]
    if (pick && last(pick) >= 0) got.add(pick)
  }
  const total = Object.values(g.points).reduce((n, p) => n + p.n, 0)
  const start = list[0]?.[1] === FIRST ? list[0][0] : ''
  return { run: start > from ? start : from, now: g.areas.find((a) => a.id === now) ?? null, seen, got, count: start && sum ? [Math.min(sum, total), total] : null }
}

/** must: something lasting to get here. done: that has been taken. way: only passing through. once: worth it with the first character. skip: the way doesn't lead here. */
export type Verdict = 'must' | 'done' | 'way' | 'once' | 'skip' | 'town' | 'new'
export interface CardStep { key: string; text: string; done: boolean; /** Ticked by itself, so it can't be unticked. */ sure: boolean; kind: 'need' | 'loot' | 'once'; now: boolean; /** Lasting reward; several: the player picks one. */ perm: string[]; loot: string | null }
export interface Card { area: GuideArea; verdict: Verdict; why: string[]; steps: CardStep[]; next: string | null; /** The game changed here since the guide was written. */ old: boolean }

const keyOf = (a: GuideArea, s: GuideStep) => `${a.id}|${s.t?.[0] ?? s.to}`
/** Some rewards take several steps in different areas. The one that hands it over is the one that waits for another area, or else the last; once that is ticked the others are done too. */
function taken(g: Guide, of: GuideStep, ticks: ReadonlySet<string>): boolean {
  const all = g.areas.flatMap((a) => a.s.filter((s) => (of.b ? s.b === of.b : s.p === of.p)).map((s) => ({ s, key: keyOf(a, s) }))), last = all.filter((x) => x.s.need)
  return all.length > 1 && (last.length ? last : all.slice(-1)).some((x) => ticks.has(x.key))
}
/** What the guide says about the area the player is in. ticks: steps ticked by hand; fresh: those ticked since the player came here. */
export function cardOf(g: Guide, trail: Trail, ticks: ReadonlySet<string>, fresh: ReadonlySet<string>): Card | null {
  const area = trail.now
  if (!area) return null
  const byId = new Map(g.areas.map((a) => [a.id, a])), act = (id: string) => byId.get(id)?.act ?? 0
  /** Was there. The log may start in the middle of a character: then everything from earlier acts counts. */
  const was = (id: string) => trail.seen.has(id) || act(id) < area.act
  const steps = area.s.flatMap((s): (CardStep & { s: GuideStep })[] => {
    if (s.need && !was(s.need)) return []
    const key = keyOf(area, s), mine = ticks.has(key), sure = !mine && (!!(s.to && was(s.to)) || !!(s.p && trail.got.has(s.p)) || !!(s.till && was(s.till)) || !!((s.b || s.p) && taken(g, s, ticks))), done = sure || mine
    if (area.town && done && !fresh.has(key)) return [] // a town has steps for the whole act: only the open ones
    const name = s.to ? byId.get(s.to)?.n ?? s.to : '', text = s.t ? T(...s.t) : T(`Go to ${name}`, `${name} bölgesine geç`)
    const perm = s.p ? [T(`${g.points[s.p]!.n} Passive Skill Points`, `${g.points[s.p]!.n} Passive Skill Point`)] : s.b ? g.bonuses[s.b]! : s.a ? ['Ascendancy'] : []
    return [{ s, key, text, done, sure, kind: s.o ? 'loot' : s.f ? 'once' : 'need', now: false, perm, loot: s.g ?? null }]
  })
  const first = steps.find((x) => !x.done && x.kind === 'need')
  if (first) first.now = true
  // In a town a trial can wait; only points and bonuses that are ready to be taken count there
  const open = steps.filter((x) => !x.done && x.perm.length && !(area.town && x.s.a))
  const verdict: Verdict = open.length ? 'must' : area.x ? 'new' : area.town ? 'town' : steps.some((x) => x.perm.length) ? 'done' : !area.skip ? 'way' : steps.some((x) => x.kind === 'once' && !x.done) ? 'once' : 'skip'
  // The next stop: where a step of this area leads, or the first area of the route the player hasn't been to
  const lead = steps.find((x) => x.s.to && !x.done && x.kind === 'need')?.s.to, rest = g.areas.find((a) => !a.skip && !a.x && !a.town && a.act >= area.act && !trail.seen.has(a.id) && !a.s.every((s) => s.a) /* a trial can wait */), next = lead ?? rest?.id
  if (area.id === 'G_Endgame_Town' && !open.length) return null // the campaign is over
  return {
    area, verdict, why: [...new Set(open.map((x) => (x.perm.length > 1 ? short(x.perm) : x.perm[0]!)))], old: g.gaps.some((x) => x.startsWith(`${area.id}:`)),
    steps: steps.map(({ s: _, ...x }) => x), next: next && next !== area.id ? byId.get(next)?.n ?? null : null,
  }
}
/** Areas the game has changed since their steps were written, with their names. */
export const oldAreas = (g: Guide): string[] => [...new Set(g.gaps.map((x) => { const id = x.split(':')[0]!, a = g.areas.find((y) => y.id === id); return a ? `Act ${a.act}: ${a.n}` : id }))]
/** "+1 Charm Slot" out of two choices that both give it; otherwise just that there is a choice. */
function short(choices: string[]): string {
  const parts = choices.map((c) => c.split(', ')), same = parts[0]!.filter((p) => parts.every((x) => x.includes(p)))
  return same.join(', ') || T('Permanent bonus, pick one', 'Seçmeli kalıcı bonus')
}
