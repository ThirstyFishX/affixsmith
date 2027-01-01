import { PLUS, REPO } from '../core/brand.ts'

/**
 * The only door of the app to the internet: it only goes to the addresses below, and each one has a ceiling that can't be passed.
 * Even if every rule above this one (guard.ts, limits.ts, prices.ts, scout.ts) breaks, a bug can't send a flood of requests.
 * No request carries cookies, and redirects aren't followed. The script that builds the data has its own brake in src/data/source.ts.
 */
const HOSTS: Record<string, readonly (readonly [max: number, seconds: number])[]> = {
  'www.pathofexile.com': [[24, 10], [72, 300], [1590, 21_600]], // the ceilings for searches and for listings in guard.ts together
  'web.poecdn.com': [[20, 60], [40, 600], [80, 3600]],
  'api.poe2scout.com': [[12, 60], [40, 600], [120, 3600]],
  // The first press of the stash key loads the pictures of everything that has a price, about 1300 of them; after that they are on the disk
  'repoe-fork.github.io': [[1800, 60], [3000, 3600]],
  'raw.githubusercontent.com': [[6, 60], [20, 3600]],
  // New versions of the app: a request is the whole setup or the rest of it
  'github.com': [[4, 600], [8, 3600], [20, 86_400]],
  'release-assets.githubusercontent.com': [[4, 600], [8, 3600], [20, 86_400]],
}
/** Of github.com only the files of this project's releases, and those of Plus+ for whoever switches to it. */
const ONLY: Record<string, readonly string[]> = { 'github.com': [`/${REPO}/releases/download/`, `/${PLUS}/releases/download/`] }
export type Send = (url: string, init?: RequestInit) => Promise<Response>
/** `where` asks an address where it redirects to. Nothing is followed on its own: the answer has to come through this door again. */
export type Wire = Send & { where: (url: string, headers?: Record<string, string>) => Promise<string> }

/** How long to wait before GitHub is asked again. Without an answer it is asked sooner: after 2 minutes, then after twice as long each time. */
export const askAgain = (fails: number, every: number): number => (fails ? Math.min(every, 120_000 * 2 ** (fails - 1)) : every)

export function createWire(d: { fetch: Send; hop?: (url: string, headers: Record<string, string>) => Promise<string>; now: () => number; log: (s: string) => void }): Wire {
  const sent = new Map<string, number[]>(), blown = new Set<string>()
  const pass = (url: string) => {
    const u = new URL(url), rules = HOSTS[u.hostname]
    if (u.protocol !== 'https:' || u.port || u.username || !rules || !(ONLY[u.hostname] ?? ['/']).some((p) => u.pathname.startsWith(p))) throw new Error('address not allowed')
    const now = d.now(), list = (sent.get(u.hostname) ?? []).filter((t) => t > now - 86_400_000)
    if (rules.some(([max, s]) => list.filter((t) => t > now - s * 1000).length >= max)) {
      if (!blown.has(u.hostname)) d.log(`request fuse blown: ${u.hostname}`)
      blown.add(u.hostname)
      throw new Error('request fuse')
    }
    blown.delete(u.hostname)
    sent.set(u.hostname, [...list, now])
  }
  const send: Send = async (url, init) => { pass(url); return d.fetch(url, { ...init, credentials: 'omit', redirect: 'error' }) }
  return Object.assign(send, { where: async (url: string, headers: Record<string, string> = {}) => { pass(url); if (!d.hop) throw new Error('address not allowed'); return d.hop(url, headers) } })
}
