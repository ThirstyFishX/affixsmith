/**
 * Safety net for the market search. The limits are those of the trade site and nothing else: up to 0.33.0 the app had tighter ones of its own (12 searches,
 * 14 in five minutes, breaks that got longer), and players were kept waiting while the site would still have answered. limits.ts follows the limit the
 * site reports; the rules here don't depend on that report or on limits.ts, so even with a bug no more than this can go out:
 *  1. Ceiling: nine tenths of what the site allows, for every span it counts, and all but five for the one of six hours. Reaching the limit itself would close the search for 1 to 30 minutes, for
 *     the browser on the same connection, too. Restarting the app doesn't reset it. There is no limit per hour or per day, because the site has none.
 *  2. Silence: when the site says no, nothing is sent for as long as it asks, and a little more. GGG wrote that it looks for abuse in refused requests.
 *     If it says no without a time, it is 15 seconds, then half a minute, a minute at most: up to 0.35.0 the app closed itself for five minutes there, a
 *     break the site had never asked for. Nothing is sent again by itself, so that is one request a minute at most, and only if somebody presses.
 *     A search it can't read or finds too complex is no block: only many of them one after the other make a short break (SOFT).
 *  3. Ticket (createTicket): no search starts without a real click or key press, and one press makes one search at most.
 * Close to where the site has closed a connection before, the app only says so and goes on searching (HURRY).
 */
export type Kind = 'search' | 'fetch'
const DAY = 86_400_000, LONGEST = 21_600_000
export const CEILING: Record<Kind, readonly (readonly [max: number, seconds: number])[]> = {
  search: [[4, 10], [13, 60], [27, 300], [595, 21_600]],
  fetch: [[10, 4], [14, 12], [45, 300], [995, 21_600]],
}
/**
 * Something in front of GGG's own limits counts searches and listings together, and it doesn't say so: on 24 December 2026 the 31st request within five
 * minutes was refused in 19 ms, with "wait 600 seconds" and without the headers of GGG's limits, whose counters were half empty. Two days later it came
 * after 18 requests in five minutes, and another time 29 in 78 seconds went through. So nobody knows where it is, and the app doesn't hold anyone back for
 * it. From this many requests of both kinds in five minutes on, it says that the site may close the connection.
 */
export const HURRY = { requests: 24, seconds: 300 } as const
/** The silence (ms) after the site said no without naming a time, by how many times in the last REFUSED_IN ms; the last value repeats. */
export const REFUSED = [15_000, 30_000, 60_000] as const, REFUSED_IN = 600_000
/** Added (ms) to the time the site names, since its clock and ours don't agree to the second. */
export const MORE = 5000
/** Pauses (ms) after searches the site didn't understand or found too complex: with more than `over` of them in the time `within`. The first that fits counts. */
export const SOFT = [{ over: 10, within: 600_000, wait: 60_000 }, { over: 4, within: 600_000, wait: 15_000 }] as const
/** Seconds to wait when no answer comes (no internet, site down), by how many times in a row. */
const SILENT = [5, 10, 30, 60] as const
/** From this long on (ms) a silence closes the price screen and counts down there. A shorter one is a line of text. */
const LONG = 300_000
/** What is left at most of a pause that a version up to 0.33.0 began. Its own breaks went up to six hours; ten minutes are the longest the site asked for without its headers, and what those say is kept in limits.ts. */
const UNLOCK = 600_000 + MORE

/** How many of these times, oldest first, are later than this one. */
function after(list: readonly number[], t: number): number { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m]! > t) b = m; else a = m + 1 } return list.length - a }
/** Why nothing is sent right now: the site named a time, it said no without one, it doesn't answer, or it didn't take several searches in a row. */
export type Pause = 'limit' | 'no' | 'down' | 'odd'
/** Why search is closed for longer: the limit for six hours is reached, others on the same connection need the room (main/trade.ts), or the site refused. */
export interface Lock { until: number; why: 'long' | 'others' | 'site' }
const step = (l: readonly number[], n: number) => l[Math.min(n, l.length) - 1]!

export interface GuardState { sent: Record<Kind, number[]>; /** When the site refused. */ faults: number[]; /** Those of them where it said no without a time. */ firm?: number[]; silent: number; /** The pause: when it ends, when it began, why. */ until: number; from?: number; why?: Pause }
const times = (x: unknown, now: number, back = LONGEST): number[] => (Array.isArray(x) ? x : []).filter((t): t is number => Number.isFinite(t) && t > now - back).map((t) => Math.min(t, now)).sort((a, b) => a - b)

/** saved: what is on disk. undefined means the first run; a record that can't be read counts as "just refused". */
export function createGuard(saved: unknown, start: number) {
  const s = (saved ?? {}) as Partial<GuardState>, broken = saved !== undefined && (!saved || typeof saved !== 'object' || !s.sent || !Array.isArray(s.sent.search) || !Array.isArray(s.sent.fetch))
  const why = (['limit', 'no', 'down', 'odd'] as const).find((w) => w === s.why), until = Math.min(Number(s.until) || 0, start + (why === 'no' ? REFUSED.at(-1)! : why ? DAY : UNLOCK)) // so it doesn't stay closed forever if the clock was set back
  let state: GuardState = {
    sent: { search: times(s.sent?.search, start), fetch: times(s.sent?.fetch, start) }, faults: times(s.faults, start, DAY), firm: times(s.firm, start, DAY), silent: Number(s.silent) || 0,
    until: broken ? start + 60_000 : until, from: Number.isFinite(s.from) ? Math.min(s.from!, start) : start, ...(why ? { why } : {}),
  }
  const pause = (now: number, ms: number, why: Pause) => { if (now + ms > Math.max(state.until, now)) state = { ...state, until: now + ms, from: state.until > now ? state.from! : now, why } }
  /** An answer that comes during the silence after a refusal belongs to it. */
  const since = (now: number): number => (state.until > now && !state.silent ? state.from! : now)
  return {
    /** 0 if a request can be sent now, otherwise the moment it can. */
    readyAt(kind: Kind, now: number): number {
      const sent = times(state.sent[kind], now)
      let at = state.until > now ? state.until : 0
      for (const [max, sec] of CEILING[kind]) { if (after(sent, now - sec * 1000) >= max) at = Math.max(at, sent[sent.length - max]! + sec * 1000) }
      return at
    },
    /** Called before the request, so it counts even if no answer ever comes. */
    spend(kind: Kind, now: number): void { state = { ...state, sent: { ...state.sent, [kind]: [...times(state.sent[kind], now), now] } } },
    /** The site refused. firm: it said no. Otherwise it only didn't like the search: that never adds up over the day. asked: the wait it asked for. During a silence it counts as well, but as part of the refusal that started it. */
    fault(now: number, firm = false, asked = 0): void {
      const at = since(now), before = times(state.firm, now, DAY).filter((t) => t !== at)
      state.faults = [...times(state.faults, now, DAY), at]; state.silent = 0
      if (firm) { state.firm = [...before, at]; pause(now, Math.max(step(REFUSED, state.firm.filter((t) => t > now - REFUSED_IN).length), asked), 'no'); return }
      const hard = new Set(state.firm), soft = state.faults.filter((t) => !hard.has(t))
      pause(now, Math.max(SOFT.find((x) => soft.filter((t) => t > now - x.within).length > x.over)?.wait ?? 0, asked), 'odd')
    },
    /** The search limit of the site is full, or it closed the connection for a while, and it said how long to wait (asked). Two searches on their way at the same time are one. */
    limited(now: number, asked: number): void { state.silent = 0; pause(now, asked + MORE, 'limit') },
    /** No answer came, or the site is down. During a silence this can only be a request sent before it: it changes nothing, and it doesn't hide that the site refused. */
    noAnswer(now: number): void { if (state.until > now) return; state.silent++; pause(now, step(SILENT, state.silent) * 1000, 'down') },
    /** A good answer. During a silence it doesn't end it, see above. */
    fine(now: number): void { if (state.until <= now) state.silent = 0 },
    /** Lock of the search screen; short waits (like four searches in ten seconds) are not a lock. */
    lock(now: number): Lock | null {
      if (state.until > now && state.why === 'limit' && state.until - state.from! >= LONG) return { until: state.until, why: 'site' }
      const [max, sec] = CEILING.search.at(-1)!, live = times(state.sent.search, now).filter((t) => t > now - sec * 1000)
      return live.length >= max ? { why: 'long', until: live[live.length - max]! + sec * 1000 } : null
    },
    /** Until when so much went out in five minutes that the site may close the connection; 0 if it didn't. Nothing waits for it. */
    hurry(now: number): number {
      const all = Object.values(state.sent).flatMap((l) => l.slice(l.length - after(l, now - HURRY.seconds * 1000))).sort((a, b) => a - b), at = all[all.length - HURRY.requests]
      return at === undefined ? 0 : at + HURRY.seconds * 1000
    },
    /** Why it is keeping silent right now (not the same as a full limit); null if it isn't. */
    resting: (now: number): Pause | 'other' | null => (state.until > now ? state.why ?? 'other' : null),
    /** What goes to disk; a pause that is over isn't written, so it can't start again when the clock is set back. */
    state: (now: number): GuardState => { const { from, why, ...rest } = state; return state.until > now ? { ...rest, from: from!, ...(why ? { why } : {}) } : { ...rest, until: 0 } },
  }
}

/** Good for one use: given when the user presses something, used up when a search starts. They don't add up. */
export function createTicket(now: () => number, life = 5000) {
  let at = -Infinity
  return { give(): void { at = now() }, take(): boolean { const ok = now() - at < life; at = -Infinity; return ok } }
}
