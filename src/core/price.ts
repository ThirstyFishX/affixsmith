import { T, locale } from './lang.ts'

/**
 * Prices of crafting items, worked out from GGG's public "Currency Exchange" summaries: trades that really happened in the
 * in-game exchange window. The data is hourly; the hour in progress never comes.
 */
export const HOUR = 3600
const EX = 'CurrencyAddModToRare', DIVINE = 'CurrencyModValues', CHAOS = 'CurrencyRerollRare'
const QUOTES = [EX, DIVINE, CHAOS]
/** How many units are enough; once reached, older hours are not looked at. */
const ENOUGH = 30

/** [league, item, currency, units of the item, units of the currency]; items by the last part of their id in the game. */
export type Trade = [league: string, item: string, quote: string, items: number, paid: number]
export interface Digest { id: number; trades: Trade[] }
/** p: price of one in Exalted, n: units counted. */
export interface Price { p: number; n: number; /** End of the newest hour it comes from (seconds); older than the last one if nobody traded it since. */ t?: number }
export interface PriceBook {
  league: string
  /** End of the hour covered by the last summary (seconds). */
  at: number
  divine: number | null
  items: Record<string, Price>
  /** Divine, Chaos and Exalted against each other; a pair nobody trades is left out. */
  rates: Rate[]
  /** Public leagues in the data, most trades first. A new league shows up here on its own with its first trades. */
  leagues: string[]
  /** How many hourly summaries it is based on. */
  hours: number
}
/**
 * What one orb is traded for in another, straight from the trades of these two. Working it out over Exalted would be off: the two ways differ
 * by up to a tenth. d: change since about a day before, if that is known.
 */
export interface Rate { of: Orb; for: Orb; p: number; n: number; t: number; d: number | null }
export type Orb = 'Divine Orb' | 'Chaos Orb' | 'Exalted Orb'
const PAIRS: [id: string, of: Orb, quote: string, to: Orb][] = [[DIVINE, 'Divine Orb', CHAOS, 'Chaos Orb'], [DIVINE, 'Divine Orb', EX, 'Exalted Orb'], [CHAOS, 'Chaos Orb', EX, 'Exalted Orb']]
/** A first start only has half a day; that isn't called a day. */
const DAY = 20 * HOUR
/** A league with few trades can be missing from a single hour; at least this many hours are needed before the choice is changed. */
const SURE_HOURS = 6
/** Has the league left the trade data (it ended, or the name was wrong)? */
export const isGone = (league: string, b: Pick<PriceBook, 'leagues' | 'hours'>): boolean => b.hours >= SURE_HOURS && b.leagues.length > 0 && !b.leagues.includes(league)
/** The league to use. One that was saved stays, whatever the data says; only a fresh install moves on from an old default to the busiest league. */
export const leagueFor = (league: string, saved: boolean, b: Pick<PriceBook, 'leagues' | 'hours'>): string => (!saved && isGone(league, b) ? b.leagues[0]! : league)

interface RawMarket { league: string; market_pair: [string, string]; volume_traded: Record<string, number> }
/** Checks the server's answer and makes it smaller; null if the hour hasn't closed yet. */
export function readDigest(id: number, raw: unknown): Digest | null {
  const d = raw as { next_change_id?: unknown; markets?: unknown }
  if (!d || typeof d.next_change_id !== 'number' || !Array.isArray(d.markets)) throw new Error('unexpected price answer')
  if (d.next_change_id <= id) return null
  const last = (s: string) => s.slice(s.lastIndexOf('/') + 1)
  const trades = (d.markets as RawMarket[]).flatMap((m): Trade[] => {
    const [a, b] = m.market_pair ?? [], va = Number(m.volume_traded?.[a]), vb = Number(m.volume_traded?.[b])
    if (!(va > 0 && vb > 0)) return []
    const x = last(a), y = last(b), one = (i: string, q: string, n: number, paid: number): Trade[] => (QUOTES.includes(q) ? [[m.league, i, q, n, paid]] : [])
    return [...one(x, y, va, vb), ...one(y, x, vb, va)]
  })
  return { id, trades }
}

/** Median weighted by units: one silly trade can't move the result. Once there are enough units, older hours are not used. */
function middle(list: { id: number; p: number; n: number }[]): Price | null {
  const used: { p: number; n: number }[] = []
  let units = 0, hour = Infinity, newest = 0
  for (const x of [...list].sort((a, b) => b.id - a.id)) {
    if (x.id < hour && units >= ENOUGH) break
    hour = x.id; units += x.n; used.push(x); newest ||= x.id + HOUR
  }
  let left = units / 2
  for (const x of used.sort((a, b) => a.p - b.p)) if ((left -= x.n) <= 0) return { p: x.p, n: units, t: newest }
  return null
}

export function priceBook(digests: Digest[], league: string): PriceBook | null {
  if (!digests.length) return null
  const count = new Map<string, number>(), by = new Map<string, { id: number; q: string; n: number; paid: number }[]>()
  for (const d of digests) for (const [l, i, q, n, paid] of d.trades) {
    count.set(l, (count.get(l) ?? 0) + 1)
    if (l !== league) continue
    const list = by.get(i) ?? []
    if (!list.length) by.set(i, list)
    list.push({ id: d.id, q, n, paid })
  }
  const rate = (i: string, quotes: Record<string, number>) => middle((by.get(i) ?? []).filter((t) => quotes[t.q]).map((t) => ({ id: t.id, p: (t.paid / t.n) * quotes[t.q]!, n: t.n })))
  const quotes: Record<string, number> = { [EX]: 1 }
  for (const q of [DIVINE, CHAOS]) { const r = rate(q, quotes); if (r) quotes[q] = r.p }
  const items: Record<string, Price> = {}
  for (const i of by.keys()) if (i !== EX) { const r = rate(i, quotes); if (r) items[i] = r }
  // One rate for Divine everywhere: the one the other prices were worked out with
  if (items[DIVINE] && quotes[DIVINE]) items[DIVINE].p = quotes[DIVINE]
  items[EX] = { p: 1, n: ENOUGH }
  const at = Math.max(...digests.map((d) => d.id)) + HOUR
  const rates = PAIRS.flatMap(([id, of, quote, to]): Rate[] => {
    const list = (by.get(id) ?? []).filter((t) => t.q === quote).map((t) => ({ id: t.id, p: t.paid / t.n, n: t.n })), now = middle(list), first = Math.min(...list.map((t) => t.id)), then = now && now.t! - HOUR - first >= DAY ? middle(list.filter((t) => t.id === first)) : null
    return now ? [{ of, for: to, p: now.p, n: now.n, t: now.t!, d: then && then.n >= ENOUGH ? now.p / then.p - 1 : null }] : []
  })
  return { league, at, divine: quotes[DIVINE] ?? null, items, rates, leagues: [...count].sort((a, b) => b[1] - a[1]).map(([l]) => l).filter((l) => !l.includes('(PL')), hours: digests.length }
}

/** Total of the items; the ones without a known price are counted separately. */
export interface Cost { ex: number; missing: string[]; /** Units of the least traded item: if it is small, the price can't be trusted. */ thin: number }
export function costOf(price: (name: string) => Price | null, names: Iterable<string>): Cost {
  const out: Cost = { ex: 0, missing: [], thin: Infinity }
  for (const n of names) { const x = price(n); if (x) { out.ex += x.p; out.thin = Math.min(out.thin, x.n) } else out.missing.push(n) }
  return out
}
/** Prices to compare, all in the same unit: Divine if the largest is worth at least one Divine, otherwise Exalted. */
export function sameUnit(ex: number, among: number[], divine: number | null): string {
  const big = divine !== null && Math.max(ex, ...among) >= divine, v = big ? ex / divine : ex
  const text = v > 0 && v < 0.01 ? T('<0.01', '<0,01') : v.toLocaleString(locale(), { maximumFractionDigits: v < 0.1 ? 2 : v < 10 ? 1 : 0 })
  return `${text} ${big ? 'Divine' : 'Exalted'}`
}
/** A price is given in the most valuable of the three currencies it comes to at least one of, like the sellers do: Divine, Chaos, or else Exalted. */
export function money(ex: number, divine: number | null, chaos: number | null = null): { amount: string; unit: 'Divine Orb' | 'Chaos Orb' | 'Exalted Orb' } {
  let unit: 'Divine Orb' | 'Chaos Orb' | 'Exalted Orb' = 'Exalted Orb', one = 1
  for (const [name, worth] of [['Chaos Orb', chaos], ['Divine Orb', divine]] as const) if (worth !== null && worth > one && ex >= worth) { unit = name; one = worth }
  const v = ex / one
  return { amount: v > 0 && v < 0.1 ? T('<0.1', '<0,1') : v.toLocaleString(locale(), { maximumFractionDigits: v < 10 ? 1 : 0 }), unit }
}
