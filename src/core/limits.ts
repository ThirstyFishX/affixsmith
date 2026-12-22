/**
 * The search limit of the market site. The site writes the limit, and how much of it is used, in every answer:
 *   X-Rate-Limit-Rules: Ip            X-Rate-Limit-Ip: 5:10:60,30:300:1800       (max : seconds : penalty when exceeded)
 *                                     X-Rate-Limit-Ip-State: 1:10:0,4:300:0      (used : seconds : penalty still running)
 * The counter belongs to the IP address, so other programs in the same home use it up too. That's why the site's numbers count
 * and not our own. We stop at nine tenths of each limit, and at three quarters as soon as the browser or another program searches, too.
 * What the site counts beyond our own requests was sent by somebody else. They don't know about us and won't stop, and the penalty
 * would hit both, so the next requests at their pace are left room for as well.
 */
export interface Tier {
  rule: string; max: number; /** ms */ window: number; /** Times of our own requests, oldest first. */ hits: number[]
  /** Requests of others, by when we heard of them. */ theirs?: number[]
}
export interface Limits { tiers: Tier[]; /** End of the penalty given by the site (ms); 0 if there is none. */ until: number }

type Get = (name: string) => string | null
const seed = (rule: string, list: [number, number][]): Limits => ({ tiers: list.map(([max, s]) => ({ rule, max, window: s * 1000, hits: [] })), until: 0 })
/** Default limits until the first answer comes; what the site wrote on 18 December 2026. */
export const SEARCH_SEED = (): Limits => seed('Ip', [[5, 10], [15, 60], [30, 300], [600, 21600]])
/** The limit of the bulk listing address isn't known in advance; it goes very slowly until the site writes it. */
export const BULK_SEED = (): Limits => seed('Ip', [[2, 10], [6, 60], [15, 300], [200, 21600]])
export const FETCH_SEED = (): Limits => seed('Ip', [[12, 4], [16, 12], [50, 300], [1000, 21600]])

const live = (list: readonly number[] | undefined, window: number, now: number): number[] => (list ?? []).filter((h) => h > now - window).map((h) => Math.min(h, now)) // if the clock was set back, a request that is now in the future counts as sent now
const usable = (max: number, share: number) => Math.max(1, Math.min(max - 1, Math.floor(max * share)))
/** Part of a limit we use on our own, and the part when others were heard of in the last minutes (for the limits of hours: in those hours). */
const ALONE = 0.9, TOGETHER = 0.75, LATELY = 300_000
const company = (l: Limits, t: Tier, now: number): boolean => l.tiers.some((x) => x.rule === t.rule && live(x.theirs, Math.min(x.window, Math.max(t.window, LATELY)), now).length > 0)

/** The site's clock and ours don't agree to the second: so long (ms) after its window one of our own requests is still recognised. */
const SLACK = 10_000
/** Windows (ms) in which others and we can break the limit together before either notices. Shorter ones are over before it matters. */
const shared = (t: Tier): boolean => t.window >= 120_000
const MINUTES = 900_000
/** How much of such a limit others and we may fill together: in minutes, and in hours, where it is known better. Of the one for hours this part is always ours, however much the others search. */
const SHARE = 0.8, SHARE_LONG = 0.9, OURS = 0.4
/** How many requests of others the window will hold if they go on as they do now. */
function coming(l: Limits, t: Tier, now: number): number {
  const theirs = live(t.theirs, t.window, now)
  if (!theirs.length) return 0
  if (t.window > MINUTES) return Math.max(theirs.length, Math.ceil((theirs.length * t.window) / Math.max(t.window / 6, now - Math.min(theirs[0]!, ...t.hits.slice(0, 1)))))
  return Math.max(theirs.length, ...l.tiers.filter((x) => x.rule === t.rule && x.window >= 30_000 && x.window < t.window).map((x) => { const n = live(x.theirs, x.window, now).length; return n > 1 ? Math.ceil((n * t.window) / x.window) : 0 })) // one on its own is no pace
}
/** Until when others leave no room for one more of ours in this window; 0 if there is room. */
function crowdedUntil(l: Limits, t: Tier, now: number): number {
  const mine = live(t.hits, t.window, now), n = coming(l, t, now), long = t.window > MINUTES, room = Math.max(long ? Math.floor(t.max * OURS) : 1, Math.floor(t.max * (long ? SHARE_LONG : SHARE)) - n)
  if (!n || mine.length < room) return 0
  // In minutes their pace changes quickly, so it is looked at again when the last minute is over
  return Math.min(mine[mine.length - room]! + t.window, long ? Infinity : now + 60_000)
}

/** 0 if a request can be sent now, otherwise the moment it can (ms). */
export function readyAt(l: Limits, now: number): number {
  let at = l.until > now ? l.until : 0
  for (const t of l.tiers) {
    const all = [...live(t.hits, t.window, now), ...live(t.theirs, t.window, now)].sort((a, b) => a - b), cap = usable(t.max, company(l, t, now) ? TOGETHER : ALONE)
    if (all.length >= cap) at = Math.max(at, all[all.length - cap]! + t.window)
    if (shared(t)) at = Math.max(at, crowdedUntil(l, t, now))
  }
  return at
}
/** Is somebody else searching from this address, too? */
export const othersToo = (l: Limits, now: number): boolean => l.tiers.some((t) => t.window >= 30_000 && live(t.theirs, t.window, now).length > 1)
/** When a request is sent, so it counts even if no answer ever comes. */
export const spend = (l: Limits, now: number): Limits => ({ ...l, tiers: l.tiers.map((t) => ({ ...t, hits: [...live(t.hits, t.window + SLACK, now), now] })) })

/** Corrects the counter from the headers of the answer. open: requests of ours still on their way, which the site may not have counted yet. */
export function learn(l: Limits, get: Get, now: number, open = 0): Limits {
  let until = l.until
  const tiers: Tier[] = []
  for (const rule of (get('x-rate-limit-rules') ?? '').split(',').map((r) => r.trim()).filter(Boolean)) {
    const limit = (get(`x-rate-limit-${rule}`) ?? '').split(','), state = (get(`x-rate-limit-${rule}-state`) ?? '').split(',')
    limit.forEach((text, i) => {
      const [max = 0, s = 0] = text.split(':').map(Number), [used = 0, , penalty = 0] = (state[i] ?? '').split(':').map(Number)
      if (!(max > 0) || !(s > 0)) return
      const window = s * 1000, old = l.tiers.find((t) => t.rule === rule && t.window === window), hits = live(old?.hits, window + SLACK, now), mine = live(hits, window, now), known = live(old?.theirs, window, now)
      const more = used - hits.length - known.length, less = mine.length - open + known.length - used, /** The fewest of ours it can be. */ least = used + open
      const theirs = more > 0 ? [...known, ...Array<number>(Math.min(more, max)).fill(now)] : known.slice(Math.max(0, Math.min(known.length, less)))
      tiers.push({ rule, max, window, hits: least < mine.length ? mine.slice(mine.length - Math.max(0, least)) : hits, ...(theirs.length ? { theirs } : {}) })
      if (penalty > 0) until = Math.max(until, now + penalty * 1000)
    })
  }
  return { tiers: tiers.length ? tiers : l.tiers, until }
}
/** Answer 429: the time the site wrote (seconds or a date), or one minute if it wrote none; ms. */
export function askedWait(retryAfter: string | null, now: number): number {
  const s = Number(retryAfter), date = Date.parse(retryAfter ?? '') - now
  return retryAfter && s > 0 ? s * 1000 : date > 0 ? Math.max(60_000, date) : 60_000
}
