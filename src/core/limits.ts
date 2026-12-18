/**
 * The search limit of the market site. The site writes the limit, and how much of it is used, in every answer:
 *   X-Rate-Limit-Rules: Ip            X-Rate-Limit-Ip: 5:10:60,30:300:1800       (max : seconds : penalty when exceeded)
 *                                     X-Rate-Limit-Ip-State: 1:10:0,4:300:0      (used : seconds : penalty still running)
 * The counter belongs to the IP address, so other programs in the same home use it up too. That's why the site's numbers count
 * and not our own, and we stop at three quarters of each limit: the rest is left for the browser and the other programs.
 */
export interface Tier { rule: string; max: number; /** ms */ window: number; /** Times of the requests in the window, oldest first. */ hits: number[] }
export interface Limits { tiers: Tier[]; /** End of the penalty given by the site (ms); 0 if there is none. */ until: number }

type Get = (name: string) => string | null
const seed = (rule: string, list: [number, number][]): Limits => ({ tiers: list.map(([max, s]) => ({ rule, max, window: s * 1000, hits: [] })), until: 0 })
/** Default limits until the first answer comes; what the site wrote on 18 December 2026. */
export const SEARCH_SEED = (): Limits => seed('Ip', [[5, 10], [15, 60], [30, 300], [600, 21600]])
/** The limit of the bulk listing address isn't known in advance; it goes very slowly until the site writes it. */
export const BULK_SEED = (): Limits => seed('Ip', [[2, 10], [6, 60], [15, 300], [200, 21600]])
export const FETCH_SEED = (): Limits => seed('Ip', [[12, 4], [16, 12], [50, 300], [1000, 21600]])

const alive = (t: Tier, now: number) => t.hits.filter((h) => h > now - t.window).map((h) => Math.min(h, now)) // if the clock was set back, a request that is now in the future counts as sent now
const usable = (max: number) => Math.max(1, Math.min(max - 1, Math.floor(max * 0.75)))

/** 0 if a request can be sent now, otherwise the moment it can (ms). */
export function readyAt(l: Limits, now: number): number {
  let at = l.until > now ? l.until : 0
  for (const t of l.tiers) {
    const live = alive(t, now), cap = usable(t.max)
    if (live.length >= cap) at = Math.max(at, live[live.length - cap]! + t.window)
  }
  return at
}
/** When a request is sent, so it counts even if no answer ever comes. */
export const spend = (l: Limits, now: number): Limits => ({ ...l, tiers: l.tiers.map((t) => ({ ...t, hits: [...alive(t, now), now] })) })

/** Corrects the counter from the headers of the answer. Requests with an unknown time (another program) count as sent now. */
export function learn(l: Limits, get: Get, now: number): Limits {
  let until = l.until
  const tiers: Tier[] = []
  for (const rule of (get('x-rate-limit-rules') ?? '').split(',').map((r) => r.trim()).filter(Boolean)) {
    const limit = (get(`x-rate-limit-${rule}`) ?? '').split(','), state = (get(`x-rate-limit-${rule}-state`) ?? '').split(',')
    limit.forEach((text, i) => {
      const [max = 0, s = 0] = text.split(':').map(Number), [used = 0, , penalty = 0] = (state[i] ?? '').split(':').map(Number)
      if (!(max > 0) || !(s > 0)) return
      const old = l.tiers.find((t) => t.rule === rule && t.max === max && t.window === s * 1000), mine = old ? alive(old, now) : []
      tiers.push({ rule, max, window: s * 1000, hits: used <= mine.length ? mine.slice(mine.length - used) : [...mine, ...Array<number>(used - mine.length).fill(now)] })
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
