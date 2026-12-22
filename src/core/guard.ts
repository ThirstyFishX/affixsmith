/**
 * Safety net for the market search. limits.ts follows the limit the site reports; the rules here don't depend on the site or on
 * limits.ts, so even with a bug the number of requests can't go past them:
 *  1. Ceiling: three quarters of what the site allows at most (22 in five minutes instead of 30, 450 in six hours instead of 600;
 *     browsers and other programs on the same connection use up the same counter). Restarting the app doesn't reset it. The user sees
 *     it as searches left: there are 12, and one comes back every 15 seconds until the 22 of the last five minutes are used. When all
 *     are gone, only the next one has to be waited for. There is no limit per day, because the site has none.
 *     A search that finds nothing gives its one back, see free(). The site counts it all the same, so the ceilings do, too.
 *  2. Silence: every time the site refuses a request (4xx) the pause gets longer. GGG wrote that it looks for abuse in refused
 *     requests; it has locked accounts that kept going after being refused. When only its search limit is full, it says how long to
 *     wait, and the app waits exactly that and a little more, see limited().
 *  3. Ticket (createTicket): no search starts without a real click or key press, and one press makes one search at most.
 */
export type Kind = 'search' | 'fetch'
const DAY = 86_400_000, LONGEST = 21_600_000
export const CEILING: Record<Kind, readonly (readonly [max: number, seconds: number])[]> = {
  search: [[3, 10], [11, 60], [22, 300], [150, 3600], [450, 21_600]],
  fetch: [[4, 10], [14, 60], [30, 300], [250, 3600], [750, 21_600]],
}
/** Seconds of silence after the 1st, 2nd, 3rd... refusal in the last day; the last value repeats. */
export const LADDER = [30, 120, 900, 3600, 21_600] as const
/** Searches left: at most `max` add up, one comes back every `every` ms. */
export const RIGHTS = { max: 12, every: 15_000 } as const
/** The shortest silence (ms) after the site said no or wants a break: the first time in a day, and every time after that. If the site itself asks for longer, that counts. */
export const REFUSED = [300_000, 600_000] as const
/** Added (ms) to the wait the site asks for when its limit is full, since its clock and ours don't agree to the second. After this many full limits in an hour something is wrong, and it counts as any other refusal. */
export const FULL = { more: 5000, most: 3, within: 3_600_000 } as const
/** sent: the searches of the last day, oldest first. Returns what is left right now, with the fraction. */
export function rightsLeft(sent: readonly number[], now: number): number {
  let n: number = RIGHTS.max, at = -Infinity
  for (const t of sent) { n = Math.max(0, Math.min(RIGHTS.max, n + (t - at) / RIGHTS.every) - 1); at = t }
  return Math.min(RIGHTS.max, n + (now - at) / RIGHTS.every)
}
/** The same, but never more than the ceilings for five minutes, an hour and six hours still allow. paid: those of them that found something. */
function roomAt(sent: readonly number[], paid: readonly number[], now: number): number {
  const room = CEILING.search.slice(2).map(([max, sec]) => max - sent.filter((t) => t > now - sec * 1000).length)
  return Math.max(0, Math.min(Math.floor(rightsLeft(paid, now) + 1e-9), ...room))
}
export interface Rights { left: number; max: number; back: number[]; /** Usual time between two of them, for the bar. */ every: number }
/** Why search is closed for longer: the ceiling for an hour or for six hours is reached, others on the same connection need the room (main/trade.ts), or the site refused. */
export interface Lock { until: number; why: 'hour' | 'long' | 'others' | 'site' }
/** Seconds to wait when no answer comes (no internet, site down), by how many times in a row. */
const SILENT = [5, 30, 120, 600] as const
const step = (l: readonly number[], n: number) => l[Math.min(n, l.length) - 1]! * 1000

export interface GuardState { sent: Record<Kind, number[]>; /** Those of the searches that found nothing. */ empty?: number[]; faults: number[]; /** Those of them where the site said no or wanted a break. */ firm?: number[]; /** When the limit of the site was full, in the last hour. */ full?: number[]; silent: number; until: number }
const times = (x: unknown, now: number, back = LONGEST): number[] => (Array.isArray(x) ? x : []).filter((t): t is number => Number.isFinite(t) && t > now - back).map((t) => Math.min(t, now)).sort((a, b) => a - b)

/** saved: what is on disk. undefined means the first run; a record that can't be read counts as "just refused". */
export function createGuard(saved: unknown, start: number) {
  const s = (saved ?? {}) as Partial<GuardState>, broken = saved !== undefined && (!saved || typeof saved !== 'object' || !s.sent || !Array.isArray(s.sent.search) || !Array.isArray(s.sent.fetch))
  let state: GuardState = {
    sent: { search: times(s.sent?.search, start), fetch: times(s.sent?.fetch, start) }, empty: times(s.empty, start), faults: times(s.faults, start, DAY), firm: times(s.firm, start, DAY), full: times(s.full, start, FULL.within), silent: Number(s.silent) || 0,
    until: broken ? start + 60_000 : Math.min(Number(s.until) || 0, start + DAY), // so it doesn't stay closed forever if the clock was set back
  }
  /** The searches that used one up: all but the empty ones. */
  const paid = (sent: readonly number[]): number[] => { const gone = state.empty ?? []; let i = 0; return sent.filter((t) => { while (gone[i]! < t) i++; return gone[i] === t ? !++i : true }) } // both are sorted
  const pause = (now: number, ms: number) => { state.until = Math.max(state.until, now + ms) }
  /** When the last refusal came, a full limit too. An answer that comes during the silence after it belongs to it. */
  const refused = (now: number): number => Math.max(state.faults.at(-1) ?? 0, state.full?.at(-1) ?? 0) || now
  const since = (now: number): number => (state.until > now && !state.silent ? refused(now) : now)
  return {
    /** 0 if a request can be sent now, otherwise the moment it can. */
    readyAt(kind: Kind, now: number): number {
      const sent = times(state.sent[kind], now)
      let at = state.until > now ? state.until : 0
      if (kind === 'search') { const n = rightsLeft(paid(sent), now); if (n < 1) at = Math.max(at, Math.ceil(now + (1 - n) * RIGHTS.every)) }
      for (const [max, sec] of CEILING[kind]) { const live = sent.filter((t) => t > now - sec * 1000); if (live.length >= max) at = Math.max(at, live[live.length - max]! + sec * 1000) }
      return at
    },
    /** Called before the request, so it counts even if no answer ever comes. */
    spend(kind: Kind, now: number): void { state = { ...state, sent: { ...state.sent, [kind]: [...times(state.sent[kind], now), now] } } },
    /** The search sent at this moment found nothing: the player gets it back. Every ceiling still counts it, because the site does. */
    free(at: number, now: number): void { state.empty = times([...(state.empty ?? []), at], now) },
    /** The site refused. firm: it said no or wants a break, it didn't just dislike a filter. asked: the wait it asked for. During a silence it counts as well, but as part of the refusal that started it. */
    fault(now: number, firm = false, asked = 0): void {
      const at = since(now), before = times(state.firm, now, DAY).filter((t) => t !== at)
      state.faults = [...times(state.faults, now, DAY), at]; state.silent = 0
      if (firm) state.firm = [...before, at]
      pause(now, Math.max(step(LADDER, state.faults.length), firm ? REFUSED[before.length ? 1 : 0] : 0, asked))
    },
    /** The search limit of the site is full, and it said how long to wait (asked). Two searches on their way at the same time are one. */
    limited(now: number, asked: number): void {
      const at = since(now), before = times(state.full, now, FULL.within).filter((t) => t !== at)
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
      const sent = times(state.sent.search, now), full = ([why, i]: ['hour' | 'long', number]): Lock | null => { const [max, sec] = CEILING.search[i]!, live = sent.filter((t) => t > now - sec * 1000); return live.length >= max ? { why, until: live[live.length - max]! + sec * 1000 } : null }
      return [full(['hour', 3]), full(['long', 4])].filter((x): x is Lock => !!x).sort((a, b) => b.until - a.until)[0] ?? null
    },
    /** Searches left, and the moments at which the used ones come back, one by one. */
    rights(now: number): Rights {
      const sent = times(state.sent.search, now), used = paid(sent), left = roomAt(sent, used, now), n = rightsLeft(used, now), back: number[] = []
      const moments = [...Array.from({ length: RIGHTS.max }, (_, k) => Math.ceil(now + (Math.floor(n + 1e-9) + 1 + k - n) * RIGHTS.every)), ...CEILING.search.slice(2).flatMap(([, sec]) => sent.map((t) => t + sec * 1000))]
      for (const at of moments.filter((t) => t > now).sort((a, b) => a - b)) { if (left + back.length >= RIGHTS.max) break; while (left + back.length < roomAt(sent, used, at)) back.push(at) }
      return { left, max: RIGHTS.max, back, every: RIGHTS.every }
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
