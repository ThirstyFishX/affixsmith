import { T } from './lang.ts'

/**
 * Brake for "Open on site". The official site does the search and sets the limit, but every click is a search there. So that the
 * site doesn't make the user wait, the app stops one below each limit and doesn't open the page.
 * The numbers are the site's own (18 December 2026): 5 in 10 seconds, 15 a minute, 30 in 5 minutes, 600 in 6 hours.
 */
const TIERS = [[5, 10], [15, 60], [30, 300], [600, 21_600]] as const

/** The times stay in memory only; what was searched for isn't kept. */
export function createPace(now: () => number) {
  let times: number[] = []
  return {
    /** Returns 0 and counts it if the page may open; otherwise returns how many seconds to wait and doesn't count it. */
    take(): number {
      const t = now()
      times = times.filter((x) => x > t - TIERS.at(-1)![1] * 1000)
      const ready = Math.max(0, ...TIERS.map(([max, s]) => { const live = times.filter((x) => x > t - s * 1000); return live.length < max - 1 ? 0 : live[live.length - (max - 1)]! + s * 1000 }))
      if (ready > t) return Math.ceil((ready - t) / 1000)
      times.push(t)
      return 0
    },
  }
}
export const inWords = (s: number): string => (s > 3540 ? T(`${Math.floor(Math.ceil(s / 60) / 60)} h ${Math.ceil(s / 60) % 60} min`, `${Math.floor(Math.ceil(s / 60) / 60)} saat ${Math.ceil(s / 60) % 60} dakika`) : s >= 60 ? T(`${Math.floor(s / 60)} min ${s % 60} sec`, `${Math.floor(s / 60)} dakika ${s % 60} saniye`) : T(`${s} sec`, `${s} saniye`))
