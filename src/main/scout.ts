import fs from 'node:fs'
import { goodLeague } from '../core/market.ts'
import { readDays, readScout, type Day, type ScoutBook } from '../core/scout.ts'
import { saveFile } from './save-file.ts'

/**
 * Gets the poe2scout prices and keeps the latest ones. It doesn't download on its own: it only asks while the window is in use and the data
 * at hand is older than FRESH_MS. The answers come from that site's cache (renewed every five minutes).
 */
export const SCOUT_URL = 'https://api.poe2scout.com/poe2/Leagues/'
const FRESH_MS = 10 * 60_000, RETRY_MS = 15 * 60_000, MAX_BYTES = 20_000_000
/** Number of leagues kept in memory, so switching back and forth doesn't download again. */
const LEAGUES = 3
/** Seven-day history: once an hour per item, for at most this many items; in memory only. */
const DAYS_MS = 3_600_000, DAYS_KEEP = 60
export interface ScoutDeps {
  file: string
  fetch: (url: string) => Promise<{ ok: boolean; status: number; headers: { get(name: string): string | null }; text(): Promise<string> }>
  now: () => number
  log: (s: string) => void
  onChange: () => void
}
export function createScout(d: ScoutDeps) {
  /** Last used first. Only the latest one is written to disk. */
  let books: ScoutBook[] = [], busy = false, enabled = true, wanted = ''
  const bookOf = (league: string) => books.find((b) => b.league === league) ?? null, put = (b: ScoutBook) => { books = [b, ...books.filter((x) => x.league !== b.league)].slice(0, LEAGUES) }
  const days = new Map<string, { at: number; list: Promise<Day[] | null> }>()
  /** Per league: don't ask again before this moment. */
  const quiet = new Map<string, number>(), DAYS = '\n'
  function load(): void {
    try { const b = JSON.parse(fs.readFileSync(d.file, 'utf8')) as ScoutBook; if (typeof b.league === 'string' && b.at <= d.now() && Array.isArray(b.quotes) && b.refs) put(b) } catch { /* nothing saved yet */ }
  }
  async function get(url: string, league: string): Promise<unknown> {
    const r = await d.fetch(url)
    if (!r.ok) {
      const after = Number(r.headers.get('retry-after'))
      quiet.set(league, d.now() + Math.max(r.status === 404 ? 6 * 3_600_000 : RETRY_MS, after > 0 ? after * 1000 : 0))
      throw new Error(`HTTP ${r.status}`)
    }
    const text = await r.text()
    if (text.length > MAX_BYTES) throw new Error('answer too large')
    return JSON.parse(text)
  }
  async function refresh(): Promise<void> {
    const league = wanted, age = d.now() - (bookOf(league)?.at ?? -Infinity)
    // Below 0: the computer's clock was ahead when the prices came, so nobody knows how old they are
    if (busy || !enabled || !goodLeague(league) || d.now() < (quiet.get(league) ?? 0) || (age >= 0 && age < FRESH_MS)) return
    busy = true
    try {
      const base = `${SCOUT_URL}${encodeURIComponent(league)}/Items`, items = await get(base, league)
      const book = readScout(league, items, await get(`${base}/PriceHistory`, league), d.now())
      put(book)
      saveFile(d.file, JSON.stringify(book))
      d.log(`market prices: ${book.quotes.length} received`)
      d.onChange()
    } catch (e) {
      quiet.set(league, Math.max(quiet.get(league) ?? 0, d.now() + RETRY_MS))
      d.log(`market prices: not received (${e instanceof Error ? e.message : 'error'})`)
    } finally { busy = false }
    if (wanted !== league) void refresh() // the league changed in the meantime
  }
  load()
  return {
    refresh,
    book(league: string): ScoutBook | null { wanted = league.trim(); void refresh(); return enabled ? bookOf(wanted) : null },
    /** The last days of one item; only asked for when the price of that item comes on screen. null if it can't be had. */
    async days(league: unknown, id: unknown): Promise<Day[] | null> {
      if (!enabled || !goodLeague(league) || !Number.isSafeInteger(id) || (id as number) < 1) return null
      const key = `${league.trim()}/${id}`, old = days.get(key), now = d.now()
      if (old && now - old.at < DAYS_MS) return old.list
      if (now < (quiet.get(DAYS) ?? 0)) return null
      const list = (async () => {
        try {
          const r = await d.fetch(`${SCOUT_URL}${encodeURIComponent(league.trim())}/Items/${id}/DailyStatsHistory?dayCount=8`)
          if (r.ok) return readDays(JSON.parse((await r.text()).slice(0, 200_000)))
          if (r.status !== 404) quiet.set(DAYS, d.now() + Math.max(RETRY_MS, (Number(r.headers.get('retry-after')) || 0) * 1000))
          else return null // no history for this item
        } catch { quiet.set(DAYS, d.now() + RETRY_MS) }
        days.delete(key)
        return null
      })()
      days.set(key, { at: now, list })
      if (days.size > DAYS_KEEP) days.delete(days.keys().next().value!)
      return list
    },
    enable(on: boolean): void { enabled = on; d.onChange() },
  }
}
