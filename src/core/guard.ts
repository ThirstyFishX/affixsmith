/**
 * Safety net for the market search. limits.ts follows the limit the site reports; the rules here don't depend on the site or on
 * limits.ts, so even with a bug the number of requests can't go past them:
 *  1. Ceiling: under three quarters of what the site allows (22 in five minutes instead of 30; browsers and other programs on the
 *     same connection use up the same counter). Restarting the app doesn't reset it. The user sees it as searches left: there are 12,
 *     and one comes back every 15 seconds until the 22 of the last five minutes are used. When all are gone, search is locked for 10 minutes.
 *  2. Silence: every time the site refuses a request (4xx) the pause gets longer. GGG wrote that it looks for abuse in refused
 *     requests; it has locked accounts that kept going after being refused.
 *  3. Ticket (createTicket): no search starts without a real click or key press, and one press makes one search at most.
 */
export type Kind = 'search' | 'fetch'
const DAY = 86_400_000
export const CEILING: Record<Kind, readonly (readonly [max: number, seconds: number])[]> = {
  search: [[3, 10], [11, 60], [22, 300], [80, 3600], [300, 86_400]],
  fetch: [[4, 10], [14, 60], [30, 300], [150, 3600], [600, 86_400]],
}
/** Seconds of silence after the 1st, 2nd, 3rd... refusal in the last day; the last value repeats. */
export const LADDER = [30, 120, 900, 3600, 21_600] as const
/** Searches left: at most `max` add up, one comes back every `every` ms; when they run out, search is closed for `lock` ms. */
export const RIGHTS = { max: 12, every: 15_000, lock: 600_000 } as const
/** sent: the searches of the last day, oldest first. Returns what is left right now, with the fraction. */
export function rightsLeft(sent: readonly number[], now: number): number {
  let n: number = RIGHTS.max, at = -Infinity
  for (const t of sent) { n = Math.max(0, Math.min(RIGHTS.max, n + (t - at) / RIGHTS.every) - 1); at = t }
  return Math.min(RIGHTS.max, n + (now - at) / RIGHTS.every)
}
/** The same, but never more than the five minute, hourly and daily ceilings still allow. */
function roomAt(sent: readonly number[], now: number): number {
  const room = CEILING.search.slice(2).map(([max, sec]) => max - sent.filter((t) => t > now - sec * 1000).length)
  return Math.max(0, Math.min(Math.floor(rightsLeft(sent, now) + 1e-9), ...room))
}
export interface Rights { left: number; max: number; back: number[]; /** Usual time between two of them, for the bar. */ every: number }
/** Why search is closed: none left, the hourly or daily ceiling is reached, or the site refused. */
export interface Lock { until: number; why: 'spent' | 'hour' | 'day' | 'site' }
/** Seconds to wait when no answer comes (no internet, site down), by how many times in a row. */
const SILENT = [5, 30, 120, 600] as const
const step = (l: readonly number[], n: number) => l[Math.min(n, l.length) - 1]! * 1000

export interface GuardState { sent: Record<Kind, number[]>; faults: number[]; silent: number; until: number; /** End of the lock set when no searches are left. */ lock: number }
const times = (x: unknown, now: number): number[] => (Array.isArray(x) ? x : []).filter((t): t is number => Number.isFinite(t) && t > now - DAY).map((t) => Math.min(t, now)).sort((a, b) => a - b)

/** saved: what is on disk. undefined means the first run; a record that can't be read counts as "just refused". */
export function createGuard(saved: unknown, start: number) {
  const s = (saved ?? {}) as Partial<GuardState>, broken = saved !== undefined && (!saved || typeof saved !== 'object' || !s.sent || !Array.isArray(s.sent.search) || !Array.isArray(s.sent.fetch))
  let state: GuardState = {
    sent: { search: times(s.sent?.search, start), fetch: times(s.sent?.fetch, start) }, faults: times(s.faults, start), silent: Number(s.silent) || 0,
    until: broken ? start + 60_000 : Math.min(Number(s.until) || 0, start + DAY), lock: Math.min(Number(s.lock) || 0, start + RIGHTS.lock), // so it doesn't stay locked forever if the clock was set back
  }
  const pause = (now: number, ms: number) => { state.until = Math.max(state.until, now + ms) }
  return {
    /** 0 if a request can be sent now, otherwise the moment it can. */
    readyAt(kind: Kind, now: number): number {
      const sent = times(state.sent[kind], now)
      let at = state.until > now ? state.until : 0
      if (kind === 'search') { // the lock only stops new searches, so the listings of the last one can still come
        if (state.lock > now) at = Math.max(at, state.lock)
        const n = rightsLeft(sent, now); if (n < 1) at = Math.max(at, Math.ceil(now + (1 - n) * RIGHTS.every))
      }
      for (const [max, sec] of CEILING[kind]) { const live = sent.filter((t) => t > now - sec * 1000); if (live.length >= max) at = Math.max(at, live[live.length - max]! + sec * 1000) }
      return at
    },
    /** Called before the request, so it counts even if no answer ever comes. */
    spend(kind: Kind, now: number): void { state = { ...state, sent: { ...state.sent, [kind]: [...times(state.sent[kind], now), now] } }; if (kind === 'search' && roomAt(state.sent.search, now) < 1) state.lock = now + RIGHTS.lock },
    /** The site refused. atLeast: the wait the site asked for. */
    fault(now: number, atLeast = 0): void { state.faults = [...times(state.faults, now), now]; state.silent = 0; pause(now, Math.max(step(LADDER, state.faults.length), atLeast)) },
    /** No answer came, or the site is down. */
    noAnswer(now: number): void { state.silent++; pause(now, step(SILENT, state.silent)) },
    fine(): void { state.silent = 0 },
    /** Lock of the search screen; short waits (like three searches in ten seconds) are not a lock. */
    lock(now: number): Lock | null {
      if (state.until > now && !state.silent && state.until - (state.faults.at(-1) ?? now) >= RIGHTS.lock) return { until: state.until, why: 'site' } // small refusals, like a filter error, mean a short wait, not a lock
      const sent = times(state.sent.search, now), full = ([why, i]: ['hour' | 'day', number]): Lock | null => { const [max, sec] = CEILING.search[i]!, live = sent.filter((t) => t > now - sec * 1000); return live.length >= max ? { why, until: live[live.length - max]! + sec * 1000 } : null }
      const all = [state.lock > now ? { why: 'spent' as const, until: state.lock } : null, full(['hour', 3]), full(['day', 4])].filter((x): x is Lock => !!x)
      return all.sort((a, b) => b.until - a.until)[0] ?? null
    },
    /** Searches left, and the moments at which the used ones come back, one by one. */
    rights(now: number): Rights {
      const sent = times(state.sent.search, now), left = roomAt(sent, now), n = rightsLeft(sent, now), back: number[] = []
      const moments = [...Array.from({ length: RIGHTS.max }, (_, k) => Math.ceil(now + (Math.floor(n + 1e-9) + 1 + k - n) * RIGHTS.every)), ...CEILING.search.slice(2).flatMap(([, sec]) => sent.map((t) => t + sec * 1000))]
      for (const at of moments.filter((t) => t > now).sort((a, b) => a - b)) while (left + back.length < roomAt(sent.filter((t) => t > at - DAY), at)) back.push(at)
      return { left, max: RIGHTS.max, back, every: RIGHTS.every }
    },
    /** Is it keeping silent right now (not the same as a full limit). */
    resting: (now: number): boolean => state.until > now,
    /** What goes to disk; a pause that is over isn't written, so it can't start again when the clock is set back. */
    state: (now: number): GuardState => ({ ...state, until: state.until > now ? state.until : 0, lock: state.lock > now ? state.lock : 0 }),
  }
}

/** Good for one use: given when the user presses something, used up when a search starts. They don't add up. */
export function createTicket(now: () => number, life = 5000) {
  let at = -Infinity
  return { give(): void { at = now() }, take(): boolean { const ok = now() - at < life; at = -Infinity; return ok } }
}
