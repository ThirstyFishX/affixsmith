import { goodCode } from './bulk.ts'

/**
 * Prices of uniques and of items that aren't sold in the exchange window: the public API of poe2scout.com. It needs no login and
 * nothing is asked from GGG; the request only contains the league name. The price is the cheapest listing according to that site,
 * and uniques are measured about twice a day, so the time of the measurement is always shown next to it.
 * When the price of a single item is opened, its seven-day history is asked for too; apart from the league name, that request only
 * contains the number of the item.
 */
const UNIQUE = new Set(['accessory', 'armour', 'flask', 'jewel', 'map', 'weapon', 'sanctum'])
export const KINDS = ['Unique', 'Orb', 'Essence', 'Abyss', 'Omen', 'Rune', 'Gem', 'Other'] as const
export type Kind = (typeof KINDS)[number]
const KIND: Record<string, Kind> = { currency: 'Orb', essences: 'Essence', abyss: 'Abyss', ritual: 'Omen', runes: 'Rune', idol: 'Rune', ultimatum: 'Rune', uncutgems: 'Gem', lineagesupportgems: 'Gem' }

/** p: Exalted, t: measured at (ms), q: number of listings, d: change since a day earlier (0.1 = up 10%). */
export interface Quote { n: string; k: Kind; p: number; t: number | null; q: number; d: number | null; /** Base of the unique. */ b?: string; /** Its picture, for the few the game data has none for. */ a?: string }
/** Number of the item on poe2scout and, if it is sold in bulk on the market site, its code there. */
export type Ref = readonly [id: number, code: string | null]
export interface ScoutBook { league: string; /** When it was taken from the site (ms). */ at: number; divine: number | null; quotes: Quote[]; /** All items by name, also the ones without a known price. */ refs: Record<string, Ref> }
/** Average price (Exalted) and volume of one day. */
export interface Day { d: string; p: number; v: number }

/** Not sold in bulk on the site although they have a code: lineage gems are listed one by one, talismans don't drop anymore. */
const SINGLE = new Set(['lineagesupportgems', 'talismans'])

/** The path of a picture is written into its address: …/gen/image/<base64 of [25,14,{"f":"2DItems/Rings/Uniques/X",…}]>/… */
function pictureOf(url: unknown): string | undefined {
  try { return /^2DItems\/([\w '()&,.-]+(?:\/[\w '()&,.-]+)*)$/.exec(JSON.parse(atob(/\/image\/([\w-]+)\//.exec(String(url))![1]!.replace(/-/g, '+').replace(/_/g, '/')))[2].f)?.[1] } catch { return undefined }
}
const num = (x: unknown): number => { const n = typeof x === 'string' || typeof x === 'number' ? Number(x) : NaN; return Number.isFinite(n) ? n : 0 }
const DAY = 86_400_000
/** Checks the two answers and makes them smaller. Throws if the format is unexpected; the data we already have is kept. */
export function readScout(league: string, items: unknown, history: unknown, now: number): ScoutBook {
  const logs = (history as { ItemHistories?: unknown } | null)?.ItemHistories
  if (!Array.isArray(items) || !Array.isArray(logs)) throw new Error('unexpected answer')
  const past = new Map<unknown, { p: number; t: number; q: number }[]>(logs.filter((x) => x && Array.isArray(x.History)).map((x) => [x.ItemId, (x.History as Record<string, unknown>[]).filter(Boolean).map((h) => ({ p: num(h.Price), t: Date.parse(String(h.Time)), q: num(h.Quantity) })).filter((h) => h.p > 0 && h.t > 0 && h.t <= now + 3_600_000).sort((a, b) => b.t - a.t)]))
  const refs: Record<string, Ref> = {}
  for (const x of items as (Record<string, unknown> | null)[]) {
    const cat = String(x?.CategoryApiId ?? ''), n = UNIQUE.has(cat) ? x!.Name : x?.Text
    if (typeof n === 'string' && n && Number.isSafeInteger(x!.ItemId)) refs[n] ??= [x!.ItemId as number, !UNIQUE.has(cat) && !SINGLE.has(cat) && goodCode(x!.ApiId) ? x!.ApiId : null]
  }
  const quotes = items.flatMap((x: Record<string, unknown> | null): Quote[] => {
    const cat = String(x?.CategoryApiId ?? ''), unique = UNIQUE.has(cat), n = unique ? x!.Name : x?.Text
    const h = past.get(x?.ItemId) ?? [], p = h[0]?.p ?? num(x?.CurrentPrice)
    if (typeof n !== 'string' || !n || !(p > 0)) return []
    const art = unique ? pictureOf(x!.IconUrl) : undefined
    const old = h.find((y) => y.t <= h[0]!.t - 0.8 * DAY)
    return [{ n, k: unique ? 'Unique' : KIND[cat] ?? 'Other', p, t: h[0]?.t ?? null, q: h[0]?.q ?? 0, d: old && old.t > h[0]!.t - 2 * DAY ? p / old.p - 1 : null, ...(unique && typeof x!.Type === 'string' ? { b: x!.Type } : {}), ...(art ? { a: art } : {}) }]
  })
  if (quotes.length < 50) throw new Error(`only ${quotes.length} prices came`)
  return { league, at: now, divine: quotes.find((x) => x.n === 'Divine Orb')?.p ?? null, quotes, refs }
}

/** The last eight days, oldest first: the seven-day change is read from the first and the last day. Empty if the format is unexpected. */
export function readDays(raw: unknown): Day[] {
  const list = (raw as { DailyStats?: unknown } | null)?.DailyStats
  return (Array.isArray(list) ? list : []).map((x) => ({ d: String(x?.Time ?? '').slice(0, 10), p: num(x?.Average), v: Math.round(num(x?.Volume)) }))
    .filter((x) => /^\d{4}-\d\d-\d\d$/.test(x.d) && x.p > 0).sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-8)
}
