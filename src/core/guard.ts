/**
 * Safety net for the market search. limits.ts follows the limit the site reports; the rules here don't depend on the site or on
 * limits.ts, so even with a bug the number of requests can't go past them:
 *  1. Ceiling: nine tenths of what the site allows at most (26 in five minutes instead of 30, 540 in six hours instead of 600). When
 *     somebody else searches on the same connection, limits.ts stops at three quarters. Restarting the app doesn't reset it. In front of these
 *     limits searches and listings are counted together, see BOTH; that makes 14 price checks in five minutes. The user sees
 *     it as searches left: there are 12, and one comes back every 15 seconds. Who searches without a break for hours gets them back more
 *     slowly (PACE), so that the six hours are never used up and nothing has to be closed. When all are gone, only the next one has to be
 *     waited for. There is no limit per hour or per day, because the site has none.
 *     A search that finds nothing gives its one back, see free(). The site counts it all the same, so the ceilings do, too.
 *  2. Silence: every time the site says no (a block, a check, a closed address) the pause gets longer. GGG wrote that it looks for abuse in refused
 *     requests; it has locked accounts that kept going after being refused. When only its search limit is full, it says how long to
 *     wait, and the app waits exactly that and a little more, see limited().
 *     A search it can't read or finds too complex is no block: that takes a few seconds, more only if many come one after the other (SOFT).
 *  3. Ticket (createTicket): no search starts without a real click or key press, and one press makes one search at most.
 */
export type Kind = 'search' | 'fetch'
const DAY = 86_400_000, LONGEST = 21_600_000
export const CEILING: Record<Kind, readonly (readonly [max: number, seconds: number])[]> = {
  search: [[4, 10], [13, 60], [26, 300], [540, 21_600]],
  fetch: [[5, 10], [16, 60], [34, 300], [330, 3600], [900, 21_600]],
}
/**
 * Something in front of GGG's own limits counts searches and listings together, and it doesn't say so: on 24 December 2026 the 31st request within five
 * minutes was refused in 19 ms, with "wait 600 seconds" and without the headers of GGG's limits, whose counters were half empty. So this many
 * requests of both kinds may already have gone out in five minutes when a search or a page of listings follows, not more. A search leaves room for
 * its listings.
 */
export const BOTH: Readonly<Record<Kind, number>> = { search: 26, fetch: 28 }
/** Price checks in five minutes that this leaves room for. */
export const CHECKS = (BOTH.search + 2) / 2
const FIVE = 300, TEN = 600
/**
 * If it refuses all the same, it counts in another way than we know. The app then stays `less` requests below what was refused: after the first time
 * only over ten minutes and for the time `once`, since a single refusal can have had another reason (on 26 December 2026 it came after 18 requests in five
 * minutes, and 30 had been fine before). Refused again within a day, it stays below both, over five minutes and over ten, for a day.
 * With fewer than `from` requests of our own it was somebody else on the same connection, and there is nothing to learn.
 */
const LEARN = { less: 3, from: 16, once: 3_600_000 } as const
/** Seconds of silence after the 1st, 2nd, 3rd... time in a day that the site said no; the last value repeats. */
export const LADDER = [30, 120, 900, 3600, 21_600] as const
/** Pauses (ms) after a search the site didn't understand or found too complex: with more than `over` of them in the time `within`. The first that fits counts. */
export const SOFT = [{ over: 40, within: DAY, wait: 600_000 }, { over: 10, within: 3_600_000, wait: 240_000 }, { over: 5, within: 600_000, wait: 120_000 }, { over: 2, within: 600_000, wait: 30_000 }, { over: 0, within: 600_000, wait: 10_000 }] as const
/** What is left at most of such a pause that an older version began. */
const UNLOCK = 240_000
/** Searches left: at most `max` add up, one comes back every `every` ms. */
export const RIGHTS = { max: 12, every: 15_000 } as const
/** With this many searches in the last six hours they come back more slowly. Without a break that makes about 530 in six hours; the site allows 600. */
export const PACE = [[150, RIGHTS.every], [250, 20_000], [350, 30_000], [450, 45_000], [Infinity, 120_000]] as const
/** The shortest silence (ms) after the site said no or wants a break: the first time in a day, and every time after that. If the site itself asks for longer, that counts. */
export const REFUSED = [300_000, 600_000] as const
/** Added (ms) to the wait the site asks for when its limit is full, since its clock and ours don't agree to the second. After this many full limits in an hour something is wrong, and it counts as any other refusal. */
export const FULL = { more: 5000, most: 3, within: 3_600_000 } as const
/** What was left after the last search (n, with the fraction), when that was, and how long one takes to come back since then. */
export interface Mark { n: number; at: number; every: number }
const leftAt = (m: Mark, now: number): number => Math.min(RIGHTS.max, m.n + Math.max(0, now - m.at) / m.every)
/** many: the searches of the last six hours, with this one. */
const spent = (m: Mark, now: number, many: number): Mark => ({ n: Math.max(0, leftAt(m, now) - 1), at: now, every: PACE.find(([below]) => many < below)![1] })
const FULL_MARK: Mark = { n: RIGHTS.max, at: 0, every: RIGHTS.every }
/** The same, worked out from the searches alone, oldest first, for a record that has no mark. empty: those of them that found nothing, they use none up. */
export function markOf(sent: readonly number[], empty: readonly number[] = []): Mark {
  let m = FULL_MARK, gone = 0
  sent.forEach((t, i) => { while (empty[gone]! < t) gone++; const free = empty[gone] === t; if (free) gone++; m = spent(m, t, i + 1); if (free) m = { ...m, n: Math.min(RIGHTS.max, m.n + 1) } })
  return m
}
/** How many of these times, oldest first, are later than this one. */
function after(list: readonly number[], t: number): number { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m]! > t) b = m; else a = m + 1 } return list.length - a }
/** Whole searches left at this moment if there are n of them, but never more than the ceilings for five minutes and six hours still allow. */
const roomAt = (sent: readonly number[], n: number, at: number): number => Math.max(0, Math.min(Math.floor(n + 1e-9), ...CEILING.search.slice(2).map(([max, sec]) => max - after(sent, at - sec * 1000))))
export interface Rights { left: number; max: number; back: number[]; /** Time between two of them right now, for the bar. */ every: number }
/** Why search is closed for longer: the ceiling for six hours is reached, others on the same connection need the room (main/trade.ts), or the site refused. */
export interface Lock { until: number; why: 'long' | 'others' | 'site' }
/** Seconds to wait when no answer comes (no internet, site down), by how many times in a row. */
const SILENT = [5, 30, 120, 600] as const
const step = (l: readonly number[], n: number) => l[Math.min(n, l.length) - 1]! * 1000

export interface GuardState { sent: Record<Kind, number[]>; /** Those of the searches that found nothing. */ empty?: number[]; mark?: Mark; faults: number[]; /** Those of them where the site said no or wanted a break. */ firm?: number[]; /** When the limit of the site was full, in the last hour. */ full?: number[]; /** What was learned from a refusal in front of the limits, see LEARN: requests of both kinds in five and in ten minutes. */ front?: { five: number; ten: number; at: number; /** It was the second time within a day. */ again?: boolean } | undefined; silent: number; until: number }
const times = (x: unknown, now: number, back = LONGEST): number[] => (Array.isArray(x) ? x : []).filter((t): t is number => Number.isFinite(t) && t > now - back).map((t) => Math.min(t, now)).sort((a, b) => a - b)

/** saved: what is on disk. undefined means the first run; a record that can't be read counts as "just refused". */
export function createGuard(saved: unknown, start: number) {
  const s = (saved ?? {}) as Partial<GuardState>, broken = saved !== undefined && (!saved || typeof saved !== 'object' || !s.sent || !Array.isArray(s.sent.search) || !Array.isArray(s.sent.fetch))
  let state: GuardState = {
    sent: { search: times(s.sent?.search, start), fetch: times(s.sent?.fetch, start) }, empty: times(s.empty, start), faults: times(s.faults, start, DAY), firm: times(s.firm, start, DAY), full: times(s.full, start, FULL.within), silent: Number(s.silent) || 0,
    until: broken ? start + 60_000 : Math.min(Number(s.until) || 0, start + DAY), // so it doesn't stay closed forever if the clock was set back
  }
  const m = s.mark, whole = !!m && Number.isFinite(m.at) && m.n >= 0 && m.n <= RIGHTS.max && PACE.some(([, every]) => every === m.every)
  state.mark = whole ? { n: m.n, at: Math.min(m.at, start), every: m.every } : markOf(state.sent.search, state.empty)
  // Up to 0.28.0 a search the site didn't understand could close the app for hours. Such a pause ends with the update, but not if a real no or a full limit came at about the same time
  const last = state.faults.at(-1), real = Math.max(-Infinity, ...state.firm!, ...state.full!)
  if (last && state.until > start && Array.isArray(s.firm) && !state.silent && real < last - 60_000) state.until = Math.min(state.until, start + UNLOCK)
  const f = s.front, sane = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= LEARN.from - LEARN.less && (n as number) <= 1000
  if (f && sane(f.five) && sane(f.ten) && Number.isFinite(f.at)) state.front = { five: f.five, ten: f.ten, at: Math.min(f.at, start), ...(f.again === true ? { again: true } : {}) }
  const pause = (now: number, ms: number) => { state.until = Math.max(state.until, now + ms) }
  /** Requests of both kinds in the last ten minutes, oldest first. */
  const both = (now: number): number[] => Object.values(state.sent).flatMap((l) => l.slice(l.length - after(l, now - TEN * 1000))).map((t) => Math.min(t, now)).sort((a, b) => a - b)
  /** How many of them may already have gone out, in how many seconds, when a search follows; listings may go two further. */
  const shared = (now: number): (readonly [most: number, seconds: number])[] => { const l = state.front; return l && l.at > now - (l.again ? DAY : LEARN.once) ? [[l.again ? Math.min(BOTH.search, l.five - 2) : BOTH.search, FIVE], [l.ten - 2, TEN]] : [[BOTH.search, FIVE]] }
  /** When the last refusal came, a full limit too. An answer that comes during the silence after it belongs to it. */
  const refused = (now: number): number => Math.max(state.faults.at(-1) ?? 0, state.full?.at(-1) ?? 0) || now
  const since = (now: number): number => (state.until > now && !state.silent ? refused(now) : now)
  return {
    /** 0 if a request can be sent now, otherwise the moment it can. */
    readyAt(kind: Kind, now: number): number {
      const sent = times(state.sent[kind], now)
      let at = state.until > now ? state.until : 0
      if (kind === 'search') { const n = leftAt(state.mark!, now); if (n < 1 - 1e-9) at = Math.max(at, Math.ceil(now + (1 - n) * state.mark!.every)) }
      for (const [max, sec] of CEILING[kind]) { if (after(sent, now - sec * 1000) >= max) at = Math.max(at, sent[sent.length - max]! + sec * 1000) }
      const all = both(now)
      for (const [most, sec] of shared(now)) { const m = most + BOTH[kind] - BOTH.search; if (after(all, now - sec * 1000) > m) at = Math.max(at, all[all.length - m - 1]! + sec * 1000) }
      return at
    },
    /** Called before the request, so it counts even if no answer ever comes. */
    spend(kind: Kind, now: number): void { state = { ...state, sent: { ...state.sent, [kind]: [...times(state.sent[kind], now), now] } }; if (kind === 'search') state.mark = spent(state.mark!, now, state.sent.search.length) },
    /** The search sent at this moment found nothing: the player gets it back. Every ceiling still counts it, because the site does. */
    free(at: number, now: number): void { state.empty = times([...(state.empty ?? []), at], now); state.mark = { ...state.mark!, n: Math.min(RIGHTS.max, state.mark!.n + 1) } },
    /** The site refused. firm: it said no or wants a break. Otherwise it only didn't like the search: that never adds up over the day. asked: the wait it asked for. During a silence it counts as well, but as part of the refusal that started it. */
    fault(now: number, firm = false, asked = 0): void {
      const at = since(now), before = times(state.firm, now, DAY).filter((t) => t !== at)
      state.faults = [...times(state.faults, now, DAY), at]; state.silent = 0
      if (firm) { state.firm = [...before, at]; pause(now, Math.max(step(LADDER, state.firm.length), REFUSED[before.length ? 1 : 0], asked)); return }
      const hard = new Set(state.firm), soft = state.faults.filter((t) => !hard.has(t))
      pause(now, Math.max(SOFT.find((x) => soft.filter((t) => t > now - x.within).length > x.over)?.wait ?? 0, asked)) // none: it came during the silence after a real no and belongs to it
    },
    /** The search limit of the site is full, and it said how long to wait (asked). Two searches on their way at the same time are one. front: not GGG's own limit, but what stands in front of it, see BOTH. */
    limited(now: number, asked: number, front = false): void {
      const at = since(now), was = state.front
      if (front && at === now) { const all = both(now), five = after(all, now - FIVE * 1000); if (five >= LEARN.from && five <= BOTH.fetch + 1) state.front = { five: five - LEARN.less, ten: after(all, now - TEN * 1000) - LEARN.less, at: now, ...(was && was.at > now - DAY ? { again: true } : {}) } }
      const before = times(state.full, now, FULL.within).filter((t) => t !== at)
      state.full = [...before, at]
      if (before.length + 1 >= FULL.most) { this.fault(now, true, asked + FULL.more); return }
      state.silent = 0; pause(now, asked + FULL.more)
    },
    /** No answer came, or the site is down. During a silence this can only be a request sent before it: it changes nothing, and it doesn't hide that the site refused. */
    noAnswer(now: number): void { if (state.until > now) return; state.silent++; pause(now, step(SILENT, state.silent)) },
    /** A good answer. During a silence it doesn't end it, see above. */
    fine(now: number): void { if (state.until <= now) state.silent = 0 },
    /** Lock of the search screen; short waits (like three searches in ten seconds) are not a lock. */
    lock(now: number): Lock | null {
      if (state.until > now && !state.silent && state.until - refused(now) >= REFUSED[0]) return { until: state.until, why: 'site' } // small refusals, like a filter error, mean a short wait, not a lock
      const [max, sec] = CEILING.search.at(-1)!, live = times(state.sent.search, now).filter((t) => t > now - sec * 1000)
      return live.length >= max ? { why: 'long', until: live[live.length - max]! + sec * 1000 } : null
    },
    /** Searches left, and the moments at which the used ones come back, one by one. */
    rights(now: number): Rights {
      const sent = times(state.sent.search, now), all = both(now), rules = shared(now), { every } = state.mark!, n = leftAt(state.mark!, now), back: number[] = []
      const room = (n: number, at: number) => Math.min(roomAt(sent, n, at), ...rules.map(([most, sec]) => Math.max(0, Math.floor((most + 2 - after(all, at - sec * 1000)) / 2)))), left = room(n, now)
      const moments = [...Array.from({ length: RIGHTS.max }, (_, k) => Math.ceil(now + (Math.floor(n + 1e-9) + 1 + k - n) * every)), ...CEILING.search.slice(2).flatMap(([, sec]) => sent.map((t) => t + sec * 1000)), ...rules.flatMap(([, sec]) => all.map((t) => t + sec * 1000))]
      for (const at of moments.filter((t) => t > now).sort((a, b) => a - b)) { if (left + back.length >= RIGHTS.max) break; const then = room(Math.min(RIGHTS.max, n + (at - now) / every), at); while (left + back.length < then) back.push(at) }
      return { left, max: RIGHTS.max, back, every }
    },
    /** Is it keeping silent right now (not the same as a full limit). */
    resting: (now: number): boolean => state.until > now,
    /** What goes to disk; a pause that is over isn't written, so it can't start again when the clock is set back. */
    state: (now: number): GuardState => ({ ...state, until: state.until > now ? state.until : 0 }),
  }
}

/** Good for one use: given when the user presses something, used up when a search starts. They don't add up. */
export function createTicket(now: () => number, life = 5000) {
  let at = -Infinity
  return { give(): void { at = now() }, take(): boolean { const ok = now() - at < life; at = -Infinity; return ok } }
}
