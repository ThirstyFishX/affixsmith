import fs from 'node:fs'
import { goodLeague } from '../core/market.ts'
import { readDays, readScout, type Day, type ScoutBook } from '../core/scout.ts'

/**
 * poe2scout fiyatlarını getirir ve son halini saklar. Kendi kendine indirmez: yalnızca pencere kullanılırken, eldeki veri
 * FRESH_MS'den eskiyse sorar. Yanıtlar o sitenin önbelleğinden gelir (beş dakikada bir yenilenir).
 */
export const SCOUT_URL = 'https://api.poe2scout.com/poe2/Leagues/'
const FRESH_MS = 10 * 60_000, RETRY_MS = 15 * 60_000, MAX_BYTES = 20_000_000
/** Aynı anda akılda tutulan lig sayısı; ligler arasında gidip gelmek yeniden indirmesin. */
const LEAGUES = 3
/** Yedi günlük geçmiş: eşya başına saatte bir, en çok bu kadar eşya; yalnızca bellekte. */
const DAYS_MS = 3_600_000, DAYS_KEEP = 60
export interface ScoutDeps {
  file: string
  fetch: (url: string) => Promise<{ ok: boolean; status: number; headers: { get(name: string): string | null }; text(): Promise<string> }>
  now: () => number
  log: (s: string) => void
  onChange: () => void
}
export function createScout(d: ScoutDeps) {
  /** En son kullanılan başta. Diske yalnızca sonuncusu yazılır. */
  let books: ScoutBook[] = [], busy = false, enabled = true, wanted = ''
  const bookOf = (league: string) => books.find((b) => b.league === league) ?? null, put = (b: ScoutBook) => { books = [b, ...books.filter((x) => x.league !== b.league)].slice(0, LEAGUES) }
  const days = new Map<string, { at: number; list: Promise<Day[] | null> }>()
  /** Lig başına: bu ana kadar yeniden sorma. */
  const quiet = new Map<string, number>(), DAYS = '\n'
  function load(): void {
    try { const b = JSON.parse(fs.readFileSync(d.file, 'utf8')) as ScoutBook; if (typeof b.league === 'string' && b.at <= d.now() && Array.isArray(b.quotes) && b.refs) put(b) } catch { /* henüz yok */ }
  }
  async function get(url: string, league: string): Promise<unknown> {
    const r = await d.fetch(url)
    if (!r.ok) {
      const after = Number(r.headers.get('retry-after'))
      quiet.set(league, d.now() + Math.max(r.status === 404 ? 6 * 3_600_000 : RETRY_MS, after > 0 ? after * 1000 : 0))
      throw new Error(`HTTP ${r.status}`)
    }
    const text = await r.text()
    if (text.length > MAX_BYTES) throw new Error('yanıt fazla büyük')
    return JSON.parse(text)
  }
  async function refresh(): Promise<void> {
    const league = wanted
    if (busy || !enabled || !goodLeague(league) || d.now() < (quiet.get(league) ?? 0) || d.now() - (bookOf(league)?.at ?? -Infinity) < FRESH_MS) return
    busy = true
    try {
      const base = `${SCOUT_URL}${encodeURIComponent(league)}/Items`, items = await get(base, league)
      const book = readScout(league, items, await get(`${base}/PriceHistory`, league), d.now())
      put(book)
      fs.writeFileSync(d.file, JSON.stringify(book))
      d.log(`piyasa: ${book.quotes.length} fiyat alındı`)
      d.onChange()
    } catch (e) {
      quiet.set(league, Math.max(quiet.get(league) ?? 0, d.now() + RETRY_MS))
      d.log(`piyasa: alınamadı (${e instanceof Error ? e.message : 'hata'})`)
    } finally { busy = false }
    if (wanted !== league) void refresh() // bu sırada lig değişti
  }
  load()
  return {
    refresh,
    book(league: string): ScoutBook | null { wanted = league.trim(); void refresh(); return enabled ? bookOf(wanted) : null },
    /** Bir eşyanın son günleri; yalnızca o eşyanın fiyatı ekrana gelince sorulur. Alınamazsa null. */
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
          else return null // bu eşyanın geçmişi yok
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
