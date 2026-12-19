/**
 * The only door of the app to the internet: it only goes to the addresses below, and each one has a ceiling that can't be passed.
 * Even if every rule above this one (guard.ts, limits.ts, prices.ts, scout.ts) breaks, a bug can't send a flood of requests.
 * No request carries cookies, and redirects aren't followed. The script that builds the data has its own brake in src/data/source.ts.
 */
const HOSTS: Record<string, readonly (readonly [max: number, seconds: number])[]> = {
  'www.pathofexile.com': [[6, 10], [24, 60], [55, 300], [420, 3600], [1300, 21_600]],
  'web.poecdn.com': [[20, 60], [40, 600], [80, 3600]],
  'api.poe2scout.com': [[12, 60], [40, 600], [120, 3600]],
  'repoe-fork.github.io': [[900, 60], [2500, 3600]],
  'raw.githubusercontent.com': [[6, 60], [20, 3600]],
}
export type Send = (url: string, init?: RequestInit) => Promise<Response>

export function createWire(d: { fetch: Send; now: () => number; log: (s: string) => void }): Send {
  const sent = new Map<string, number[]>(), blown = new Set<string>()
  return async (url, init) => {
    const u = new URL(url), rules = HOSTS[u.hostname]
    if (u.protocol !== 'https:' || u.port || !rules) throw new Error('address not allowed')
    const now = d.now(), list = (sent.get(u.hostname) ?? []).filter((t) => t > now - 86_400_000)
    if (rules.some(([max, s]) => list.filter((t) => t > now - s * 1000).length >= max)) {
      if (!blown.has(u.hostname)) d.log(`request fuse blown: ${u.hostname}`)
      blown.add(u.hostname)
      throw new Error('request fuse')
    }
    blown.delete(u.hostname)
    sent.set(u.hostname, [...list, now])
    return d.fetch(url, { ...init, credentials: 'omit', redirect: 'error' })
  }
}
